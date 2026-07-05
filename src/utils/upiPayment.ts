import { supabase } from '@/integrations/supabase/client';
import { getStoragePublicUrl } from '@/utils/supabaseUrl';

export interface UPIPaymentData {
  upiId: string;
  screenshotUrl?: string;
  eventId: string;
  userId: string;
}

/**
 * Check if payments bucket exists and create it if needed
 */
export const ensurePaymentsBucket = async (): Promise<boolean> => {
  try {
    // Try to list files from the bucket to check if it exists
    const { data, error } = await supabase.storage
      .from('payments')
      .list('', { limit: 1 });

    if (error && error.message.includes('Bucket not found')) {
      // Note: Bucket creation should be done via migration or admin interface
      // For now, we'll just return false and use fallback
      return false;
    }

    return true;
  } catch (error) {
    console.error('Error checking payments bucket:', error);
    return false;
  }
};

/**
 * Upload payment screenshot to Supabase storage
 */
export const uploadPaymentScreenshot = async (
  file: File,
  eventId: string,
  userId: string
): Promise<string | null> => {
  try {
    // Validate inputs
    if (!file || !eventId || !userId) {
      console.error('Missing required parameters for upload');
      return null;
    }

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      console.error('Invalid file type:', file.type);
      return null;
    }

    // Validate file size (5MB limit)
    if (file.size > 5 * 1024 * 1024) {
      console.error('File too large:', file.size);
      return null;
    }

    // Check if payments bucket exists
    const bucketExists = await ensurePaymentsBucket();
    
    if (bucketExists) {
      try {
        // Generate unique filename with folder structure for RLS
        const timestamp = new Date().getTime();
        const fileExtension = file.name.split('.').pop() || 'jpg';
        const fileName = `${userId}/${eventId}/payment_${timestamp}.${fileExtension}`;

        const { error } = await supabase.storage
          .from('payments')
          .upload(fileName, file, {
            cacheControl: '3600',
            upsert: false
          });

        if (error) {
          console.warn('Storage upload failed, using base64 fallback:', error);
          throw error;
        }

        return getStoragePublicUrl('payments', fileName);
      } catch (storageError) {
        console.warn('Payment screenshot storage upload failed, falling back to base64:', storageError);
        // Fall through to base64 fallback below
      }
    }
    
    // Fallback: Convert to base64 and store as data URL
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        resolve(reader.result as string);
      };
      reader.readAsDataURL(file);
    });
  } catch (error) {
    console.error('Error uploading payment screenshot:', error);
    return null;
  }
};

/**
 * Increment coupon usage count
 */
export const incrementCouponUsage = async (eventId: string, code: string): Promise<void> => {
  console.log(`[REG-FLOW] incrementCouponUsage: starting update for ${code} (event: ${eventId})`);
  try {
    // Determine the ID via lookup (case-insensitive)
    const { data: coupon, error: fetchError } = await supabase
      .from('coupons')
      .select('id, current_uses')
      .eq('event_id', eventId)
      .ilike('code', code)
      .maybeSingle();

    if (fetchError || !coupon) return;

    // Increment count
    await supabase
      .from('coupons')
      .update({ current_uses: (coupon.current_uses || 0) + 1 })
      .eq('id', coupon.id);
    console.log(`[REG-FLOW] incrementCouponUsage: success for ${code}`);
  } catch (error) {
    console.error(`[REG-FLOW] incrementCouponUsage: error for ${code}`, error);
  }
};

/**
 * Generate UPI payment URL
 */
export const generateUPIUrl = (upiId: string, eventName: string, amount: number): string => {
  const encodedEventName = encodeURIComponent(eventName);
  const encodedUpiId = encodeURIComponent(upiId);
  
  return `upi://pay?pa=${encodedUpiId}&pn=${encodedUpiId}&tn=${encodedEventName}&am=${amount}&cu=INR`;
};

/**
 * Update event with UPI ID
 */
export const updateEventUPIId = async (eventId: string, upiId: string): Promise<boolean> => {
  try {
    const { error } = await supabase
      .from('events')
      .update({ 
        upi_id: upiId,
        payment_verification_required: true 
      })
      .eq('id', eventId);

    if (error) {
      console.error('Error updating event UPI ID:', error);
      return false;
    }

    return true;
  } catch (error) {
    console.error('Error updating event UPI ID:', error);
    return false;
  }
};

/**
 * Update attendee payment screenshot by ID (no lookup - use when attendee was just created).
 * More reliable than submitPaymentVerification when we have the attendee id from insert.
 */
