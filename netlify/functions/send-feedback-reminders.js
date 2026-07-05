const { createClient } = require('@supabase/supabase-js');

// Initialize Supabase client
const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

exports.handler = async (event, context) => {
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: 'Method not allowed' })
    };
  }

  try {
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const { data: endedEvents, error: eventsError } = await supabase
      .from('events')
      .select(`
        id,

        end_date,
        feedback_enabled,
        feedback_form_id,
        creator_id
      `)
      .eq('feedback_enabled', true)
      .not('feedback_form_id', 'is', null)
      .gte('end_date', oneDayAgo.toISOString())
      .lte('end_date', now.toISOString());

    if (eventsError) {
      console.error('Error fetching ended events:', eventsError);
      return {
        statusCode: 500,
        body: JSON.stringify({ error: 'Failed to fetch ended events' })
      };
    }

    if (!endedEvents || endedEvents.length === 0) {
      return {
        statusCode: 200,
        body: JSON.stringify({ message: 'No ended events with feedback found' })
      };
    }

    let totalNotificationsSent = 0;
    const results = [];

    for (const event of endedEvents) {
      try {
        const { data: attendees, error: attendeesError } = await supabase
          .from('event_attendees')
          .select(`
            user_id,
            profiles!inner(full_name, email)
          `)
          .eq('event_id', event.id)
          .eq('role', 'attending');

        if (attendeesError) {
          console.error(`Error fetching attendees for event ${event.id}:`, attendeesError);
          continue;
        }

        if (!attendees || attendees.length === 0) {
          results.push({
            eventId: event.id,
            eventTitle: event.title,
            message: 'No attendees found'
          });
          continue;
        }

        // Check which attendees have already submitted feedback
        const { data: existingResponses, error: responsesError } = await supabase
          .from('feedback_responses')
          .select('user_id')
          .eq('form_id', event.feedback_form_id);

        if (responsesError) {
          console.error(`Error fetching feedback responses for event ${event.id}:`, responsesError);
          continue;
        }

        const respondedUserIds = new Set((existingResponses || []).map(r => r.user_id));
        const attendeesNeedingFeedback = attendees.filter(a => !respondedUserIds.has(a.user_id));

        if (attendeesNeedingFeedback.length === 0) {
          results.push({
            eventId: event.id,
            eventTitle: event.title,
            message: 'All attendees have already submitted feedback'
          });
          continue;
        }

        // Send notifications to attendees who haven't submitted feedback
        const notifications = attendeesNeedingFeedback.map(attendee => ({
          user_id: attendee.user_id,
          title: '📝 Event Feedback Reminder',
          message: `How was "${event.title}"? Share your feedback to help improve future events!`,
          type: 'info',
          event_id: event.id,
          is_read: false,
          created_at: new Date().toISOString()
        }));

        const { error: notificationError } = await supabase
          .from('notifications')
          .insert(notifications);

        if (notificationError) {
          console.error(`Error sending notifications for event ${event.id}:`, notificationError);
          results.push({
            eventId: event.id,
            eventTitle: event.title,
            message: 'Failed to send notifications',
            error: notificationError.message
          });
          continue;
        }

        totalNotificationsSent += notifications.length;
        results.push({
          eventId: event.id,
          eventTitle: event.title,
          message: `Sent ${notifications.length} feedback reminders`,
          attendeesNotified: notifications.length
        });

      } catch (error) {
        console.error(`Error processing event ${event.id}:`, error);
        results.push({
          eventId: event.id,
          eventTitle: event.title,
          message: 'Error processing event',
          error: error.message
        });
      }
    }

    return {
      statusCode: 200,
      body: JSON.stringify({
        message: `Processed ${endedEvents.length} events`,
        totalNotificationsSent,
        results
      })
    };

  } catch (error) {
    console.error('Function error:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Internal server error' })
    };
  }
};
