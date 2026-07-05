import { supabase } from '@/integrations/supabase/client';

export interface TicketData {
  id: string;
  event_id: string;
  user_id: string;
  attendee_id: string;
  ticket_id: string;
  qr_value: string;
  is_valid: boolean;
  created_at: string;
  updated_at: string;
}

export interface TicketValidationResult {
  is_valid: boolean;
  event_title?: string;
  attendee_name?: string;
  event_date?: string;
  error_message?: string;
}

/**
 * Generate a unique ticket ID for an event
 */
export const generateTicketId = (eventTitle: string, eventDate: string): string => {
  const eventPrefix = eventTitle.substring(0, 3).toUpperCase();
  const date = new Date(eventDate).getFullYear();
  const randomId = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `${eventPrefix}${date}-${randomId}`;
};

/**
 * Generate a consistent ticket ID based on event and user (for multi-day events)
 */
export const generateConsistentTicketId = (eventTitle: string, eventDate: string, userId: string): string => {
  const eventPrefix = eventTitle.substring(0, 3).toUpperCase();
  const date = new Date(eventDate).getFullYear();

  // Handle undefined or null userId
  if (!userId) {
    // Fallback to random ID if userId is not available
    const randomId = Math.random().toString(36).substring(2, 7).toUpperCase();
    return `${eventPrefix}${date}-${randomId}`;
  }

  // Use userId hash to ensure same user gets same ticket ID for same event
  const userHash = userId.split('-')[0]; // Use first part of UUID
  const randomId = userHash.substring(0, 5).toUpperCase();
  return `${eventPrefix}${date}-${randomId}`;
};

/**
 * Generate QR value for ticket
 */
export const generateQRValue = (userEmail: string, ticketId: string): string => {
  // Simplified QR format: email:ticketId
  return `${userEmail}:${ticketId}`;
};

/**
 * Create a new ticket in the database
 */
export const createTicket = async (
  eventId: string,
  userId: string,
  userEmail: string,
  eventTitle: string,
  eventDate: string
): Promise<TicketData | null> => {
  try {
    // First, ensure the user is registered for the event
    const { data: attendeeData, error: attendeeError } = await supabase
      .from('event_attendees')
      .select('*')
      .eq('event_id', eventId)
      .eq('user_id', userId)
      .single();

    if (attendeeError) {
      console.error('User not registered for event:', attendeeError);
      return null;
    }

    // Check if ticket already exists
    const { data: existingTicket } = await supabase
      .from('tickets')
      .select('*')
      .eq('attendee_id', attendeeData.id)
      .single();

    if (existingTicket) {
      return existingTicket;
    }

    const ticketId = generateTicketId(eventTitle, eventDate);
    const qrValue = generateQRValue(userEmail, ticketId);

    // Create ticket in the database
    const { data: ticketData, error: ticketError } = await supabase
      .from('tickets')
      .insert({
        event_id: eventId,
        user_id: userId,
        attendee_id: attendeeData.id,
        ticket_id: ticketId,
        qr_value: qrValue,
        is_valid: true
      })
      .select()
      .single();

    if (ticketError) {
      console.error('Error creating ticket:', ticketError);
      return null;
    }

    // Update attendee record with ticket ID
    await supabase
      .from('event_attendees')
      .update({ ticket_id: ticketId })
      .eq('id', attendeeData.id);

    return ticketData;
  } catch (error) {
    console.error('Error creating ticket:', error);
    return null;
  }
};

/**
 * Get ticket by ID
 */
export const getTicketById = async (ticketId: string): Promise<TicketData | null> => {
  try {
    const { data: ticketData, error } = await supabase
      .from('tickets')
      .select('*')
      .eq('ticket_id', ticketId)
      .single();

    if (error) {
      console.error('Error fetching ticket:', error);
      return null;
    }

    return ticketData;
  } catch (error) {
    console.error('Error fetching ticket:', error);
    return null;
  }
};

/**
 * Get ticket by event and user
 */