export const updateAttendeePaymentScreenshot = async (
  attendeeId: string,
  screenshotUrl: string,
  aiValidationResult?: any,
  autoVerify: boolean = false
): Promise<boolean> => {
  console.log(`[REG-FLOW] updateAttendeePaymentScreenshot: attendee=${attendeeId}, autoVerify=${autoVerify}`);
  try {
    const updateData: any = {
      payment_screenshot_url: screenshotUrl,
      payment_status: autoVerify ? 'verified' : 'pending',
      payment_submitted_at: new Date().toISOString(),
    };
    
    if (autoVerify) {
      updateData.payment_verified_at = new Date().toISOString();
      updateData.payment_verified_by = null;
      updateData.payment_verification_source = 'system (AI auto-verify)';
    }

    if (aiValidationResult) {
      updateData.ai_validation_result = aiValidationResult;
      // Convert confidence (0-100) to a fraction (0.00-1.00) to match numeric(3,2) precision
      updateData.ai_confidence_score = Math.min(1.0, Math.max(0.0, (aiValidationResult.confidence || 0) / 100));
      updateData.ai_validation_reason = aiValidationResult.reason;
    }
    const { error } = await supabase
      .from('event_attendees')
      .update(updateData)
      .eq('id', attendeeId);
    if (error) {
      console.error('Error updating attendee payment screenshot:', error);
      return false;
    }
    return true;
  } catch (error) {
    console.error('Error in updateAttendeePaymentScreenshot:', error);
    return false;
  }
};

/**
 * Submit payment verification
 */
export const submitPaymentVerification = async (
  eventId: string, 
  userId: string, 
  screenshotUrlOrType: string,
  aiValidationResult?: any
): Promise<boolean> => {
  console.log(`[REG-FLOW] submitPaymentVerification: event=${eventId}, user=${userId}, type=${screenshotUrlOrType === 'offline_payment_requested' ? 'OFFLINE' : 'UPI'}`);
  try {
    // Submitting payment verification - retry attendee lookup (attendee may have just been created)
    const maxRetries = 3;
    const retryDelayMs = 400;
    let attendee: { id: string; payment_status: string } | null = null;
    let attendeeError: any = null;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      const result = await supabase
        .from('event_attendees')
        .select('id, payment_status')
        .eq('event_id', eventId)
        .eq('user_id', userId)
        .single();

      if (result.error) {
        attendeeError = result.error;
        if (result.error.code === 'PGRST116' && attempt < maxRetries - 1) {
          await new Promise((r) => setTimeout(r, retryDelayMs));
          continue;
        }
        break;
      }
      attendee = result.data;
      break;
    }

    if (attendeeError) {
      console.error('Error finding attendee:', attendeeError);
      return false;
    }

    if (!attendee) {
      console.error('No attendee record found');
      return false;
    }

    // Found attendee record

    // Determine if this is a screenshot URL or payment type
    const isOfflineRequest = screenshotUrlOrType === 'offline_payment_requested';
    
    // Update payment status
    const updateData: any = {
      payment_status: 'pending'
    };
    
    // Setting payment status to pending

    if (isOfflineRequest) {
      // For offline payments, no screenshot URL
      updateData.payment_screenshot_url = null;
    } else {
      // For UPI payments, include screenshot URL and timestamp
      updateData.payment_screenshot_url = screenshotUrlOrType;
      updateData.payment_submitted_at = new Date().toISOString();

      // Add AI validation results if provided
      if (aiValidationResult) {
        updateData.ai_validation_result = aiValidationResult;
        // Convert confidence (0-100) to a fraction (0.00-1.00) to match numeric(3,2) precision
        updateData.ai_confidence_score = Math.min(1.0, Math.max(0.0, (aiValidationResult.confidence || 0) / 100));
        updateData.ai_validation_reason = aiValidationResult.reason;
      }
    }

    const { error } = await supabase
      .from('event_attendees')
      .update(updateData)
      .eq('id', attendee.id);

    if (error) {
      console.error('Error updating payment status:', error);
      return false;
    }

    // Verify the payment status was set correctly
    const { data: verifyData, error: verifyError } = await supabase
      .from('event_attendees')
      .select('payment_status')
      .eq('id', attendee.id)
      .single();

    if (verifyError) {
      console.error('Error verifying payment status update:', verifyError);
    } else {
      // Payment status updated
    }

    // Payment status updated successfully
    return true;
  } catch (error) {
    console.error('Error submitting payment verification:', error);
    return false;
  }
};

/**
 * Verify payment (for hosts)
 */
