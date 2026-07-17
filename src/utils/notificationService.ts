import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';

type NotificationType = 'info' | 'success' | 'warning' | 'error';

export class NotificationService {
  /**
   * Create a notification for a specific user
   */
  static async createUserNotification(
    userId: string,
    title: string,
    message: string,
    type: NotificationType = 'info',
    eventId?: string,
    relatedUserId?: string
  ) {
    try {
      const { data, error } = await supabase
        .from('notifications')
        .insert({
          user_id: userId,
          title,
          message,
          type,
          event_id: eventId || null,
          related_user_id: relatedUserId || null
        })
        .select()
        .single();

      if (error) {
        console.error('Error creating notification in DB:', error);
        return null;
      }

      return data;
    } catch (error) {
      console.error('Error creating notification:', error);
      return null;
    }
  }

  /**
   * Create notification for event creator when someone RSVPs
   */
  static async notifyEventCreatorOnRSVP(eventId: string, attendeeName: string) {
    try {
      // Get event creator
      const { data: event, error: eventError } = await supabase
        .from('events')
        .select('creator_id, title')
        .eq('id', eventId)
        .single();

      if (eventError || !event) {
        console.error('Error getting event:', eventError);
        return;
      }

      // Create notification for event creator
      await this.createUserNotification(
        event.creator_id,
        'New Attendee',
        `${attendeeName} joined your event "${event.title}"`,
        'success',
        eventId
      );
    } catch (error) {
      console.error('Error notifying event creator:', error);
    }
  }

  /**
   * Create notification for event creator when someone cancels RSVP
   */
  static async notifyEventCreatorOnCancel(eventId: string, attendeeName: string) {
    try {
      // Get event creator
      const { data: event, error: eventError } = await supabase
        .from('events')
        .select('creator_id, title')
        .eq('id', eventId)
        .single();

      if (eventError || !event) {
        console.error('Error getting event:', eventError);
        return;
      }

      // Create notification for event creator
      await this.createUserNotification(
        event.creator_id,
        'Attendee Cancelled',
        `${attendeeName} cancelled their RSVP for "${event.title}"`,
        'warning',
        eventId
      );
    } catch (error) {
      console.error('Error notifying event creator:', error);
    }
  }

  /**
   * Send feedback reminder notification to attendees
   */
  static async sendFeedbackReminderNotification(eventId: string, attendeeIds: string[]) {
    try {
      // Get event details
      const { data: event, error: eventError } = await supabase
        .from('events')
        .select('title, feedback_form_id')
        .eq('id', eventId)
        .single();

      if (eventError || !event) {
        console.error('Error getting event:', eventError);
        return;
      }

      // Create notifications for all attendees
      const notifications = attendeeIds.map(userId => ({
        user_id: userId,
        title: '📝 Event Feedback Reminder',
        message: `How was "${event.title}"? Share your feedback to help improve future events!`,
        type: 'info' as const,
        event_id: eventId,
        is_read: false,
        created_at: new Date().toISOString()
      }));

      const { data: createdNotifications, error: notificationError } = await supabase
        .from('notifications')
        .insert(notifications)
        .select();

      if (notificationError) {
        console.error('Error sending feedback reminder notifications:', notificationError);
        return;
      }

      return {
        message: `Sent ${notifications.length} feedback reminders`,
        attendeesNotified: notifications.length
      };
    } catch (error) {
      console.error('Error sending feedback reminder notifications:', error);
      throw error;
    }
  }

  /**
   * Create notification for event attendees when event is updated
   */
  static async notifyEventAttendeesOnUpdate(eventId: string, updateMessage: string) {
    try {
      // Get all attendees for the event
      const { data: attendees, error: attendeesError } = await supabase
        .from('event_attendees')
        .select('user_id')
        .eq('event_id', eventId)
        .in('status', ['registered', 'attending', 'confirmed']);

      if (attendeesError || !attendees) {
        console.error('Error getting attendees:', attendeesError);
        return;
      }

      // Get event details
      const { data: event, error: eventError } = await supabase
        .from('events')
        .select('title')
        .eq('id', eventId)
        .single();

      if (eventError || !event) {
        console.error('Error getting event:', eventError);
        return;
      }

      // Create notifications for all attendees
      const notifications = attendees.map(attendee => ({
        user_id: attendee.user_id,
        title: 'Event Updated',
        message: `The event "${event.title}" has been updated: ${updateMessage}`,
        type: 'info' as NotificationType,
        event_id: eventId
      }));

      const { error: insertError } = await supabase
        .from('notifications')
        .insert(notifications);

      if (insertError) {
        console.error('Error creating attendee notifications:', insertError);
      }
    } catch (error) {
      console.error('Error notifying event attendees:', error);
    }
  }

