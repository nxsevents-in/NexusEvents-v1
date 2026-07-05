import { supabase } from '@/integrations/supabase/client';

export interface PaymentDebugInfo {
  attendeeId: string;
  userName: string;
  eventPaymentMethod: string;
  paymentStatus: string;
  paymentScreenshotUrl: string | null;
  hasScreenshot: boolean;
  detectedMethod: string;
  issueDescription: string;
}

/**
 * Debug payment method detection for a specific event
 */
export const debugPaymentMethodDetection = async (eventId: string): Promise<PaymentDebugInfo[]> => {
  try {
    const { data, error } = await supabase.rpc('debug_payment_method_detection', {
      p_event_id: eventId
    });

    if (error) {
      console.error('Error debugging payment method detection:', error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error('Error debugging payment method detection:', error);
    return [];
  }
};

/**
 * Fix payment method detection for a specific event
 */
export const fixPaymentMethodDetection = async (eventId: string) => {
  try {
    const { data, error } = await supabase.rpc('fix_payment_method_detection', {
      p_event_id: eventId
    });

    if (error) {
      console.error('Error fixing payment method detection:', error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error('Error fixing payment method detection:', error);
    return [];
  }
};

/**
 * Get event payment configuration
 */
export const getEventPaymentConfig = async (eventId: string) => {
  try {
    const { data, error } = await supabase
      .from('events')
      .select('id, title, payment_method, upi_id, ticket_price')
      .eq('id', eventId)
      .single();

    if (error) {
      console.error('Error getting event payment config:', error);
      return null;
    }

    return data;
  } catch (error) {
    console.error('Error getting event payment config:', error);
    return null;
  }
};

/**
 * Get attendee payment details
 */
export const getAttendeePaymentDetails = async (eventId: string) => {
  try {
    const { data, error } = await supabase
      .from('event_attendees')
      .select(`
        id,
        user_id,
        payment_status,
        payment_screenshot_url,
        payment_submitted_at,
        payment_verified_at,
        profiles:user_id (
          full_name,
          email
        )
      `)
      .eq('event_id', eventId)
      .not('payment_status', 'is', null);

    if (error) {
      console.error('Error getting attendee payment details:', error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error('Error getting attendee payment details:', error);
    return [];
  }
};