export const verifyPayment = async (
  attendeeId: string, 
  status: 'verified' | 'rejected',
  verifiedBy: string,
  rejectionNotes?: string
): Promise<boolean> => {
  console.log(`[REG-FLOW] verifyPayment: attendee=${attendeeId}, status=${status}, by=${verifiedBy}`);
  try {
    // Log ALL terminal states (verified or rejected) to history for archival tracking
    // This ensures we have a record even if the attendee record is later deleted/cancelled.
    const { data: attendee, error: attendeeError } = await supabase
      .from('event_attendees')
      .select(`
        event_id,
        user_id,
        payment_screenshot_url,
        ai_confidence_score,
        ai_validation_reason,
        ai_validation_result
      `)
      .eq('id', attendeeId)
      .single();

    if (attendee && !attendeeError) {
      const finalReason = status === 'rejected' 
        ? [attendee.ai_validation_reason, rejectionNotes].filter(Boolean).join(' | Host Notes: ')
        : attendee.ai_validation_reason;

      // Extract amount from AI result if available
      const aiResult = attendee.ai_validation_result as any;
      const amount = aiResult?.finalPrice || null;

      const { error: historyError } = await supabase
        .from('payment_history')
        .insert({
          event_id: attendee.event_id,
          user_id: attendee.user_id,
          status, // 'verified' or 'rejected'
          processed_by: verifiedBy,
          screenshot_url: attendee.payment_screenshot_url,
          amount,
          ai_confidence_score: attendee.ai_confidence_score,
          ai_validation_reason: finalReason,
          ai_validation_result: attendee.ai_validation_result,
          occurred_at: new Date().toISOString()
        });

      if (historyError) {
        console.error('Error logging payment action to history table:', historyError);
      }

      // If rejected, update the attendee record reason as well
      if (status === 'rejected') {
        await supabase
          .from('event_attendees')
          .update({
            ai_validation_reason: finalReason
          })
          .eq('id', attendeeId);
      }
    }

    const { error } = await supabase
      .from('event_attendees')
      .update({
        payment_status: status,
        payment_verified_at: status === 'verified' ? new Date().toISOString() : null,
        payment_verified_by: verifiedBy
      })
      .eq('id', attendeeId);

    if (error) {
      console.error('Error verifying payment:', error);
      return false;
    }

    return true;
  } catch (error) {
    console.error('Error verifying payment:', error);
    return false;
  }
};

/**
 * Get payment status for an attendee
 */
export const getPaymentStatus = async (eventId: string, userId: string): Promise<string | null> => {
  try {
    const { data, error } = await supabase
      .from('event_attendees')
      .select('payment_status, ai_confidence_score, ai_validation_result')
      .eq('event_id', eventId)
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      console.error('Error getting payment status:', error);
      return null;
    }

    // If no record found, return null
    if (!data) {
      return null;
    }

    // Payment status check completed
    return data.payment_status;
  } catch (error) {
    console.error('Error getting payment status:', error);
    return null;
  }
};

/**
 * Check if event requires payment verification
 */
export const isPaymentVerificationRequired = async (eventId: string): Promise<boolean> => {
  try {
    const { data, error } = await supabase
      .from('events')
      .select('payment_verification_required, ticket_price')
      .eq('id', eventId)
      .single();

    if (error) {
      console.error('Error checking payment verification requirement:', error);
      return false;
    }

    return data.payment_verification_required && data.ticket_price > 0;
  } catch (error) {
    console.error('Error checking payment verification requirement:', error);
    return false;
  }
};

/**
 * Get pending payments for an event (for hosts)
 */
export const getPendingPayments = async (eventId: string) => {
  try {
    // Fetching pending payments for event: ${eventId}
    
    // First, get the basic attendee data
    const { data: attendees, error: attendeesError } = await supabase
      .from('event_attendees')
      .select(`
        id,
        user_id,
        payment_status,
        payment_screenshot_url,
        payment_verified_at,
        created_at,
        ai_validation_result,
        ai_confidence_score,
        ai_validation_reason
      `)
      .eq('event_id', eventId)
      .eq('payment_status', 'pending')
      .order('created_at', { ascending: false });

    if (attendeesError) {
      console.error('Error getting pending payments:', attendeesError);
      return [];
    }

    if (!attendees || attendees.length === 0) {
      return [];
    }

    // Then, get profile data for each attendee
    const attendeesWithProfiles = await Promise.all(
      attendees.map(async (attendee) => {
        try {
          const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('full_name, email, avatar_url')
            .eq('user_id', attendee.user_id)
            .single();

          if (profileError) {
            console.error('Error fetching profile for user:', attendee.user_id, profileError);
            return {
              ...attendee,
              profiles: {
                full_name: 'Unknown User',
                email: null,
                avatar_url: null
              }
            };
          }

          return {
            ...attendee,
            profiles: profile
          };
        } catch (error) {
          console.error('Error processing attendee profile:', error);
          return {
            ...attendee,
            profiles: {
              full_name: 'Unknown User',
              email: null,
              avatar_url: null
            }
          };
        }
      })
    );

    return attendeesWithProfiles;
  } catch (error) {
    console.error('Error getting pending payments:', error);
    return [];
  }
};

/**
 * Process payment screenshot upload
 */
export const processPaymentScreenshot = async (
  file: File,
  eventId: string,
  userId: string
): Promise<{ success: boolean; error?: string; screenshotUrl?: string }> => {
  try {
    // Upload the screenshot
    const screenshotUrl = await uploadPaymentScreenshot(file, eventId, userId);
    
    if (!screenshotUrl) {
      return {
        success: false,
        error: 'Failed to upload payment screenshot'
      };
    }

    // Attendee update handled elsewhere

    return {
      success: true,
      screenshotUrl: screenshotUrl
    };

  } catch (error) {
    console.error('Error processing payment:', error);
    return {
      success: false,
      error: 'An unexpected error occurred while processing payment'
    };
  }
};
