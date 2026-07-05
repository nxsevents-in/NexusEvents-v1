import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, XCircle, Clock, User, Calendar, Info, Tag } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import {
  verifyPayment,
  getPendingPayments,
} from "@/utils/upiPayment";
import { sendTicketEmail } from "@/utils/ticketEmail";
import { supabase } from "@/integrations/supabase/client";
import { ProfileImage } from "@/components/ProfileImage";
import ImageViewerModal from "@/components/ImageViewerModal";
import { Loader } from "@/components/ui/loader";
import { NotificationService } from "@/utils/notificationService";

interface PaymentVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventId: string;
  eventTitle: string;
  onPaymentStatusChange?: (attendeeId: string, status: 'verified' | 'rejected') => void;
}

interface PendingPayment {
  id: string;
  user_id: string;
  payment_status: string;
  payment_screenshot_url: string | null;
  payment_verified_at: string | null;
  created_at: string;
  ai_validation_result: any | null;
  ai_confidence_score: number | null;
  ai_validation_reason: string | null;
  profiles: {
    full_name: string | null;
    email: string | null;
    avatar_url: string | null;
  };
}

const PaymentVerificationModal: React.FC<PaymentVerificationModalProps> = ({
  isOpen,
  onClose,
  eventId,
  eventTitle,
  onPaymentStatusChange,
}) => {
  const [pendingPayments, setPendingPayments] = useState<PendingPayment[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [verifyingPayment, setVerifyingPayment] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [showReasonModal, setShowReasonModal] = useState(false);
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [eventTicketPrice, setEventTicketPrice] = useState<number | null>(null);
  const { toast } = useToast();

  // Load pending payments
  const loadPendingPayments = async () => {
    setIsLoading(true);
    try {
      const payments = await getPendingPayments(eventId);
      setPendingPayments(payments);
    } catch (error) {
      console.error("Error loading pending payments:", error);
      toast({
        title: "Error",
        description: "Failed to load pending payments",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const loadEventDetails = async () => {
    const { data, error } = await supabase
      .from('events')
      .select('ticket_price')
      .eq('id', eventId)
      .single();

    if (data && !error) {
      setEventTicketPrice(data.ticket_price);
    }
  };

  const [showRejectionNotesDialog, setShowRejectionNotesDialog] = useState(false);
  const [rejectionNotes, setRejectionNotes] = useState("");
  const [attendeeToReject, setAttendeeToReject] = useState<string | null>(null);

  // Handle payment verification
  const handleVerifyPayment = async (
    attendeeId: string,
    status: "verified" | "rejected",
    notes?: string
  ) => {
    if (status === "rejected" && !notes && !showRejectionNotesDialog) {
      setAttendeeToReject(attendeeId);
      setShowRejectionNotesDialog(true);
      return;
    }

    setVerifyingPayment(attendeeId);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        throw new Error("User not authenticated");
      }

      const success = await verifyPayment(attendeeId, status, user.id, notes);

      if (success) {
        if (status === "verified") {
          const { success: emailSent } = await sendTicketEmail(eventId, attendeeId, "paid-confirmed");
          if (emailSent) {
            toast({
              title: "Ticket email sent",
              description: "The attendee will receive the ticket via email.",
            });
          } else {
            toast({
              title: "Email not sent",
              description: "Payment verified but failed to send ticket email. The attendee was notified in-app.",
              variant: "destructive",
            });
          }
        } else if (status === "rejected") {
          const { success: emailSent } = await sendTicketEmail(eventId, attendeeId, "payment-rejected");
          if (emailSent) {
            toast({
              title: "Rejection email sent",
              description: "The attendee has been notified about the rejection via email.",
            });
          } else {
            console.warn("Failed to send rejection email");
          }
        }

        await NotificationService.notifyAttendeeOnPaymentStatusChange(attendeeId, status);

        toast({
          title: `Payment ${status === "verified" ? "Verified" : "Rejected"}`,
          description: `Payment has been ${status === "verified" ? "verified" : "rejected"} successfully.`,
        });

        // Notify parent component about status change
        if (onPaymentStatusChange) {
          onPaymentStatusChange(attendeeId, status);
        }

        // Close states
        setShowRejectionNotesDialog(false);
        setRejectionNotes("");
        setAttendeeToReject(null);

        // Reload pending payments
        await loadPendingPayments();
      } else {
        throw new Error("Failed to update payment status");
      }
    } catch (error) {
      console.error("Error verifying payment:", error);
      toast({
        title: "Error",
        description: "Failed to verify payment. Please try again.",
        variant: "destructive",
      });
    } finally {
      setVerifyingPayment(null);
    }
  };

  const handleConfirmRejection = () => {
    if (!rejectionNotes.trim()) {
      toast({
        title: "Reason Required",
        description: "Please provide a reason for the rejection.",
        variant: "destructive",
      });
      return;
    }
    if (attendeeToReject) {
      handleVerifyPayment(attendeeToReject, "rejected", rejectionNotes);
    }
  };

  // Load payments when modal opens
  useEffect(() => {
    if (isOpen) {
      loadPendingPayments();
      loadEventDetails();
    }
  }, [isOpen, eventId]);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="w-[95vw] max-w-[600px] mx-auto rounded-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader className="pb-4">
            <DialogTitle className="flex items-center gap-2 text-lg">
              <CheckCircle className="w-5 h-5 text-green-500" />
              Payment Verifications - {eventTitle}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {isLoading ? (
              <div className="text-center py-8 text-black">
                <Loader size="lg" className="mx-auto" />
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
                  Loading pending payments...
                </p>
              </div>
            ) : pendingPayments.length === 0 ? (
              <div className="text-center py-8">
                <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3" />
                <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
                  No Pending Payments
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  All payment verifications have been completed.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    {pendingPayments.length} payment
                    {pendingPayments.length !== 1 ? "s" : ""} pending verification
                  </h3>
                  <Badge variant="outline" className="text-xs">
                    <Clock className="w-3 h-3 mr-1" />
                    Pending
                  </Badge>
                </div>

                {pendingPayments.map((payment) => {
                  const aiResult = payment.ai_validation_result || {};
                  const finalPrice = aiResult.finalPrice;
                  const couponCode = aiResult.appliedCouponCode;

                  const aiReason = payment.ai_validation_reason || "";
                  // Try to extract expected amount from AI reason for older records (e.g. "Expected ₹80" or "₹80 as expected")
                  const expectedMatch = aiReason.match(/₹(\d+)\s+as\s+expected/i) || aiReason.match(/Expected\s+₹(\d+)/i);
                  const extractedPrice = expectedMatch ? parseInt(expectedMatch[1], 10) : null;

                  const displayAmount = (finalPrice !== undefined && finalPrice !== null)
                    ? finalPrice
                    : (extractedPrice !== null ? extractedPrice : eventTicketPrice);

                  return (
                    <Card
                      key={payment.id}
                      className="border border-gray-100 dark:border-gray-800 bg-white/50 dark:bg-gray-900/50 backdrop-blur-sm overflow-hidden"
                    >
                      <CardContent className="p-3 sm:p-4">
                        <div className="flex flex-col sm:flex-row gap-4">
                          {/* Screenshot Preview */}
                          {payment.payment_screenshot_url ? (
                            <div
                              className="relative w-full sm:w-32 h-40 sm:h-auto bg-gray-50 dark:bg-gray-800 rounded-lg overflow-hidden cursor-pointer group shrink-0 border border-gray-100 dark:border-gray-800"
                              onClick={() => setSelectedImage(payment.payment_screenshot_url)}
                            >
                              <img
                                src={payment.payment_screenshot_url}
                                alt="Payment screenshot"
                                className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                              />
                              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                                <Info className="w-5 h-5 text-white" />
                              </div>
                            </div>
                          ) : (
                            <div className="w-full sm:w-32 h-20 sm:h-auto bg-orange-50/50 dark:bg-orange-900/10 border border-dashed border-orange-200/50 dark:border-orange-800/50 rounded-lg flex flex-col items-center justify-center p-2 text-center shrink-0">
                              <Clock className="w-4 h-4 text-orange-500 mb-1" />
                              <p className="text-[10px] font-bold text-orange-800 dark:text-orange-200 uppercase">Offline</p>
                            </div>
                          )}

                          {/* Details & Actions */}
                          <div className="flex-1 min-w-0 flex flex-col justify-between">
                            <div className="space-y-3">
                              {/* Header */}
                              <div className="flex justify-between items-start gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <ProfileImage
                                    avatarUrl={payment.profiles.avatar_url}
                                    fullName={payment.profiles.full_name}
                                    email={payment.profiles.email}
                                    size="sm"
                                  />
                                  <div className="min-w-0">
                                    <h4 className="text-sm font-bold text-gray-900 dark:text-gray-100 truncate">
                                      {payment.profiles.full_name || "Attendee"}
                                    </h4>
                                    <p className="text-[10px] text-gray-500 dark:text-gray-400 truncate">
                                      {payment.profiles.email}
                                    </p>
                                  </div>
                                </div>
                                <div className="text-right shrink-0">
                                  <p className="text-[9px] text-gray-400 dark:text-gray-500 uppercase tracking-tight">
                                    {formatDate(payment.created_at)}
                                  </p>
                                  <div className="flex items-center justify-end gap-1 mt-0.5">
                                    <span className="text-sm font-black text-gray-900 dark:text-gray-100">
                                      ₹{displayAmount !== null ? displayAmount.toLocaleString() : "—"}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* Secondary Info Bar */}
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2 border-y border-gray-50 dark:border-gray-800/50">
                                <div className="flex items-center gap-1.5">
                                  <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                                  <span className="text-[10px] font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    {payment.payment_screenshot_url ? "UPI Online" : "Offline Cash"}
                                  </span>
                                </div>

                                {couponCode && (
                                  <div className="flex items-center gap-1.5">
                                    <Tag className="w-3 h-3 text-green-600" />
                                    <span className="text-[10px] font-bold text-green-600 dark:text-green-400 uppercase">
                                      {couponCode}
                                    </span>
                                  </div>
                                )}

                                {payment.ai_validation_reason && (
                                  <button
                                    onClick={() => {
                                      setSelectedReason(payment.ai_validation_reason || '');
                                      setShowReasonModal(true);
                                    }}
                                    className="flex items-center gap-1 text-gray-400 hover:text-blue-500 transition-colors ml-auto"
                                  >
                                    <span className="text-[9px] font-medium uppercase">Analysis</span>
                                    <Info className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Actions */}
                            <div className="flex gap-2 mt-4">
                              <Button
                                onClick={() => handleVerifyPayment(payment.id, "verified")}
                                disabled={verifyingPayment === payment.id}
                                className="flex-1 h-8 bg-green-600 hover:bg-green-700 text-white text-xs font-bold"
                              >
                                {verifyingPayment === payment.id ? (
                                  <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white"></div>
                                ) : (
                                  "Verify"
                                )}
                              </Button>

                              <Button
                                onClick={() => handleVerifyPayment(payment.id, "rejected")}
                                disabled={verifyingPayment === payment.id}
                                variant="outline"
                                className="flex-1 h-8 border-red-100 dark:border-red-900/50 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 text-xs font-bold"
                              >
                                {verifyingPayment === payment.id ? (
                                  <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-red-600"></div>
                                ) : (
                                  "Reject"
                                )}
                              </Button>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Image Viewer Modal */}
      {selectedImage && (
        <ImageViewerModal
          isOpen={!!selectedImage}
          onClose={() => setSelectedImage(null)}
          imageUrl={selectedImage}
          imageAlt="Payment screenshot"
        />
      )}

      {/* AI Validation Reason Modal */}
      <Dialog open={showReasonModal} onOpenChange={setShowReasonModal}>
        <DialogContent className="w-[95vw] max-w-[500px] mx-auto rounded-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Info className="w-5 h-5 text-blue-600" />
              AI Validation Details
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
              <h4 className="font-medium text-blue-900 dark:text-blue-100 mb-2">
                Validation Reason
              </h4>
              <p className="text-sm text-blue-800 dark:text-blue-200 whitespace-pre-wrap">
                {selectedReason}
              </p>
            </div>

            <div className="text-xs text-gray-500 dark:text-gray-400">
              <p>This information helps hosts understand why the AI gave this confidence score to the payment screenshot.</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Rejection Notes Dialog */}
      <Dialog open={showRejectionNotesDialog} onOpenChange={(open) => {
        if (!open) {
          setShowRejectionNotesDialog(false);
          setRejectionNotes("");
          setAttendeeToReject(null);
        }
      }}>
        <DialogContent className="w-[95vw] max-w-[400px] mx-auto rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-red-600">Reject Payment</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Please provide a reason for rejecting this payment. This will be shown to the attendee.
            </p>
            <textarea
              className="w-full h-24 p-3 text-sm rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 focus:ring-2 focus:ring-red-500 outline-none resize-none"
              placeholder="e.g. Transaction ID not visible, Incorrect amount, Blurred screenshot..."
              value={rejectionNotes}
              onChange={(e) => setRejectionNotes(e.target.value)}
              autoFocus
            />
            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setShowRejectionNotesDialog(false);
                  setRejectionNotes("");
                  setAttendeeToReject(null);
                }}
                disabled={verifyingPayment !== null}
              >
                Cancel
              </Button>
              <Button
                className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                onClick={handleConfirmRejection}
                disabled={verifyingPayment !== null || !rejectionNotes.trim()}
              >
                {verifyingPayment !== null ? "Rejecting..." : "Confirm Reject"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default PaymentVerificationModal;
