import { supabase } from '@/integrations/supabase/client';
import { NotificationService } from '@/utils/notificationService';

export class FeedbackReminderService {
  /**
   * Trigger feedback reminders for ended events
   * This can be called manually or scheduled
   */
  static async triggerFeedbackReminders() {
    try {
      // Call the Netlify function to send feedback reminders
      const response = await fetch('/.netlify/functions/send-feedback-reminders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      return result;
    } catch (error) {
      console.error('Error triggering feedback reminders:', error);
      throw error;
    }
  }

  /**
   * Check if an event has ended and has feedback enabled
   */
  static async checkEventFeedbackStatus(eventId: string) {
    try {
      const { data: event, error } = await supabase
        .from('events')
        .select(`
          id,
          title,
          end_date,
          feedback_enabled,
          feedback_form_id
        `)
        .eq('id', eventId)
        .single();

      if (error) {
        throw error;
      }

      if (!event) {
        return { hasEnded: false, hasFeedback: false };
      }

      const now = new Date();
      const endDate = new Date(event.end_date);
      const hasEnded = endDate <= now;
      const hasFeedback = event.feedback_enabled && event.feedback_form_id;

      return { hasEnded, hasFeedback, event };
    } catch (error) {
      console.error('Error checking event feedback status:', error);
      throw error;
    }
  }

  /**
   * Get feedback completion statistics for an event
   */
  static async getFeedbackStats(eventId: string) {
    try {
      // Get event details
      const { data: event, error: eventError } = await supabase
        .from('events')
        .select('feedback_form_id')
        .eq('id', eventId)
        .single();

      if (eventError || !event?.feedback_form_id) {
        return { totalAttendees: 0, respondedCount: 0, responseRate: 0 };
      }

      // Get total attendees
      const { data: attendees, error: attendeesError } = await supabase
        .from('event_attendees')
        .select('user_id')
        .eq('event_id', eventId)
        .in('status', ['registered', 'attending', 'confirmed']);

      if (attendeesError) {
        throw attendeesError;
      }

      const totalAttendees = attendees?.length || 0;

      // Get feedback responses
      const { data: responses, error: responsesError } = await supabase
        .from('feedback_responses')
        .select('user_id')
        .eq('form_id', event.feedback_form_id);

      if (responsesError) {
        throw responsesError;
      }

      const respondedCount = responses?.length || 0;
      const responseRate = totalAttendees > 0 ? (respondedCount / totalAttendees) * 100 : 0;

      return {
        totalAttendees,
        respondedCount,
        responseRate: Math.round(responseRate * 100) / 100
      };
    } catch (error) {
      console.error('Error getting feedback stats:', error);
      throw error;
    }
  }

  /**
   * Send manual feedback reminder for a specific event
   */
  static async sendManualFeedbackReminder(eventId: string) {
    try {
      // Check if event has feedback enabled
      const { hasFeedback, event } = await this.checkEventFeedbackStatus(eventId);

      if (!hasFeedback) {
        throw new Error('Event does not have feedback enabled');
      }

      // Get attendees who haven't submitted feedback
      const { data: attendees, error: attendeesError } = await supabase
        .from('event_attendees')
        .select('user_id')
        .eq('event_id', eventId);

      if (attendeesError) {
        throw attendeesError;
      }

      if (!attendees || attendees.length === 0) {
        return { message: 'No attendees found for this event' };
      }

      // Get user profiles separately
      const userIds = attendees.map(a => a.user_id);
      
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('user_id, full_name, email')
        .in('user_id', userIds);

      if (profilesError) {
        throw profilesError;
      }

      // Create a map of user_id to profile
      const profileMap = new Map();
      profiles?.forEach(profile => {
        profileMap.set(profile.user_id, profile);
      });

      // Filter out attendees without profiles (shouldn't happen, but just in case)
      const validAttendees = attendees.filter(a => profileMap.has(a.user_id));
      
      if (validAttendees.length === 0) {
        return { message: 'No valid attendees found for this event' };
      }

      // Check which attendees have already submitted feedback
      const { data: existingResponses, error: responsesError } = await supabase
        .from('feedback_responses')
        .select('user_id')
        .eq('form_id', event.feedback_form_id);

      if (responsesError) {
        throw responsesError;
      }

      const respondedUserIds = new Set((existingResponses || []).map(r => r.user_id));
      const attendeesNeedingFeedback = validAttendees.filter(a => !respondedUserIds.has(a.user_id));

      if (attendeesNeedingFeedback.length === 0) {
        return { message: 'All attendees have already submitted feedback' };
      }

      // Send notifications using the dedicated service
      const attendeeIds = attendeesNeedingFeedback.map(attendee => attendee.user_id);
      
      const result = await NotificationService.sendFeedbackReminderNotification(eventId, attendeeIds);

      if (!result) {
        throw new Error('Failed to send feedback reminder notifications');
      }

      return result;
    } catch (error) {
      console.error('Error sending manual feedback reminder:', error);
      throw error;
    }
  }
}
