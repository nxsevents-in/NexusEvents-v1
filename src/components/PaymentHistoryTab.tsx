import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ProfileImage } from '@/components/ProfileImage';
import { CheckCircle, XCircle, Clock, History, Filter, Info, Tag, Sparkles } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import ImageViewerModal from './ImageViewerModal';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface PaymentHistoryTabProps {
  eventId: string;
  eventTitle: string;
}

interface PaymentHistoryData {
  id: string;
  user_id: string;
  created_at: string;
  payment_status: string;
  payment_screenshot_url: string | null;
  payment_verified_at: string | null;
  payment_verified_by: string | null;
  ai_confidence_score: number | null;
  ai_validation_reason: string | null;
  ai_validation_result?: any;
  profiles: {
    full_name: string;
    email: string;
    avatar_url: string | null;
  };
  verifier_profile?: {
    full_name: string;
    email: string;
  };
}

const PaymentHistoryTab: React.FC<PaymentHistoryTabProps> = ({
  eventId,
  eventTitle
}) => {
  const [paymentHistory, setPaymentHistory] = useState<PaymentHistoryData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'verified' | 'rejected'>('all');
  const [showReasonModal, setShowReasonModal] = useState(false);
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [eventTicketPrice, setEventTicketPrice] = useState<number | null>(null);

  const loadPaymentHistory = async () => {
    if (!eventId) return;

    setIsLoading(true);
    try {

      // 1. Fetch archival history (the source of truth for "what happened")
      const { data: history, error: historyError } = await supabase
        .from('payment_history')
        .select(`
          id,
          user_id,
          event_id,
          status,
          processed_by,
          screenshot_url,
          amount,
          ai_confidence_score,
          ai_validation_reason,
          ai_validation_result,
          occurred_at,
          created_at
        `)
        .eq('event_id', eventId);

      if (historyError) {
        console.error('Error loading archival history:', historyError);
      }

      // 2. Fetch current verified attendees (as a fallback or to catch records before archiving if any)
      // Actually, since we now archive at the moment of verification, the history should be complete.
      // But we still want to show currently verified attendees from the main table if they somehow missed history.
      const { data: currentAttendees, error: attendeesError } = await supabase
        .from('event_attendees')
        .select(`
          id,
          user_id,
          event_id,
          payment_status,
          payment_screenshot_url,
          payment_verified_at,
          payment_verified_by,
          ai_confidence_score,
          ai_validation_reason,
          ai_validation_result,
          created_at
        `)
        .eq('event_id', eventId)
        .or('payment_status.eq.verified,payment_status.eq.rejected');

      if (attendeesError) {
        console.error('Error loading current attendees:', attendeesError);
      }

      // 3. Combine and deduplicate
      // We prioritize history records, but if an attendee is verified/rejected and NOT in history, we show them.
      const historyItems = (history || []).map(h => ({
        ...h,
        payment_status: h.status,
        payment_screenshot_url: h.screenshot_url,
        payment_verified_at: h.occurred_at || h.created_at,
        payment_verified_by: h.processed_by,
        source: 'history'
      }));

      const activeItems = (currentAttendees || [])
        .filter(a => {
          // Check if we already have this specific verification/rejection event for this user in history
          // (matching by user_id and approximate time or screenshot)
          return !history?.some(h =>
            h.user_id === a.user_id &&
            (h.screenshot_url === a.payment_screenshot_url || h.status === a.payment_status)
          );
        })
        .map(a => ({
          ...a,
          payment_verified_at: a.payment_verified_at || a.created_at,
          source: 'active'
        }));

      const allPayments = [
        ...historyItems,
        ...activeItems
      ].sort((a, b) => {
        const dateA = new Date(a.payment_verified_at || a.created_at || 0).getTime();
        const dateB = new Date(b.payment_verified_at || b.created_at || 0).getTime();
        return dateB - dateA;
      });


      if (allPayments.length === 0) {
        setPaymentHistory([]);
        setIsLoading(false);
        return;
      }

      // 4. Fetch profiles for all involved users
      const userIds = Array.from(new Set(allPayments.map(p => p.user_id)));
      const verifierIds = Array.from(new Set(allPayments.map(p => p.payment_verified_by).filter(Boolean)));
      const allConcernedUserIds = Array.from(new Set([...userIds, ...verifierIds]));

      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, full_name, email, avatar_url')
        .in('id', allConcernedUserIds);

      if (profilesError) {
        console.error('Error fetching profiles:', profilesError);
      }

      const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);

      const finalHistory = allPayments.map(payment => {
        const attendeeProfile = profileMap.get(payment.user_id);
        const verifierProfile = payment.payment_verified_by ? profileMap.get(payment.payment_verified_by) : null;

        return {
          ...payment,
          profiles: attendeeProfile || {
            full_name: 'Attendee',
            email: 'Unknown',
            avatar_url: null
          },
          verifier_profile: verifierProfile || (payment.payment_verified_by ? {
            full_name: 'Host',
            email: ''
          } : null)
        };
      });

      setPaymentHistory(finalHistory as any[]);
    } catch (error) {
      console.error('Critical error in loadPaymentHistory:', error);
      toast.error('Failed to load payment history');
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
    loadPaymentHistory();
    loadEventDetails();
  }, [eventId]);

  const formatDate = (dateString: string) => {
    try {
      return format(new Date(dateString), 'MMM dd, yyyy HH:mm');
    } catch {
      return 'Invalid date';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'verified':
        return <CheckCircle className="w-4 h-4 text-green-600" />;
      case 'rejected':
        return <XCircle className="w-4 h-4 text-red-600" />;
      default:
        return <Clock className="w-4 h-4 text-gray-600" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'verified':
        return 'text-green-600 bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800';
      case 'rejected':
        return 'text-red-600 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800';
      default:
        return 'text-gray-600 bg-gray-50 dark:bg-gray-900/20 border-gray-200 dark:border-gray-800';
    }
  };

  const filteredPayments = paymentHistory.filter(payment => {
    if (statusFilter === 'all') return true;
    return payment.payment_status === statusFilter;
  });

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

  if (paymentHistory.length === 0) {
    return (
      <div className="text-center py-12">
        <History className="w-16 h-16 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
          No Payment History
        </h3>
        <p className="text-gray-600 dark:text-gray-400">
          No payments have been verified or rejected yet.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header with filter */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            Payment History
          </h3>
          <span className="text-sm text-gray-500 dark:text-gray-400">
            ({filteredPayments.length} of {paymentHistory.length})
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => loadPaymentHistory()}
            className="h-8 w-8 p-0"
            disabled={isLoading}
          >
            <History className={`w-4 h-4 text-gray-400 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-gray-500 dark:text-gray-400" />
          <Select value={statusFilter} onValueChange={(value: 'all' | 'verified' | 'rejected') => setStatusFilter(value)}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Payments</SelectItem>
              <SelectItem value="verified">Verified Only</SelectItem>
              <SelectItem value="rejected">Rejected Only</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Payment history list */}
      {filteredPayments.map((payment) => {
        const aiResult = (payment as any).ai_validation_result || {};
        const finalPrice = aiResult.finalPrice;
        const couponCode = aiResult.appliedCouponCode;

        const aiReason = payment.ai_validation_reason || "";
        // Try to extract expected amount from AI reason for older records (e.g. "Expected ₹80" or "₹80 as expected")
        const expectedMatch = aiReason.match(/₹(\d+)\s+as\s+expected/i) || aiReason.match(/Expected\s+₹(\d+)/i);
        const extractedPrice = expectedMatch ? parseInt(expectedMatch[1], 10) : null;

        // Display priority: 
        // 1. Explicit finalPrice from JSON
        // 2. Extracted expected price from AI reason
        // 3. Event ticket price (fallback)
        const displayAmount = (finalPrice !== undefined && finalPrice !== null)
          ? finalPrice
          : (extractedPrice !== null ? extractedPrice : eventTicketPrice);

        return (
          <Card key={payment.id} className="bg-white/40 dark:bg-gray-900/40 backdrop-blur-md border border-gray-200/50 dark:border-gray-800/50 shadow-sm rounded-xl overflow-hidden transition-all duration-300 hover:shadow-md">
            <CardContent className="p-4">
              <div className="flex flex-col md:flex-row gap-5">
                {/* Image Section - Compact Thumbnail */}
                {payment.payment_screenshot_url ? (
                  <div
                    className="relative w-full md:w-32 h-40 md:h-48 bg-gray-50/50 dark:bg-gray-800/50 border border-gray-200/50 dark:border-gray-700/50 rounded-lg overflow-hidden cursor-pointer group shrink-0"
                    onClick={() => setSelectedImage(payment.payment_screenshot_url)}
                  >
                    <img
                      src={payment.payment_screenshot_url}
                      alt="Payment screenshot"
                      className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                      <div className="bg-white/90 dark:bg-gray-900/90 text-gray-900 dark:text-white px-2 py-1 rounded-full text-[10px] font-medium shadow-lg backdrop-blur-sm">
                        View Full
                      </div>
                    </div>
                  </div>
                ) : payment.ai_validation_result?.finalPrice === 0 ? (
                  <div className="w-full md:w-32 h-24 md:h-full bg-green-50/30 dark:bg-green-900/10 border border-dashed border-green-200/50 dark:border-green-800/50 rounded-lg flex flex-col items-center justify-center p-3 text-center shrink-0">
                    <Tag className="w-5 h-5 text-green-500 mb-1" />
                    <p className="text-[10px] font-medium text-green-800 dark:text-green-200 uppercase tracking-widest font-black">Free Ticket</p>
                  </div>
                ) : (
                  <div className="w-full md:w-32 h-24 md:h-full bg-orange-50/30 dark:bg-orange-900/10 border border-dashed border-orange-200/50 dark:border-orange-800/50 rounded-lg flex flex-col items-center justify-center p-3 text-center shrink-0">
                    <Clock className="w-5 h-5 text-orange-500 mb-1" />
                    <p className="text-[10px] font-medium text-orange-800 dark:text-orange-200">Offline</p>
                  </div>
                )}

                {/* Info Section */}
                <div className="flex-1 flex flex-col justify-between">
                  <div>
                    {/* Header: Profile, Status & Verifier */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3">
                        <ProfileImage
                          avatarUrl={payment.profiles.avatar_url}
                          fullName={payment.profiles.full_name}
                          email={payment.profiles.email}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <h4 className="font-bold text-gray-900 dark:text-gray-100 truncate flex items-center gap-2">
                            {payment.profiles.full_name || "Attendee"}
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${getStatusColor(payment.payment_status)}`}>
                              {payment.payment_status.toUpperCase()}
                            </span>
                          </h4>
                          <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                            {payment.profiles.email}
                          </p>
                        </div>
                      </div>
                      <div className="text-left sm:text-right shrink-0">
                        <p className="text-[10px] text-gray-400 dark:text-gray-500 uppercase tracking-tight">
                          Verification Detail
                        </p>
                        <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                          By {payment.verifier_profile?.full_name || "System"} {payment.payment_verified_at ? `• ${formatDate(payment.payment_verified_at)}` : ''}
                        </p>
                      </div>
                    </div>

                    {/* Financial Meta Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-gray-50/30 dark:bg-gray-800/20 border border-gray-100/50 dark:border-gray-800/50 p-2.5 rounded-lg mb-3">
                      <div className="col-span-1">
                        <p className="text-[9px] text-gray-500 dark:text-gray-400 uppercase font-semibold">Amount Verified</p>
                        <p className="text-base font-black text-gray-900 dark:text-gray-100">
                          ₹{displayAmount !== null ? displayAmount.toLocaleString() : "—"}
                        </p>
                      </div>
                      <div className="col-span-1">
                        <p className="text-[9px] text-gray-500 dark:text-gray-400 uppercase font-semibold">Registered On</p>
                        <p className="text-xs font-medium text-gray-700 dark:text-gray-300">
                          {formatDate(payment.created_at)}
                        </p>
                      </div>
                      {couponCode && (
                        <div className="col-span-1">
                          <p className="text-[9px] text-gray-500 dark:text-gray-400 uppercase font-semibold">Coupon</p>
                          <div className="flex items-center gap-1">
                            <Tag className="w-2.5 h-2.5 text-green-600" />
                            <p className="text-xs font-bold text-green-600 dark:text-green-400">
                              {couponCode}
                            </p>
                          </div>
                        </div>
                      )}
                      <div className="col-span-1">
                        <p className="text-[9px] text-gray-500 dark:text-gray-400 uppercase font-semibold">AI Confidence</p>
                        <div className="flex items-center gap-1.5">
                          <p className={`text-xs font-bold ${payment.ai_confidence_score !== null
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
                              <Info className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* AI Feedback Snippet */}
                    {payment.ai_validation_reason && (
                      <div className="bg-blue-50/20 dark:bg-blue-900/5 border border-blue-100/30 dark:border-blue-900/10 p-2 rounded-md">
                        <div className="flex items-start gap-2">
                          <Sparkles className="w-3 h-3 text-blue-400 shrink-0 mt-0.5" />
                          <p className="text-[10px] text-blue-800 dark:text-blue-300 leading-relaxed italic">
                            &quot;{payment.ai_validation_reason}&quot;
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}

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
    </div>
  );
};

export default PaymentHistoryTab;