export const getTicketByEventAndUser = async (eventId: string, userId: string): Promise<TicketData | null> => {
  try {
    // First, get the attendee record for this user and event
    // SELECT ticket_id as well!
    const { data: attendeeData, error: attendeeError } = await supabase
      .from('event_attendees')
      .select('id, ticket_id, created_at') // Removed email as it might not be a column
      .eq('event_id', eventId)
      .eq('user_id', userId)
      .single();

    if (attendeeError) {
      console.error('Error fetching attendee:', attendeeError);
      return null;
    }

    if (!attendeeData) {
      return null;
    }

    // If we have a ticket_id in the attendee record, use it!
    // This is the source of truth used by the Host view.
    if (attendeeData.ticket_id) {
      // We need to fetch email if it wasn't in the selection (it might not be in event_attendees depending on schema)
      // Actually event_attendees usually has email. If not, we'll use a placeholder or fetch user.
      // Let's assume we can get email or use user's email.

      let userEmail = (attendeeData as any).email;
      if (!userEmail) {
        const { data: userData } = await supabase.auth.getUser();
        userEmail = userData.user?.email || '';
      }

      return {
        id: 'virtual-' + attendeeData.id, // Placeholder ID since it's not from tickets table
        event_id: eventId,
        user_id: userId,
        attendee_id: attendeeData.id,
        ticket_id: attendeeData.ticket_id,
        qr_value: generateQRValue(userEmail, attendeeData.ticket_id),
        is_valid: true,
        created_at: attendeeData.created_at,
        updated_at: attendeeData.created_at
      };
    }

    // Fallback to tickets table (for backward compatibility if ticket_id is not in event_attendees)
    const { data: ticketData, error } = await supabase
      .from('tickets')
      .select('*')
      .eq('attendee_id', attendeeData.id)
      .single();

    if (error) {
      // If no ticket found, that's okay
      if (error.code === 'PGRST116') {
        return null;
      }
      console.error('Error fetching ticket:', error);
      return null;
    }

    return ticketData;
  } catch (error) {
    console.error('Error fetching ticket:', error);
    return null;
  }
};

/**
 * Validate ticket by ID using database function
 */
export const validateTicketById = async (ticketId: string): Promise<TicketValidationResult> => {
  try {
    const { data, error } = await supabase
      .rpc('validate_ticket', { ticket_id_param: ticketId });

    if (error) {
      console.error('Error validating ticket:', error);
      return { is_valid: false, error_message: 'Error validating ticket' };
    }

    if (data && data.length > 0) {
      const result = data[0];
      return {
        is_valid: result.is_valid,
        event_title: result.event_title,
        attendee_name: result.attendee_name,
        event_date: result.event_date,
        error_message: result.error_message
      };
    }

    return { is_valid: false, error_message: 'Ticket not found' };
  } catch (error) {
    console.error('Error validating ticket:', error);
    return { is_valid: false, error_message: 'Error validating ticket' };
  }
};

/**
 * Validate ticket QR code (legacy function - kept for backward compatibility)
 */
export const validateTicketQR = async (qrValue: string): Promise<{ valid: boolean; ticket?: TicketData; error?: string }> => {
  try {
    // Parse QR value to get email and ticket ID
    const parts = qrValue.split(':');
    if (parts.length < 2) {
      return { valid: false, error: 'Invalid QR code format' };
    }

    const [userEmail, ticketId] = parts;

    // Get ticket by ID
    const ticketData = await getTicketById(ticketId);
    if (!ticketData) {
      return { valid: false, error: 'Ticket not found' };
    }

    // Check if user is authenticated
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) {
      return { valid: false, error: 'User not authenticated' };
    }

    // Check if ticket belongs to authenticated user
    if (ticketData.user_id !== userData.user.id) {
      return { valid: false, error: 'Ticket does not belong to authenticated user' };
    }

    // Get event data to check if event is in the future
    const { data: eventData } = await supabase
      .from('events')
      .select('start_date')
      .eq('id', ticketData.event_id)
      .single();

    if (!eventData) {
      return { valid: false, error: 'Event not found' };
    }

    // Check if event is in the future
    const eventDateObj = new Date(eventData.start_date);
    if (eventDateObj < new Date()) {
      return { valid: false, error: 'Event has already passed' };
    }

    return { valid: true, ticket: ticketData };
  } catch (error) {
    console.error('Error validating ticket:', error);
    return { valid: false, error: 'Error validating ticket' };
  }
};

/**
 * Create tickets for all existing attendees of an event
 */
export const createTicketsForEvent = async (eventId: string): Promise<boolean> => {
  try {
    // Get all attendees for the event
    const { data: attendees, error: attendeesError } = await supabase
      .from('event_attendees')
      .select(`
        *,
        events!inner(title, start_date)
      `)
      .eq('event_id', eventId);

    if (attendeesError) {
      console.error('Error fetching attendees:', attendeesError);
      return false;
    }

    // Create tickets for each attendee
    for (const attendee of attendees) {
      // Get user email separately
      const { data: userData } = await supabase.auth.getUser();
      const userEmail = userData?.user?.email || '';

      await createTicket(
        eventId,
        attendee.user_id,
        userEmail,
        attendee.events.title,
        attendee.events.start_date
      );
    }

    return true;
  } catch (error) {
    console.error('Error creating tickets for event:', error);
    return false;
  }
}; 