  /**
   * Create notification for event attendees when event is cancelled
   */
  static async notifyEventAttendeesOnCancel(eventId: string) {
    try {
      // Get all attendees for the event
      const { data: attendees, error: attendeesError } = await supabase
        .from('event_attendees')
        .select('user_id')
        .eq('event_id', eventId)
        .in('status', ['registered', 'attending', 'confirmed']);

      if (attendeesError || !attendees) {
        console.error('Error getting attendees:', attendeesError);
        return;
      }

      // Get event details
      const { data: event, error: eventError } = await supabase
        .from('events')
        .select('title')
        .eq('id', eventId)
        .single();

      if (eventError || !event) {
        console.error('Error getting event:', eventError);
        return;
      }

      // Create notifications for all attendees
      const notifications = attendees.map(attendee => ({
        user_id: attendee.user_id,
        title: 'Event Cancelled',
        message: `The event "${event.title}" has been cancelled`,
        type: 'error' as NotificationType,
        event_id: eventId
      }));

      const { error: insertError } = await supabase
        .from('notifications')
        .insert(notifications);

      if (insertError) {
        console.error('Error creating cancellation notifications:', insertError);
      }
    } catch (error) {
      console.error('Error notifying event attendees:', error);
    }
  }

  private static isCreatingReminders = false;

