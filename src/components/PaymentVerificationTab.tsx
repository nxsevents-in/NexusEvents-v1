import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ProfileImage } from '@/components/ProfileImage';
import { CheckCircle, XCircle, Clock, AlertCircle, Info, Tag, Sparkles } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import ImageViewerModal from './ImageViewerModal';
import { Loader } from '@/components/ui/loader';
import { sendTicketEmail } from '@/utils/ticketEmail';
import { verifyPayment } from '@/utils/upiPayment';
import { NotificationService } from '@/utils/notificationService';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface PaymentVerificationTabProps {
  eventId: string;
  eventTitle: string;
}

interface PaymentData {
  id: string;
  user_id: string;
  created_at: string;
  payment_status: string;
  payment_screenshot_url: string | null;
  ai_confidence_score: number | null;
  ai_validation_reason: string | null;
  ai_validation_result?: any;
  profiles: {
    full_name: string;
    email: string;
    avatar_url: string | null;
  };
}

const PaymentVerificationTab: React.FC<PaymentVerificationTabProps> = ({
  eventId,
  eventTitle
}) => {
  const [pendingPayments, setPendingPayments] = useState<PaymentData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [verifyingPayment, setVerifyingPayment] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [showReasonModal, setShowReasonModal] = useState(false);
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [eventTicketPrice, setEventTicketPrice] = useState<number | null>(null);

  const loadPendingPayments = async () => {
    setIsLoading(true);
    try {
      // Get pending payments
      const { data: payments, error } = await supabase
        .from('event_attendees')
        .select(`
          id,
          user_id,
          created_at,
          payment_status,
          payment_screenshot_url,
          ai_confidence_score,
          ai_validation_reason,
          ai_validation_result
        `)
        .eq('event_id', eventId)
        .eq('payment_status', 'pending');

      if (error) {
        console.error('Error loading pending payments:', error);
        toast.error('Failed to load pending payments');
        return;
      }

      // Get user profiles separately
      if (payments && payments.length > 0) {
        // SELF-HEALING: Automatically verify any ₹0 (coupon-applied) payments that somehow ended up as pending
        const freeRegistrations = payments.filter((p: any) => p.ai_validation_result?.finalPrice === 0);

        if (freeRegistrations.length > 0) {
          console.log(`Self-healing ${freeRegistrations.length} free registrations...`);
          const { data: { user: currentUser } } = await supabase.auth.getUser();

          for (const reg of freeRegistrations) {
            await supabase.from('event_attendees').update({
              payment_status: 'verified',
              payment_verified_at: new Date().toISOString(),
              payment_verified_by: currentUser?.id || null
            }).eq('id', reg.id);

            // PREVENT DUPLICATES: Check if we ALREADY have a history record for this free registration
            const { data: existingHistory } = await supabase
              .from('payment_history')
              .select('id')
              .eq('event_id', eventId)
              .eq('user_id', reg.user_id)
              .eq('status', 'verified')
              .maybeSingle();

            if (!existingHistory) {
              await supabase.from('payment_history').insert({
                event_id: eventId,
                user_id: reg.user_id,
                status: 'verified',
                processed_by: currentUser?.id || null,
                amount: 0,
                ai_validation_reason: `Self-healed free registration (Coupon: ${reg.ai_validation_result?.appliedCouponCode || 'N/A'})`,
                ai_validation_result: reg.ai_validation_result,
                occurred_at: new Date().toISOString()
              });
            }
          }

          // Re-load everything after self-healing to ensure clean state
          await loadPendingPayments();
          return;
        }

        const userIds = payments.map(p => p.user_id);
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('id, full_name, email, avatar_url')
          .in('id', userIds);

        if (profilesError) {
          console.error('Error loading profiles:', profilesError);
        }

        // Combine payments with profiles
        const paymentsWithProfiles = payments.map(payment => {
          const profile = profiles?.find(p => p.id === payment.user_id);
          return {
            ...payment,
            profiles: profile || { full_name: '', email: '', avatar_url: null }
          };
        });

        setPendingPayments(paymentsWithProfiles);
      } else {
        setPendingPayments([]);
      }
    } catch (error) {
      console.error('Error loading pending payments:', error);
      toast.error('Failed to load pending payments');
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

  useEffect(() => {
    loadPendingPayments();
    loadEventDetails();
  }, [eventId]);

  const [showRejectionNotesDialog, setShowRejectionNotesDialog] = useState(false);
  const [rejectionNotes, setRejectionNotes] = useState("");
  const [attendeeToReject, setAttendeeToReject] = useState<string | null>(null);

  const handleVerifyPayment = async (attendeeId: string, status: 'verified' | 'rejected', notes?: string) => {
    if (status === "rejected" && !notes && !showRejectionNotesDialog) {
      setAttendeeToReject(attendeeId);
      setShowRejectionNotesDialog(true);
      return;
    }

    setVerifyingPayment(attendeeId);
    try {
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      if (!currentUser) {
        toast.error('You must be signed in to verify payments');
        return;
      }

      const success = await verifyPayment(attendeeId, status, currentUser.id, notes);
      if (!success) {
        toast.error('Failed to verify payment');
        return;
      }

      // Decrement coupon usage if rejected (undo the increment that happened at submission time)
      if (status === 'rejected') {
        const attendee = pendingPayments.find(p => p.id === attendeeId);
        if (attendee?.ai_validation_result?.appliedCouponCode) {
          try {
            await supabase.rpc('decrement_coupon_uses', {
              coupon_code: attendee.ai_validation_result.appliedCouponCode,
              event_uuid: eventId
            });
          } catch (e) {
            console.error('Failed to refund coupon usage:', e);
          }
        }
      }

      // Send the appropriate email notification
      if (status === 'verified') {
        const { success: emailSent } = await sendTicketEmail(eventId, attendeeId, 'paid-confirmed');
        if (emailSent) {
          toast.success('Payment verified — ticket email sent to attendee.');
        } else {
          toast.error('Payment verified but failed to send ticket email. The attendee was notified in-app.');
        }
      } else if (status === 'rejected') {
        const { success: emailSent } = await sendTicketEmail(eventId, attendeeId, 'payment-rejected');
        if (emailSent) {
          toast.success('Payment rejected — rejection email sent to attendee.');
        } else {
          toast.success('Payment rejected.');
          console.warn('Failed to send rejection email');
        }
      }

      // Notify attendee about payment status change
      await NotificationService.notifyAttendeeOnPaymentStatusChange(attendeeId, status);

      // Close states
      setShowRejectionNotesDialog(false);
      setRejectionNotes("");
      setAttendeeToReject(null);

      // Reload pending payments
      await loadPendingPayments();
    } catch (error) {
      console.error('Error verifying payment:', error);
      toast.error('Failed to verify payment');
    } finally {
      setVerifyingPayment(null);
    }
  };

  const handleConfirmRejection = () => {
    if (!rejectionNotes.trim()) {
      toast.error("Please provide a reason for the rejection.");
      return;
    }
    if (attendeeToReject) {
      handleVerifyPayment(attendeeToReject, "rejected", rejectionNotes);
    }
  };

  const formatDate = (dateString: string) => {
    try {
      return format(new Date(dateString), 'MMM dd, yyyy HH:mm');
    } catch {
      return 'Invalid date';
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="animate-pulse">
            <div className="bg-gray-200 dark:bg-gray-700 h-32 rounded-lg"></div>
          </div>
        ))}
      </div>
    );
  }

  if (pendingPayments.length === 0) {
    return (
      <div className="text-center py-12">
        <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
          No Pending Payments
        </h3>
        <p className="text-gray-600 dark:text-gray-400">
          All payment verifications have been completed.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-4">
        {/* ... existing alert div ... */}
        <div className="bg-blue-50/50 dark:bg-blue-900/10 backdrop-blur-sm border border-blue-200/50 dark:border-blue-800/50 rounded-xl p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
            <div>
              <h4 className="font-medium text-blue-900 dark:text-blue-100 mb-1">
                Payment Verification Required
              </h4>
              <p className="text-sm text-blue-800 dark:text-blue-200">
                {pendingPayments.length} attendee(s) have submitted payment requests that need verification.
              </p>
            </div>
          </div>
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
            <Card key={payment.id} className="bg-white/40 dark:bg-gray-900/40 backdrop-blur-md border border-gray-200/50 dark:border-gray-800/50 shadow-sm rounded-xl overflow-hidden transition-all duration-300 hover:shadow-md">
              <CardContent className="p-4">
                <div className="flex flex-col md:flex-row gap-5">
                  {/* Screenshot Section */}
                  {payment.payment_screenshot_url ? (
                    <div
                      className="relative w-full md:w-48 h-56 md:h-64 bg-gray-50/50 dark:bg-gray-800/50 border border-gray-200/50 dark:border-gray-700/50 rounded-lg overflow-hidden cursor-pointer group shrink-0"
                      onClick={() => setSelectedImage(payment.payment_screenshot_url)}
                    >
                      <img
                        src={payment.payment_screenshot_url}
                        alt="Payment screenshot"
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                        <div className="bg-white/90 dark:bg-gray-900/90 text-gray-900 dark:text-white px-3 py-1.5 rounded-full text-xs font-medium shadow-lg backdrop-blur-sm">
                          View Full Size
                        </div>
                      </div>
                    </div>
                  ) : payment.ai_validation_result?.finalPrice === 0 ? (
                    <div className="w-full md:w-48 h-32 md:h-full bg-green-50/40 dark:bg-green-900/10 border border-dashed border-green-200/50 dark:border-green-800/50 rounded-lg flex flex-col items-center justify-center p-4 text-center shrink-0">
                      <Tag className="w-6 h-6 text-green-600 mb-2" />
                      <p className="text-xs font-medium text-green-800 dark:text-green-200 uppercase tracking-wide">Coupon Applied</p>
                      <p className="text-[10px] text-green-600/70 mt-1">₹0 Registration</p>
                    </div>
                  ) : (
                    <div className="w-full md:w-48 h-32 md:h-full bg-orange-50/30 dark:bg-orange-900/10 border border-dashed border-orange-200/50 dark:border-orange-800/50 rounded-lg flex flex-col items-center justify-center p-4 text-center shrink-0">
                      <Clock className="w-6 h-6 text-orange-500 mb-2" />
                      <p className="text-xs font-medium text-orange-800 dark:text-orange-200 uppercase tracking-wide">Offline Request</p>
                    </div>
                  )}

                  {/* Info Section */}
                  <div className="flex-1 flex flex-col justify-between">
                    <div>
                      {/* Header: Profile & Date */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                        <div className="flex items-center gap-3">
                          <ProfileImage
                            avatarUrl={payment.profiles.avatar_url}
                            fullName={payment.profiles.full_name}
                            email={payment.profiles.email}
                            size="md"
                          />
                          <div className="min-w-0">
                            <h4 className="font-bold text-gray-900 dark:text-gray-100 truncate flex items-center gap-2">
                              {payment.profiles.full_name || "Attendee"}
                              <span className="text-[10px] font-normal px-1.5 py-0.5 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded border border-blue-100 dark:border-blue-800">
                                PENDING
                              </span>
                            </h4>
                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                              {payment.profiles.email}
                            </p>
                          </div>
                        </div>
                        <div className="text-left sm:text-right shrink-0">
                          <p className="text-[10px] text-gray-400 dark:text-gray-500 uppercase tracking-tight">
                            Registered
                          </p>
                          <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                            {formatDate(payment.created_at)}
                          </p>
                        </div>
                      </div>

                      {/* Financial Info & Meta */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-gray-50/50 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800 p-3 rounded-xl mb-4">
                        <div className="col-span-1">
                          <p className="text-[10px] text-gray-500 dark:text-gray-400 uppercase font-semibold">Amount to Verify</p>
                          <p className="text-lg font-bold text-gray-900 dark:text-gray-100">
                            ₹{displayAmount !== null ? displayAmount.toLocaleString() : "—"}
                          </p>
                        </div>
                        <div className="col-span-1">
                          <p className="text-[10px] text-gray-500 dark:text-gray-400 uppercase font-semibold">Payment Method</p>
                          <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                            {payment.ai_validation_result?.finalPrice === 0 ? "Coupon Code Applied" : (payment.payment_screenshot_url ? "Online (UPI)" : "Offline Cash")}
                          </p>
                        </div>
                        {couponCode && (
                          <div className="col-span-1">
                            <p className="text-[10px] text-gray-500 dark:text-gray-400 uppercase font-semibold">Coupon Used</p>
                            <div className="flex items-center gap-1">
                              <Tag className="w-3 h-3 text-green-600" />
                              <p className="text-sm font-bold text-green-600 dark:text-green-400">
                                {couponCode}
                              </p>
                            </div>
                          </div>
                        )}
                        <div className="col-span-1">
                          <p className="text-[10px] text-gray-500 dark:text-gray-400 uppercase font-semibold">AI Confidence</p>
                          <div className="flex items-center gap-1.5">
                            <p className={`text-sm font-bold ${payment.ai_confidence_score !== null
                              ? payment.ai_confidence_score >= 0.7 ? 'text-green-600 dark:text-green-400' : 'text-yellow-600 dark:text-yellow-400'
                              : 'text-gray-500'
                              }`}>
                              {payment.ai_confidence_score !== null ? `${Math.round(payment.ai_confidence_score * 100)}%` : 'N/A'}
                            </p>
                            {payment.ai_validation_reason && (
                              <button
                                onClick={() => {
                                  setSelectedReason(payment.ai_validation_reason || '');
                                  setShowReasonModal(true);
                                }}
                                className="text-gray-400 hover:text-blue-500 transition-colors"
                              >
                                <Info className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* AI Feedback Snippet */}
                      {payment.ai_validation_reason && (
                        <div className="mb-4 bg-blue-50/30 dark:bg-blue-900/10 border border-blue-100/50 dark:border-blue-900/20 p-2.5 rounded-lg">
                          <div className="flex items-start gap-2">
                            <Sparkles className="w-3.5 h-3.5 text-blue-500 shrink-0 mt-0.5" />
                            <p className="text-[11px] text-blue-800 dark:text-blue-300 leading-relaxed italic">
                              &quot;{payment.ai_validation_reason}&quot;
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex gap-3 mt-auto">
                      <Button
                        onClick={() => handleVerifyPayment(payment.id, "verified")}
                        disabled={verifyingPayment === payment.id}
                        className="flex-1 h-10 bg-green-600 hover:bg-green-700 text-white font-bold text-sm shadow-sm"
                      >
                        {verifyingPayment === payment.id ? (
                          <Loader size="sm" className="text-white" />
                        ) : (
                          <>
                            <CheckCircle className="w-4 h-4 mr-2" />
                            Verify Payment
                          </>
                        )}
                      </Button>

                      <Button
                        onClick={() => handleVerifyPayment(payment.id, "rejected")}
                        disabled={verifyingPayment === payment.id}
                        variant="outline"
                        className="flex-1 h-10 border-red-200 dark:border-red-900/50 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 font-bold text-sm"
                      >
                        {verifyingPayment === payment.id ? (
                          <Loader size="sm" className="text-red-600" />
                        ) : (
                          <>
                            <XCircle className="w-4 h-4 mr-2" />
                            Reject
                          </>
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
                {verifyingPayment !== null ? <Loader size="sm" /> : "Confirm Reject"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default PaymentVerificationTab;
