import { supabase } from '@/integrations/supabase/client';

export type TicketEmailType = 'free' | 'paid-confirmed' | 'payment-rejected';

/**
 * Invokes the send-ticket-email edge function.
 * Used when an attendee registers (free) or when payment is verified (paid-confirmed).
 * Callers are responsible for showing toasts/feedback based on the result.
 */
export async function sendTicketEmail(
  eventId: string,
  attendeeId: string,
  type: TicketEmailType
): Promise<{ success: boolean; error?: unknown }> {
  try {
    const { error } = await supabase.functions.invoke('send-ticket-email', {
      body: { eventId, attendeeId, type },
    });
    if (error) {
      console.error('Failed to send ticket email', error);
      return { success: false, error };
    }
    return { success: true };
  } catch (err) {
    console.error('Error invoking send-ticket-email function', err);
    return { success: false, error: err };
  }
}