  /**
   * Create reminder notifications for upcoming events for a specific user
   */
  static async createEventReminders(userId: string) {
    if (this.isCreatingReminders) return;
    this.isCreatingReminders = true;

    try {
      const now = new Date();
      const oneHourFromNow = new Date(now.getTime() + 60 * 60 * 1000);
      const oneDayFromNow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

      // Get upcoming events the user is attending
      const { data: attendingEvents, error: attendingError } = await supabase
        .from('events')
        .select(`
          id,
          title,
          start_date,
          event_attendees!inner(user_id, status)
        `)
        .eq('event_attendees.user_id', userId)
        .in('event_attendees.status', ['registered', 'attending', 'confirmed'])
        .gte('start_date', now.toISOString())
        .lt('start_date', oneDayFromNow.toISOString());

      // Get upcoming events the user created
      const { data: createdEvents, error: createdError } = await supabase
        .from('events')
        .select(`
          id,
          title,
          start_date
        `)
        .eq('creator_id', userId)
        .gte('start_date', now.toISOString())
        .lt('start_date', oneDayFromNow.toISOString());

      if (attendingError) console.error('Error fetching attending events for reminders:', attendingError);
      if (createdError) console.error('Error fetching created events for reminders:', createdError);

      // Combine and deduplicate events
      const allEvents = [...(attendingEvents || []), ...(createdEvents || [])];
      const uniqueEvents = Array.from(new Map(allEvents.map(e => [e.id, e])).values());

      for (const event of uniqueEvents) {
        const startDate = new Date(event.start_date);
        const diffInMs = startDate.getTime() - now.getTime();
        const diffInHours = diffInMs / (1000 * 60 * 60);

        let reminderType: '1h' | '24h' | null = null;
        let title = '';
        let message = '';

        const isTomorrow = (() => {
          const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          const startDay = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
          const diffDays = Math.round((startDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
          return diffDays === 1;
        })();

        if (diffInHours <= 1) {
          reminderType = '1h';
          title = '⏰ Event Starting Soon';
          message = `Your event "${event.title}" starts in less than an hour!`;
        } else if (isTomorrow) {
          reminderType = '24h';
          title = '📅 Event Tomorrow';
          message = `Your event "${event.title}" is tomorrow. Get ready!`;
        } else if (diffInHours <= 24) {
          reminderType = '24h';
          title = '🔔 Upcoming Event';
          message = `Your event "${event.title}" is coming up soon.`;
        }

        if (reminderType) {
          const reminderKey = `reminder_sent_${userId}_${event.id}_${reminderType}`;
          
          // Check if we already sent this reminder on this device recently
          if (typeof window !== 'undefined' && window.localStorage.getItem(reminderKey)) {
            continue;
          }

          // Check if a reminder of this type already exists for this user and event in DB
          const { data: existing, error: existingError } = await supabase
            .from('notifications')
            .select('id')
            .eq('user_id', userId)
            .eq('event_id', event.id)
            .eq('type', 'reminder')
            .contains('metadata', { reminder_type: reminderType })
            .maybeSingle();

          if (existing) {
            // It's in the DB, so we can mark it as sent locally too
            if (typeof window !== 'undefined') {
              window.localStorage.setItem(reminderKey, 'true');
            }
          } else if (!existingError) {
            const { error: insertError } = await supabase.from('notifications').insert({
              user_id: userId,
              title,
              message,
              type: 'reminder',
              event_id: event.id,
              metadata: { reminder_type: reminderType }
            });
            if (insertError) {
              console.error('Error inserting reminder notification:', insertError);
            } else if (typeof window !== 'undefined') {
              // Successfully inserted
              window.localStorage.setItem(reminderKey, 'true');
            }
          }
        }
      }
    } catch (error) {
      console.error('Error creating event reminders:', error);
    } finally {
      this.isCreatingReminders = false;
    }
  }

  /**
   * Create notification when someone joins an event you're hosting
   */
  static async notifyHostOnJoin(eventId: string, attendeeName: string, attendeeId: string) {
    try {
      // Get event details
      const { data: event, error: eventError } = await supabase
        .from('events')
        .select('creator_id, title')
        .eq('id', eventId)
        .single();

      if (eventError || !event) {
        console.error('Error getting event:', eventError);
        return;
      }

      // Create notification for event creator
      await this.createUserNotification(
        event.creator_id,
        'New Attendee',
        `${attendeeName} joined your event "${event.title}"`,
        'success',
        eventId,
        attendeeId
      );
    } catch (error) {
      console.error('Error notifying host:', error);
    }
  }

  /**
   * Create notification when someone leaves an event you're hosting
   */
  static async notifyHostOnLeave(eventId: string, attendeeName: string, attendeeId: string) {
    try {
      // Get event details
      const { data: event, error: eventError } = await supabase
        .from('events')
        .select('creator_id, title')
        .eq('id', eventId)
        .single();

      if (eventError || !event) {
        console.error('Error getting event:', eventError);
        return;
      }

      // Create notification for event creator
      await this.createUserNotification(
        event.creator_id,
        'Attendee Left',
        `${attendeeName} left your event "${event.title}"`,
        'warning',
        eventId,
        attendeeId
      );
    } catch (error) {
      console.error('Error notifying host:', error);
    }
  }

  /**
   * Create notification when a new host is added to an event
   */
  static async notifyNewHost(eventId: string, newHostEmail: string, addedByUserId: string) {
    try {
      // Get event details
      const { data: event, error: eventError } = await supabase
        .from('events')
        .select('title')
        .eq('id', eventId)
        .single();

      if (eventError || !event) {
        console.error('Error getting event:', eventError);
        return;
      }

      // Get the user who was added as host
      const { data: newHostUser, error: userError } = await supabase
        .from('profiles')
        .select('user_id')
        .eq('email', newHostEmail)
        .single();

      if (userError || !newHostUser) {
        console.error('Error getting new host user from profiles:', userError);
        return;
      }

      const newHostUserId = newHostUser.user_id;

      // Get the user who added the host
      const { data: addedByUser, error: addedByError } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('user_id', addedByUserId)
        .single();

      const addedByName = addedByError ? 'Someone' : (addedByUser?.full_name || 'Someone');

      // Create notification for the new host
      await this.createUserNotification(
        newHostUserId,
        'You\'re Now a Host!',
        `${addedByName} added you as a host for "${event.title}"`,
        'success',
        eventId,
        addedByUserId
      );
    } catch (error) {
      console.error('Error notifying new host:', error);
    }
  }

  /**
   * Create notification when a report is acted upon by an admin
   */
  static async notifyReportAction(
    reportId: string,
    eventId: string,
    reportedByUserId: string,
    actionTaken: string,
    adminNotes?: string,
    adminUserId?: string
  ) {
    try {
      // Get event details
      const { data: event, error: eventError } = await supabase
        .from('events')
        .select('title')
        .eq('id', eventId)
        .single();

      if (eventError || !event) {
        console.error('Error getting event:', eventError);
        return;
      }

      // Determine notification type and message based on action
      let notificationType: NotificationType = 'info';
      let title = 'Report Update';
      let message = '';

      switch (actionTaken) {
        case 'warning':
          notificationType = 'warning';
          title = 'Event Warning Issued';
          message = `A warning has been issued for the event "${event.title}" based on your report.`;
          break;
        case 'event_removed':
          notificationType = 'success';
          title = 'Event Removed';
          message = `The event "${event.title}" has been removed based on your report.`;
          break;
        case 'user_suspended':
          notificationType = 'success';
          title = 'User Suspended';
          message = `The event creator for "${event.title}" has been suspended based on your report.`;
          break;
        case 'dismissed':
          notificationType = 'info';
          title = 'Report Dismissed';
          message = `Your report for "${event.title}" has been reviewed and no violation was found.`;
          break;
        case 'resolved':
          notificationType = 'success';
          title = 'Report Resolved';
          message = `Your report for "${event.title}" has been resolved.`;
          break;
        default:
          notificationType = 'info';
          title = 'Report Update';
          message = `The status of your report for "${event.title}" has been updated.`;
      }

      // Add admin notes to message if provided
      if (adminNotes && adminNotes.trim()) {
        message += `\n\nAdmin Notes: ${adminNotes}`;
      }

      // Create notification for the user who reported
      const notificationResult = await this.createUserNotification(
        reportedByUserId,
        title,
        message,
        notificationType,
        eventId,
        adminUserId
      );
      return notificationResult;
    } catch (error) {
      console.error('Error notifying report action:', error);
      throw error;
    }
  }

  /**
   * Create notification for event attendees when new resources are added
   */
  static async notifyEventAttendeesOnNewResources(eventId: string, resourceNames: string[]) {
    try {
      if (resourceNames.length === 0) return;

      // Get all attendees for the event
      const { data: attendees, error: attendeesError } = await supabase
        .from('event_attendees')
        .select('user_id, status')
        .eq('event_id', eventId)
        .in('status', ['registered', 'attending', 'confirmed']);

      if (attendeesError) {
        console.error(`Error fetching attendees for event ${eventId}:`, attendeesError);
        return;
      }

      if (!attendees || attendees.length === 0) {
        console.warn(`No attendees found for event ${eventId}. Skipping notifications.`);
        return;
      }

      // Get event details
      const { data: event, error: eventError } = await supabase
        .from('events')
        .select('title')
        .eq('id', eventId)
        .single();

      if (eventError || !event) {
        console.error('Error getting event:', eventError);
        return;
      }

      const resourceText = resourceNames.length === 1 
        ? `"${resourceNames[0]}"`
        : `${resourceNames.length} new resources`;

      // Create notifications for all attendees
      const notifications = attendees.map(attendee => ({
        user_id: attendee.user_id,
        title: 'New Resource Added',
        message: `${resourceText} has been added to the event "${event.title}"`,
        type: 'info' as NotificationType,
        event_id: eventId
      }));

      const { data: insertedData, error: insertError } = await supabase
        .from('notifications')
        .insert(notifications)
        .select();

      if (insertError) {
        console.error('Error creating resource notifications:', insertError);
      } else {
        // Resource notifications created successfully
      }
    } catch (error) {
      console.error('Error notifying event attendees about resources:', error);
    }
  }

  /**
   * Create notification for an attendee when their payment status changes (verified/rejected)
   */
  static async notifyAttendeeOnPaymentStatusChange(attendeeId: string, status: 'verified' | 'rejected') {
    try {
      // Get attendee and event details
      const { data: attendee, error: attendeeError } = await supabase
        .from('event_attendees')
        .select(`
          user_id,
          event_id,
          events (
            title
          )
        `)
        .eq('id', attendeeId)
        .single();

      if (attendeeError || !attendee) {
        console.error('Error getting attendee for payment notification:', attendeeError);
        return;
      }

      const eventTitle = (attendee.events as any)?.title || 'the event';
      const title = status === 'verified' ? 'Payment Verified' : 'Payment Rejected';
      const message = status === 'verified'
        ? `Your payment for "${eventTitle}" has been verified. Your ticket is now active.`
        : `Your payment for "${eventTitle}" was rejected. Please check your payment details or contact the host.`;

      await this.createUserNotification(
        attendee.user_id,
        title,
        message,
        status === 'verified' ? 'success' : 'error',
        attendee.event_id
      );
    } catch (error) {
      console.error('Error notifying attendee about payment status:', error);
    }
  }

  /**
   * Create notification for a user when their transaction status changes
   */
  /** Event title helper for the waitlist notifications below. */
  private static async getEventTitle(eventId: string): Promise<string | null> {
    const { data, error } = await supabase
      .from('events')
      .select('title')
      .eq('id', eventId)
      .single();
    if (error || !data) return null;
    return data.title;
  }

  /** Confirm to a user that they've joined an event's waitlist (PRD-6). */
  static async notifyWaitlistJoined(eventId: string, userId: string, position?: number | null) {
    try {
      const title = await this.getEventTitle(eventId);
      if (!title) return;
      const where = position ? ` You're #${position} in line.` : '';
      await this.createUserNotification(
        userId,
        "You're on the waitlist",
        `You joined the waitlist for "${title}".${where} We'll let you know if a spot opens up.`,
        'info',
        eventId,
      );
    } catch (error) {
      console.error('Error notifying waitlist join:', error);
    }
  }

  /** Tell a user a spot opened up and they can claim it (claim mode). */
  static async notifyWaitlistOffer(eventId: string, userId: string) {
    try {
      const title = await this.getEventTitle(eventId);
      if (!title) return;
      await this.createUserNotification(
        userId,
        '🎟️ A spot opened up!',
        `A seat is available for "${title}". Claim it before your window expires.`,
        'success',
        eventId,
      );
    } catch (error) {
      console.error('Error notifying waitlist offer:', error);
    }
  }

  /** Tell a user they've been registered off the waitlist. */
  static async notifyWaitlistPromoted(eventId: string, userId: string) {
    try {
      const title = await this.getEventTitle(eventId);
      if (!title) return;
      await this.createUserNotification(
        userId,
        "You're in!",
        `You've been registered for "${title}" from the waitlist.`,
        'success',
        eventId,
      );
    } catch (error) {
      console.error('Error notifying waitlist promotion:', error);
    }
  }

  /** Tell a user their claim offer expired before they claimed it. */
  static async notifyWaitlistOfferExpired(eventId: string, userId: string) {
    try {
      const title = await this.getEventTitle(eventId);
      if (!title) return;
      await this.createUserNotification(
        userId,
        'Waitlist offer expired',
        `Your spot for "${title}" passed to the next person. You're still on the waitlist for the next opening.`,
        'warning',
        eventId,
      );
    } catch (error) {
      console.error('Error notifying waitlist expiry:', error);
    }
  }

  static async notifyUserOnTransactionStatusChange(transactionId: string, status: 'verified' | 'rejected' | 'cancelled') {
    try {
      // Get transaction details
      const { data: transaction, error: transactionError } = await supabase
        .from('transactions')
        .select(`
          user_id,
          event_id,
          events (
            title
          )
        `)
        .eq('transaction_id', transactionId)
        .single();

      if (transactionError || !transaction) {
        console.error('Error getting transaction for notification:', transactionError);
        return;
      }

      const eventTitle = (transaction.events as any)?.title || 'the event';
      let title = 'Transaction Update';
      let message = '';
      let type: NotificationType = 'info';

      if (status === 'verified') {
        title = 'Transaction Verified';
        message = `Your transaction for "${eventTitle}" has been verified.`;
        type = 'success';
      } else if (status === 'rejected') {
        title = 'Transaction Rejected';
        message = `Your transaction for "${eventTitle}" was rejected. Please contact the host for more information.`;
        type = 'error';
      } else if (status === 'cancelled') {
        title = 'Transaction Cancelled';
        message = `Your transaction for "${eventTitle}" has been cancelled.`;
        type = 'info';
      }

      await this.createUserNotification(
        transaction.user_id,
        title,
        message,
        type,
        transaction.event_id
      );
    } catch (error) {
      console.error('Error notifying user about transaction status:', error);
    }
  }

}
