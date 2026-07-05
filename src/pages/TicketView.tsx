import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/components/ui/use-toast';
import { getEventBySlugOrId } from '@/utils/eventSlug';
import EventTicketView from '@/components/EventTicketView';
import { User as UserType } from '@supabase/supabase-js';
import { Loader } from '@/components/ui/loader';

const TicketView: React.FC = () => {
  const [event, setEvent] = useState<any>(null);
  const [attendee, setAttendee] = useState<any>(null);
  const [user, setUser] = useState<UserType | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const { eventId, attendeeId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    const loadTicketData = async () => {
      try {
        setIsLoading(true);
        setError(null);

        // Get current user
        const { data: { user: currentUser } } = await supabase.auth.getUser();
        setUser(currentUser);

        if (!eventId) {
          setError('Event ID is required');
          return;
        }

        // Load event data (supports slug or id)
        const { data: eventData, error: eventError } = await getEventBySlugOrId(eventId);

        if (eventError || !eventData) {
          console.error('Error loading event:', eventError);
          setError('Event not found');
          return;
        }

        setEvent(eventData);

        // Load attendee data
        if (attendeeId) {
          // If attendeeId is provided, load that specific attendee
          const { data: attendeeData, error: attendeeError } = await supabase
            .from('event_attendees')
            .select(`
              *,
              profiles:user_id (
                full_name,
                email
              )
            `)
            .eq('id', attendeeId)
            .single();

          if (attendeeError) {
            console.error('Error loading attendee:', attendeeError);
            setError('Attendee not found');
            return;
          }

          setAttendee({
            ...attendeeData,
            email: (attendeeData as any)?.profiles?.email || attendeeData.user_id,
            name: (attendeeData as any)?.profiles?.full_name || attendeeData.user_id
          });
        } else if (currentUser) {
          // If no attendeeId but user is logged in, load their attendance
          const { data: attendeeData, error: attendeeError } = await supabase
            .from('event_attendees')
            .select(`
              *,
              profiles:user_id (
                full_name,
                email
              )
            `)
            .eq('event_id', eventData.id)
            .eq('user_id', currentUser.id)
            .single();

          if (attendeeError) {
            console.error('Error loading attendee:', attendeeError);
            setError('You are not registered for this event');
            return;
          }

          setAttendee({
            ...attendeeData,
            email: (attendeeData as any)?.profiles?.email || currentUser.email,
            name: (attendeeData as any)?.profiles?.full_name || currentUser.email
          });
        } else {
          setError('Authentication required to view ticket');
          return;
        }

      } catch (err: any) {
        console.error('Error loading ticket data:', err);
        setError(err.message || 'Failed to load ticket');
      } finally {
        setIsLoading(false);
      }
    };

    loadTicketData();
  }, [eventId, attendeeId]);

  const handleBackToEvent = () => {
    if (eventId) {
      navigate(`/event/${event?.slug || event?.id || eventId}`);
    } else {
      navigate('/explore');
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <Loader size="lg" className="mx-auto mb-4 text-white" />
          <p className="text-white">Loading ticket...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-500 text-6xl mb-4">⚠️</div>
          <h1 className="text-white text-2xl font-bold mb-2">Ticket Not Found</h1>
          <p className="text-gray-400 mb-6">{error}</p>
          <button
            onClick={handleBackToEvent}
            className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700"
          >
            Back to Event
          </button>
        </div>
      </div>
    );
  }

  if (!event || !attendee) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-500 text-6xl mb-4">❌</div>
          <h1 className="text-white text-2xl font-bold mb-2">Invalid Ticket</h1>
          <p className="text-gray-400 mb-6">The ticket information is incomplete</p>
          <button
            onClick={handleBackToEvent}
            className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700"
          >
            Back to Event
          </button>
        </div>
      </div>
    );
  }

  return (
    <EventTicketView
      event={event}
      attendee={attendee}
      onClose={handleBackToEvent}
    />
  );
};

export default TicketView; 