import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { getStoragePublicUrl } from "@/utils/supabaseUrl";
import { useToast } from "@/components/ui/use-toast";
import { Search, Bell, ChevronDown, MapPin, Calendar, User, Monitor, Heart, Palette, Briefcase, GraduationCap, Music, Baby, Utensils, Gamepad2, Sparkles, Users, Trophy, Cpu, Plane, Star, Zap, Flame, Award, Gem, Crown, TrendingUp } from "lucide-react";
import { TextShimmer } from '@/components/motion-primitives/text-shimmer';
import EventTicketView from '@/components/EventTicketView';
import { User as UserType } from "@supabase/supabase-js";
import { getUserInterests } from "@/utils/userInterests";
import { useHaptics } from '@/hooks/useHaptics';
import { AnnouncementBar } from "@/components/AnnouncementBar";
import { useAnnouncementBar } from "@/hooks/useAnnouncementBar";
import { Loader } from "@/components/ui/loader";

const Explore = () => {
  const [user, setUser] = useState<UserType | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [events, setEvents] = useState<any[]>([]);
  const [myEvents, setMyEvents] = useState<any[]>([]);
  const [recommendedEvents, setRecommendedEvents] = useState<any[]>([]);
  const [featuredEvents, setFeaturedEvents] = useState<any[]>([]);
  const [isLoadingFeatured, setIsLoadingFeatured] = useState(true);
  const [userInterests, setUserInterests] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMyEvents, setIsLoadingMyEvents] = useState(true);
  const [isLoadingRecommended, setIsLoadingRecommended] = useState(true);
  const [showAllEvents, setShowAllEvents] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filteredEvents, setFilteredEvents] = useState<any[]>([]);
  const [mobileLayout, setMobileLayout] = useState<'list' | 'grid'>('list');
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [selectedEventForTicket, setSelectedEventForTicket] = useState<any | null>(null);
  const [featuredSectionTitle, setFeaturedSectionTitle] = useState('Featured Events');
  const [featuredSectionSubtitle, setFeaturedSectionSubtitle] = useState('Hand-picked events for you');
  const [featuredSectionIcon, setFeaturedSectionIcon] = useState('Star');
  const navigate = useNavigate();
  const { toast } = useToast();
  const { config } = useAnnouncementBar();

  const featuredIconMap: Record<string, React.ComponentType<{ className?: string }>> = {
    Star,
    Sparkles,
    Zap,
    Heart,
    Trophy,
    Flame,
    Award,
    Gem,
    Crown,
    TrendingUp,
  };
  const FeaturedIcon = featuredIconMap[featuredSectionIcon] || Star;

  // Load saved mobile layout preference
  useEffect(() => {
    const savedLayout = localStorage.getItem('nexus-mobile-layout');
    if (savedLayout === 'list' || savedLayout === 'grid') {
      setMobileLayout(savedLayout);
    }
  }, []);

  const haptics = useHaptics();
  const triggerHapticFeedback = haptics.tap;

  // Handle layout change with haptic feedback and persistence
  const handleLayoutChange = (newLayout: 'list' | 'grid') => {
    triggerHapticFeedback();
    setMobileLayout(newLayout);
    localStorage.setItem('nexus-mobile-layout', newLayout);
  };

  // Animated placeholder text
  const placeholderTexts = [
    "Search by title...",
    "Search by location...",
    "Search by category..."
  ];

  // Animate placeholder text with typing effect
  useEffect(() => {
    const interval = setInterval(() => {
      setPlaceholderIndex((prev) => (prev + 1) % placeholderTexts.length);
    }, 3000);

    return () => clearInterval(interval);
  }, [placeholderTexts.length]);

  // Get current placeholder text
  const getCurrentPlaceholder = () => {
    return placeholderTexts[placeholderIndex];
  };

  // Resolve attendee display name for ticket overlay
  const getAttendeeName = (): string => {
    const anyUser: any = user as any;
    const meta = anyUser?.user_metadata || {};
    const composed = meta.given_name && meta.family_name ? `${meta.given_name} ${meta.family_name}` : '';
    return meta.full_name || meta.name || composed || (user?.email ?? 'Guest');
  };

  // Helper: resolve online meeting link from various possible fields
  const getOnlineLink = (ev: any): string | null => {
    // Possible fields where a host may store an online meeting URL
    let raw = (
      ev?.online_link ||
      ev?.online_event_link ||
      ev?.meeting_link ||
      ev?.link ||
      (ev?.is_hybrid ? ev?.online_link : null) ||
      ev?.location ||
      ''
    )
      .toString()
      .trim();
    // If location is a place, keep only values that look like URLs
    if (raw && !/^(https?:\/\/|www\.)/i.test(raw) && !/\./.test(raw)) {
      raw = '';
    }
    if (!raw) return null;
    return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  };

  // Check if event is happening now or starting soon
  const isEventHappeningNow = (event: any) => {
    const now = new Date();
    const eventStart = new Date(event.start_date);
    const eventEnd = new Date(event.end_date);

    // Event is happening if it started within the last 2 hours and hasn't ended yet
    const twoHoursAgo = new Date(now.getTime() - (2 * 60 * 60 * 1000));
    const isStartedRecently = eventStart <= now && eventStart >= twoHoursAgo;
    const isCurrentlyRunning = now >= eventStart && now <= eventEnd;

    return isStartedRecently || isCurrentlyRunning;
  };

  // Check if event is starting soon (within next 2 hours)
  const isEventStartingSoon = (event: any) => {
    const now = new Date();
    const eventStart = new Date(event.start_date);
    const twoHoursFromNow = new Date(now.getTime() + (2 * 60 * 60 * 1000));

    return eventStart > now && eventStart <= twoHoursFromNow;
  };

  // Get happening now events for the current user only
  // Includes private events; if payment verification is required, show only when user's payment is verified
  const getHappeningNowEvents = () => {
    const source = myEvents && myEvents.length > 0 ? myEvents : [];
    return source
      .filter((event: any) => {
        // must be not ended, and happening/starting soon
        if (!(!isEventEnded(event) && (isEventHappeningNow(event) || isEventStartingSoon(event)))) {
          return false;
        }

        // Only show events where user is attending (not just creator/host)
        if (event.role !== 'attending') {
          return false;
        }

        // Show free events always; for paid events require verified payment
        const isPaid = (event.is_free === false) || ((event.ticket_price || 0) > 0);
        if (isPaid) {
          return event.myPaymentStatus === 'verified';
        }
        return true; // free / ₹0
      })
      .slice(0, 6);
  };

  // Calculate capacity info for an event
  const getCapacityInfo = (event: any, attendeeCount: number) => {
    if (!event.capacity || event.capacity <= 0) {
      return {
        hasCapacity: false,
        remainingSeats: 0,
        totalCapacity: 0,
        percentageFilled: 0,
        isHurryUp: false,
        isFull: false
      };
    }

    const totalCapacity = event.capacity;
    const remainingSeats = Math.max(0, totalCapacity - attendeeCount);
    const percentageFilled = (attendeeCount / totalCapacity) * 100;
    const isHurryUp = remainingSeats <= Math.ceil(totalCapacity * 0.2); // 20% or fewer seats left
    const isFull = remainingSeats === 0;

    return {
      hasCapacity: true,
      remainingSeats,
      totalCapacity,
      percentageFilled,
      isHurryUp,
      isFull
    };
  };

  // Load user interests
  const loadUserInterests = async (userId: string) => {
    try {
      const interests = await getUserInterests(userId);
      const interestValues = interests
        .filter(interest => interest.interest_type === 'preference')
        .map(interest => interest.interest_value);
      setUserInterests(interestValues);
      return interestValues;
    } catch (error) {
      return [];
    }
  };

  // Fetch recommended events based on user interests
  const fetchRecommendedEvents = async (interests: string[]) => {

    if (interests.length === 0) {
      setRecommendedEvents([]);
      setIsLoadingRecommended(false);
      return;
    }

    try {
      setIsLoadingRecommended(true);

      // Get events that match user interests
      const { data: recommendedData, error } = await supabase
        .from('events')
        .select('*')
        .eq('is_public', true)
        .in('category', interests)
        .order('created_at', { ascending: false })
        .limit(6);

      if (error) {
        setRecommendedEvents([]);
        return;
      }

      // Get attendee counts for recommended events
      const recommendedWithAttendees = await Promise.all(
        (recommendedData || []).map(async (event) => {
          const { count: attendeeCount, error: countError } = await supabase
            .from('event_attendees')
            .select('*', { count: 'exact', head: true })
            .eq('event_id', event.id);

          return {
            ...event,
            attendeeCount: countError ? 0 : (attendeeCount || 0)
          };
        })
      );

      // Exclude events that have already ended
      const upcomingRecommended = recommendedWithAttendees.filter(event => !isEventEnded(event));
      setRecommendedEvents(upcomingRecommended);
    } catch (error) {
      setRecommendedEvents([]);
    } finally {
      setIsLoadingRecommended(false);
    }
  };

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        // Only trigger re-render if user actually changed to avoid unnecessary re-fetches
        const newUser = session?.user ?? null;
        setUser(prev => (prev?.id === newUser?.id ? prev : newUser));
        setSessionChecked(true);
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      const newUser = session?.user ?? null;
      setUser(prev => (prev?.id === newUser?.id ? prev : newUser));
      setSessionChecked(true);
    });

    // Clean up subscription when component unmounts
    return () => subscription.unsubscribe();
  }, [navigate]);

  // Load user interests and recommended events when user is available
  useEffect(() => {
    if (user) {
      loadUserInterests(user.id).then((interests) => {
        fetchRecommendedEvents(interests);
      });
    }
  }, [user]);

  // Filter events based on search query
  useEffect(() => {

    if (!searchQuery.trim()) {
      // When no search query, only show public, non-ended events (limited to 6 for Popular Events)
      const publicEvents = events
        .filter(event => event.is_public === true)
        .filter(event => !isEventEnded(event));
      const limitedPublicEvents = publicEvents.slice(0, 6); // Limit to 6 for Popular Events
      setFilteredEvents(limitedPublicEvents);
      return;
    }

    const query = searchQuery.toLowerCase().trim();

    // Search through ALL events (including private ones)
    const allMatchingEvents = events.filter(event => {
      // Check if any of the searchable fields contain the query
      const searchableFields = [
        event.title,
        event.location,
        event.category,
        event.description
      ].filter(field => field && typeof field === 'string'); // Filter out null/undefined values

      const hasMatch = searchableFields.some(field =>
        field.toLowerCase().includes(query)
      );

      if (hasMatch) {
      }

      return hasMatch;
    });

    // But only show public, non-ended events in the results
    const publicMatchingEvents = allMatchingEvents
      .filter(event => event.is_public === true)
      .filter(event => !isEventEnded(event));

    setFilteredEvents(publicMatchingEvents);
  }, [searchQuery, events]);


  useEffect(() => {
    const fetchEvents = async () => {
      try {
        // Stale-while-revalidate: only show skeleton if we have no data yet
        if (events.length === 0) setIsLoading(true);

        const { data: allEventsData, error } = await supabase
          .from('events')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(50);


        if (error) {
          toast({
            title: "Error",
            description: `Failed to load events: ${error.message}`,
            variant: "destructive",
          });
          return;
        }


        const eventsWithAttendees = await Promise.all(
          (allEventsData || []).map(async (event) => {
            const { count: attendeeCount, error: countError } = await supabase
              .from('event_attendees')
              .select('*', { count: 'exact', head: true })
              .eq('event_id', event.id);

            if (countError) {
              return { ...event, attendeeCount: 0 };
            }

            return { ...event, attendeeCount: attendeeCount || 0 };
          })
        );

        // Store all events for searching, but filter for display
        setEvents(eventsWithAttendees);
      } catch (error) {
        toast({
          title: "Error",
          description: `Failed to load events: ${error.message || 'Unknown error'}`,
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchEvents();
  }, [toast]);

  // Fetch featured events (ongoing or upcoming; can include private events)
  useEffect(() => {
    const fetchFeatured = async () => {
      try {
        if (featuredEvents.length === 0) setIsLoadingFeatured(true);
        const now = new Date().toISOString();
        const { data: featuredData, error } = await supabase
          .from('events')
          .select('*')
          .eq('is_featured', true)
          .order('start_date', { ascending: true })
          .limit(12);

        if (error) {
          setFeaturedEvents([]);
          return;
        }

        const withAttendees = await Promise.all(
          (featuredData || []).map(async (event) => {
            const { count: attendeeCount, error: countError } = await supabase
              .from('event_attendees')
              .select('*', { count: 'exact', head: true })
              .eq('event_id', event.id);
            return { ...event, attendeeCount: countError ? 0 : (attendeeCount || 0) };
          })
        );
        setFeaturedEvents(withAttendees);
      } catch {
        setFeaturedEvents([]);
      } finally {
        setIsLoadingFeatured(false);
      }
    };
    fetchFeatured();
  }, []);

  // Fetch featured section label/icon from site_settings
  useEffect(() => {
    const load = async () => {
      const { data, error } = await supabase
        .from('site_settings')
        .select('key, value')
        .in('key', ['featured_section_title', 'featured_section_subtitle', 'featured_section_icon']);
      if (error) return;
      (data || []).forEach((row: { key: string; value: string }) => {
        if (row.key === 'featured_section_title' && row.value) setFeaturedSectionTitle(row.value);
        if (row.key === 'featured_section_subtitle') setFeaturedSectionSubtitle(row.value || 'Hand-picked events for you');
        if (row.key === 'featured_section_icon' && row.value) setFeaturedSectionIcon(row.value);
      });
    };
    load();
  }, []);

  // Fetch user's RSVP'd events
  useEffect(() => {
    const fetchMyEvents = async () => {
      if (!user) {
        setMyEvents([]);
        setIsLoadingMyEvents(false);
        return;
      }

      try {
        setIsLoadingMyEvents(true);

        // Get events where user is RSVP'd
        const { data: rsvpData, error: rsvpError } = await supabase
          .from('event_attendees')
          .select('event_id')
          .eq('user_id', user.id);

        if (rsvpError) {
        }

        // Get events where user is a host
        const { data: hostData, error: hostError } = await (supabase as any)
          .from('event_hosts')
          .select('event_id')
          .eq('user_id', user.id);

        if (hostError) {
        }

        // Get events where user is the creator
        const { data: creatorData, error: creatorError } = await supabase
          .from('events')
          .select('id')
          .eq('creator_id', user.id);

        if (creatorError) {
        }

        // Combine all event IDs
        const rsvpEventIds = rsvpData ? rsvpData.map(rsvp => rsvp.event_id) : [];
        const hostEventIds = hostData ? hostData.map((host: any) => host.event_id) : [];
        const creatorEventIds = creatorData ? creatorData.map((event: any) => event.id) : [];

        // Remove duplicates
        const allEventIds = [...new Set([...rsvpEventIds, ...hostEventIds, ...creatorEventIds])];

        if (allEventIds.length === 0) {
          setMyEvents([]);
          return;
        }

        // Fetch event details with role information
        const { data: eventsData, error: eventsError } = await supabase
          .from('events')
          .select('*')
          .in('id', allEventIds)
          .order('start_date', { ascending: true });

        if (eventsError) {
          setMyEvents([]);
        } else {
          // Add role information to events
          const eventsWithRoles = (eventsData || []).map(event => {
            // Normalize all IDs to strings for comparison
            const eventIdStr = String(event.id).trim();
            const creatorIdStr = String(event.creator_id).trim();
            const userIdStr = String(user.id).trim();
            const hostEventIdsStr = hostEventIds.map(id => String(id).trim());
            const rsvpEventIdsStr = rsvpEventIds.map(id => String(id).trim());

            const isCreator = creatorIdStr === userIdStr;
            const isHost = hostEventIdsStr.includes(eventIdStr);
            const isAttending = rsvpEventIdsStr.includes(eventIdStr);

            let role = 'attending';
            if (isCreator) {
              role = 'creator';
            } else if (isHost) {
              role = 'host';
            } else if (isAttending) {
              role = 'attending';
            }

            return { ...event, role };
          });

          // Get attendee counts for each event
          const eventsWithAttendees = await Promise.all(
            eventsWithRoles.map(async (event) => {
              const { count: attendeeCount, error: countError } = await supabase
                .from('event_attendees')
                .select('*', { count: 'exact', head: true })
                .eq('event_id', event.id);

              if (countError) {
                return { ...event, attendeeCount: 0 };
              }

              // Fetch current user's payment status for this event if available
              let myPaymentStatus: string | null = null;
              try {
                const { data: myAttendee, error: myAttendeeError } = await supabase
                  .from('event_attendees')
                  .select('payment_status')
                  .eq('event_id', event.id)
                  .eq('user_id', user!.id)
                  .maybeSingle();
                if (!myAttendeeError && myAttendee) {
                  myPaymentStatus = myAttendee.payment_status || null;
                }
              } catch (_) { }

              return { ...event, attendeeCount: attendeeCount || 0, myPaymentStatus };
            })
          );

          // Keep events that haven't ended yet (allow currently running)
          const now = new Date();
          const activeOrUpcoming = eventsWithAttendees.filter(event => {
            const start = new Date(event.start_date);
            const end = event.end_date ? new Date(event.end_date) : start;
            return end > now; // still running or upcoming
          });

          setMyEvents(activeOrUpcoming);
        }
      } catch (error) {
        setMyEvents([]);
      } finally {
        setIsLoadingMyEvents(false);
      }
    };

    fetchMyEvents();
  }, [user]);

  // Helper function to format date
  const formatEventDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = date.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return `Today, ${date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}`;
    } else if (diffDays === 1) {
      return `Tomorrow, ${date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}`;
    } else {
      return date.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });
    }
  };

  // Helper function to format price
  const formatEventPrice = (ticketPrice: number, isFree: boolean) => {
    if (isFree || ticketPrice === 0) {
      return "Free";
    }
    return `₹${ticketPrice.toFixed(0)}`;
  };

  // Helper function to truncate location
  const truncateLocation = (location: string) => {
    if (location.length > 30) {
      return location.substring(0, 30) + "...";
    }
    return location;
  };

  // Helper function to check if event date has passed
  const isEventPast = (dateString: string) => {
    const eventDate = new Date(dateString);
    const now = new Date();
    return eventDate <= now;
  };

  // Helper function to determine if an event has ended
  const isEventEnded = (event: any) => {
    const now = new Date();
    if (event?.end_date) {
      return new Date(event.end_date) <= now;
    }
    if (event?.start_date) {
      // Fallback: treat events without end_date as ended if start_date is in the past
      return new Date(event.start_date) <= now;
    }
    return false;
  };

  // Helper to check if event is live
  const isEventLive = (event) => {
    if (!event.start_date || !event.end_date) return false;
    const now = new Date();
    const start = new Date(event.start_date);
    const end = new Date(event.end_date);
    return now >= start && now <= end;
  };

  const categories = [
    {
      id: 1,
      name: "AI",
      events: "0 Events",
      icon: "/assets/images/categories/ai-icon.png"
    },
    {
      id: 2,
      name: "Arts & Culture",
      events: "0 Events",
      icon: "/arts-icon.png"
    },
    {
      id: 3,
      name: "Climate",
      events: "0 Events",
      icon: "/climate-icon.png"
    },
    {
      id: 4,
      name: "Fitness",
      events: "0 Events",
      icon: "/fitness-icon.png"
    },
    {
      id: 5,
      name: "Wellness",
      events: "0 Events",
      icon: "/wellness-icon.png"
    },
    {
      id: 6,
      name: "Crypto",
      events: "0 Events",
      icon: "/btc-icon.png"
    }
  ];

  if (!sessionChecked || isLoading) {
    return (
      <div className="min-h-screen w-full bg-white dark:bg-black flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-center">
          <Loader size="lg" className="text-gray-900 dark:text-gray-100" />
          <p className="text-gray-600 dark:text-gray-400">Loading events...</p>
        </div>
      </div>
    );
  }


  return (
    <div className="min-h-screen w-full bg-white dark:bg-black">
      {/* Morning Haze */}
      <div
        className="fixed inset-0 z-0 dark:hidden"
        style={{
          backgroundImage: `
            radial-gradient(circle at 50% 100%, rgba(253, 224, 71, 0.4) 0%, transparent 60%),
            radial-gradient(circle at 50% 100%, rgba(251, 191, 36, 0.4) 0%, transparent 70%),
            radial-gradient(circle at 50% 100%, rgba(244, 114, 182, 0.5) 0%, transparent 80%)
          `,
        }}
      />
      {/* Midnight Mist */}
      <div
        className="fixed inset-0 z-0 hidden dark:block"
        style={{
          backgroundImage: `
            radial-gradient(circle at 50% 100%, rgba(70, 85, 110, 0.5) 0%, transparent 60%),
            radial-gradient(circle at 50% 100%, rgba(99, 102, 241, 0.4) 0%, transparent 70%),
            radial-gradient(circle at 50% 100%, rgba(181, 184, 208, 0.3) 0%, transparent 80%)
          `,
        }}
      />

      <AnnouncementBar config={config} page="explore" />
      {/* Header is now rendered globally in App.tsx */}

      {/* Main Content */}
      <div className="pt-safe-mobile pb-8 relative z-10">
        <div className="max-w-7xl mx-auto px-8 lg:px-12">
          {/* Page Title */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-2">Discover Events</h1>
            <p className="text-gray-600 dark:text-gray-400">Explore popular events near you, browse by category, or check out some of the great community calendars.</p>
          </div>

          {/* Search Bar */}
          <div className="mb-8">
            <div className="flex items-center gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
                <Input
                  type="text"
                  placeholder={getCurrentPlaceholder()}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 pr-4 py-2 sm:py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 transition-all duration-300 ease-in-out text-sm sm:text-base"
                  style={{
                    fontSize: window.innerWidth < 640 ? '14px' : '16px'
                  }}
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>

              {/* Mobile Layout Toggle */}
              <div className="md:hidden">
                <div className="bg-gray-100 dark:bg-gray-800 rounded-lg p-0.5">
                  <button
                    onClick={() => handleLayoutChange('list')}
                    className={`px-3 py-2 rounded-md text-sm font-medium transition-all duration-300 ease-out ${mobileLayout === 'list'
                        ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm transform scale-105'
                        : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-200 dark:hover:bg-gray-700'
                      }`}
                  >
                    <svg className="w-4 h-4 transition-transform duration-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                    </svg>
                  </button>
                  <button
                    onClick={() => handleLayoutChange('grid')}
                    className={`px-3 py-2 rounded-md text-sm font-medium transition-all duration-300 ease-out ${mobileLayout === 'grid'
                        ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm transform scale-105'
                        : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-200 dark:hover:bg-gray-700'
                      }`}
                  >
                    <svg className="w-4 h-4 transition-transform duration-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
            {searchQuery && (
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                Found {filteredEvents.length} event{filteredEvents.length !== 1 ? 's' : ''} for "{searchQuery}"
              </p>
            )}
          </div>

          {/* Featured Events Section */}
          {!searchQuery && (isLoadingFeatured || featuredEvents.length > 0) && (
            <div className="mb-12">
              <div className="mb-6">
                <div className="flex items-center gap-2 mb-2">
                  <FeaturedIcon className="w-7 h-7 text-amber-500 dark:text-amber-400" />
                  <TextShimmer
                    className="text-2xl font-bold [--base-color:#0f0f11] [--base-gradient-color:rgba(190,190,190,0.85)] dark:[--base-color:#ffffff] dark:[--base-gradient-color:rgba(128,128,128,0.8)]"
                    duration={1.8}
                    spread={3}
                  >
                    {featuredSectionTitle}
                  </TextShimmer>
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400">{featuredSectionSubtitle}</p>
              </div>
              {isLoadingFeatured ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-2xl shadow-xl border border-gray-200/50 dark:border-gray-800/50 overflow-hidden">
                      <Skeleton className="aspect-video w-full" />
                      <div className="p-4">
                        <Skeleton className="h-5 w-3/4 mb-2" />
                        <Skeleton className="h-4 w-1/2 mb-2" />
                        <Skeleton className="h-4 w-2/3" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {featuredEvents.map((event) => {
                    const capacityInfo = getCapacityInfo(event, event.attendeeCount || 0);
                    return (
                      <div
                        key={event.id}
                        className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-2xl shadow-xl border border-gray-200/50 dark:border-gray-800/50 overflow-hidden hover:shadow-2xl hover:translate-y-[-4px] transition-all duration-500 ease-out cursor-pointer relative group"
                        onClick={() => navigate(`/event/${event.id}`)}
                      >
                        {/* Mobile Layout */}
                        <div className="md:hidden">
                          {mobileLayout === 'list' ? (
                            <div className="flex p-3">
                              <div className="w-20 h-20 rounded-lg overflow-hidden flex-shrink-0 mr-3 transition-all duration-300 ease-in-out">
                                {event.image_url ? (
                                  <img
                                    src={event.image_url.startsWith('http')
                                      ? event.image_url
                                      : getStoragePublicUrl('event-images', event.image_url)}
                                    alt={event.title}
                                    className="w-full h-full object-cover transition-all duration-300 ease-in-out"
                                    onError={(e) => {
                                      e.currentTarget.style.display = 'none';
                                      e.currentTarget.nextElementSibling?.classList.remove('hidden');
                                    }}
                                  />
                                ) : null}
                                <div className={`w-full h-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center ${event.image_url ? 'hidden' : ''}`}>
                                  <Calendar className="w-6 h-6 text-white" />
                                </div>
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between mb-1">
                                  <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-sm line-clamp-2 flex-1 mr-2 transition-all duration-300">{event.title}</h3>

                                </div>
                                <div className="text-xs text-gray-500 dark:text-gray-400 mb-1 transition-all duration-300">{formatEventDate(event.start_date)}</div>
                                <div className="flex items-center text-xs text-gray-500 dark:text-gray-400 transition-all duration-300">
                                  {event.is_virtual ? <Monitor className="h-3 w-3 mr-1 flex-shrink-0 text-blue-600 dark:text-blue-400" /> : <MapPin className="h-3 w-3 mr-1 flex-shrink-0" />}
                                  <span className="truncate">{event.is_virtual ? "Online" : truncateLocation(event.location ?? '')}</span>
                                </div>
                                <div className="text-xs font-medium text-gray-900 dark:text-gray-100 mt-1 transition-all duration-300">
                                  {formatEventPrice(event.ticket_price ?? 0, event.is_free ?? true) === "Free" ? (
                                    <span className="text-green-600 dark:text-green-400">Free</span>
                                  ) : (
                                    formatEventPrice(event.ticket_price ?? 0, event.is_free ?? true)
                                  )}
                                </div>
                              </div>
                            </div>
                          ) : (
                              <div className="p-3 transition-all duration-300 ease-in-out">
                                <div className="aspect-video relative mb-3 rounded-lg overflow-hidden transition-all duration-300 ease-out">

                                {event.image_url ? (
                                  <img
                                    src={event.image_url.startsWith('http')
                                      ? event.image_url
                                      : getStoragePublicUrl('event-images', event.image_url)}
                                    alt={event.title}
                                    className="w-full h-full object-cover transition-all duration-300 ease-in-out"
                                    onError={(e) => {
                                      e.currentTarget.style.display = 'none';
                                      e.currentTarget.nextElementSibling?.classList.remove('hidden');
                                    }}
                                  />
                                ) : null}
                                <div className={`absolute inset-0 bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center ${event.image_url ? 'hidden' : ''}`}>
                                  <Calendar className="w-8 h-8 text-white" />
                                </div>
                              </div>
                              <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-sm line-clamp-2 mb-1">{event.title}</h3>
                              <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">{formatEventDate(event.start_date)}</div>
                              <div className="flex items-center justify-between">
                                <div className="flex items-center text-xs text-gray-500 dark:text-gray-400">
                                  {event.is_virtual ? <Monitor className="h-3 w-3 mr-1 flex-shrink-0 text-blue-600 dark:text-blue-400" /> : <MapPin className="h-3 w-3 mr-1 flex-shrink-0" />}
                                  <span className="truncate">{event.is_virtual ? "Online" : truncateLocation(event.location ?? '')}</span>
                                </div>
                                <div className="text-xs font-medium text-gray-900 dark:text-gray-100 flex-shrink-0">
                                  {formatEventPrice(event.ticket_price ?? 0, event.is_free ?? true) === "Free" ? (
                                    <span className="text-green-600 dark:text-green-400">Free</span>
                                  ) : (
                                    formatEventPrice(event.ticket_price ?? 0, event.is_free ?? true)
                                  )}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                        {/* Desktop Layout */}
                        <div className="hidden md:block">

                          <div className="p-3 md:p-4">
                            <div className="aspect-video relative overflow-hidden rounded-xl">
                              {event.image_url ? (
                                <img
                                  src={event.image_url.startsWith('http') ? event.image_url : supabase.storage.from('event-images').getPublicUrl(event.image_url).data.publicUrl}
                                  alt={event.title}
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                    e.currentTarget.nextElementSibling?.classList.remove('hidden');
                                  }}
                                />
                              ) : null}
                              <div className={`w-full h-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center ${event.image_url ? 'hidden' : ''}`}>
                                <Calendar className="w-8 h-8 text-white" />
                              </div>
                            </div>
                          </div>
                          <div className="p-4">
                            <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                              {formatEventDate(event.start_date)}
                            </div>
                            <h3 className="font-bold text-gray-900 dark:text-gray-100 text-lg line-clamp-2 mb-2">
                              {event.title}
                            </h3>
                            <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 mb-2">
                              <MapPin className="w-4 h-4 flex-shrink-0" />
                              <span className="line-clamp-1">{event.location}</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium">
                                {formatEventPrice(event.ticket_price ?? 0, event.is_free ?? true) === "Free" ? (
                                  <span className="text-green-600 dark:text-green-400">Free</span>
                                ) : (
                                  formatEventPrice(event.ticket_price ?? 0, event.is_free ?? true)
                                )}
                              </span>
                              {event.capacity > 0 && (
                                <span className="text-xs text-gray-500 dark:text-gray-400">
                                  {capacityInfo.remainingSeats} left
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Happening Now Section */}
          {!searchQuery && getHappeningNowEvents().length > 0 && (
            <div className="mb-12">
              <div className="mb-6">
                <div className="mb-2">
                  <TextShimmer
                    className="text-2xl font-bold [--base-color:#0f0f11] [--base-gradient-color:rgba(190,190,190,0.85)] dark:[--base-color:#ffffff] dark:[--base-gradient-color:rgba(128,128,128,0.8)]"
                    duration={1.8}
                    spread={3}
                  >
                    Happening Now
                  </TextShimmer>
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Events happening now or starting soon</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {getHappeningNowEvents().map((event) => {
                  const isHappening = isEventHappeningNow(event);
                  const isStartingSoon = isEventStartingSoon(event);
                  const onlineUrl = getOnlineLink(event);
                  const isOnline = Boolean((event as any).is_virtual || (event as any).is_online || onlineUrl);

                  return (
                    <div
                      key={event.id}
                      className="group relative bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden hover:shadow-lg transition-all duration-300"
                      onClick={() => navigate(`/event/${event.id}`)}
                    >


                      {/* Image with inner padding */}
                      <div className="p-3 md:p-4">
                        <div className="aspect-video relative overflow-hidden rounded-xl">
                          {event.image_url ? (
                            <img
                              src={event.image_url.startsWith('http') ? event.image_url : supabase.storage.from('event-images').getPublicUrl(event.image_url).data.publicUrl}
                              alt={event.title}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                                e.currentTarget.nextElementSibling?.classList.remove('hidden');
                              }}
                            />
                          ) : null}
                          <div className={`w-full h-full bg-gradient-to-br from-red-400 to-orange-500 flex items-center justify-center ${event.image_url ? 'hidden' : ''}`}>
                            <Calendar className="w-8 h-8 text-white" />
                          </div>
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent"></div>
                        </div>
                      </div>

                      {/* Content */}
                      <div className="p-4">
                        <div className="mb-3">
                          {/* Date line */}
                          {(() => {
                            const start = new Date(event.start_date);
                            const end = event.end_date ? new Date(event.end_date) : null;
                            const datePart = start.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
                            const timePart = start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                            const endTime = end ? end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null;
                            return (
                              <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                                {datePart}, {timePart}{endTime ? ` – ${endTime}` : ''}
                              </div>
                            );
                          })()}
                          <h3 className="font-bold text-gray-900 dark:text-gray-100 text-lg line-clamp-2 mb-2">
                            {event.title}
                          </h3>
                          <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 mb-2">
                            <MapPin className="w-4 h-4" />
                            <span className="line-clamp-1">{event.location}</span>
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex gap-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedEventForTicket(event);
                              setShowTicketModal(true);
                            }}
                            className="flex-1 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 text-sm font-medium py-2 px-3 rounded-lg transition-colors hover:bg-gray-800 dark:hover:bg-gray-200"
                          >
                            View Ticket
                          </button>
                          {isOnline ? (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                const url = getOnlineLink(event);
                                if (url) {
                                  window.open(url, '_blank', 'noopener');
                                }
                              }}
                              className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-2 px-3 rounded-lg transition-colors"
                            >
                              Join
                            </button>
                          ) : (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                if (event.location) {
                                  const mapsUrl = `https://maps.google.com/?q=${encodeURIComponent(event.location)}`;
                                  window.open(mapsUrl, '_blank');
                                }
                              }}
                              className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-2 px-3 rounded-lg transition-colors"
                            >
                              Directions
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Events You Might Like Section - hide when no recommended events */}
          {userInterests.length > 0 && !searchQuery && (isLoadingRecommended || recommendedEvents.length > 0) && (
            <div className="mb-12">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Events You Might Like</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">Based on your interests</p>
              </div>

              {isLoadingRecommended ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {/* Skeleton loading for recommended events */}
                  {Array.from({ length: 3 }).map((_, index) => (
                    <div key={index} className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
                      {/* Mobile Layout Skeleton */}
                      <div className="md:hidden">
                        <div className="flex p-3">
                          {/* Image skeleton */}
                          <Skeleton className="w-20 h-20 rounded-lg flex-shrink-0 mr-3" />

                          {/* Content skeleton */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between mb-1">
                              <Skeleton className="h-4 w-3/4 mr-2" />
                              <Skeleton className="h-3 w-12 flex-shrink-0" />
                            </div>
                            <Skeleton className="h-3 w-1/2 mb-1" />
                            <Skeleton className="h-3 w-2/3" />
                          </div>
                        </div>
                      </div>

                      {/* Desktop Layout Skeleton */}
                      <div className="hidden md:block p-4">
                        {/* Image skeleton */}
                        <div className="aspect-video relative rounded-lg overflow-hidden mb-4 bg-gray-200 dark:bg-gray-700">
                          <Skeleton className="w-full h-full" />
                        </div>

                        {/* Content skeleton */}
                        <div>
                          <Skeleton className="h-4 w-1/2 mb-1" />
                          <Skeleton className="h-5 w-3/4 mb-2" />
                          <Skeleton className="h-4 w-2/3 mb-3" />
                          <Skeleton className="h-4 w-16" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : recommendedEvents.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {recommendedEvents.map((event) => {
                    const capacityInfo = getCapacityInfo(event, event.attendeeCount || 0);

                    return (
                      <div
                        key={event.id}
                        className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden hover:shadow-md transition-all duration-300 ease-in-out cursor-pointer relative"
                        onClick={() => navigate(`/event/${event.id}`)}
                      >
                        {/* Mobile Layout */}
                        <div className="md:hidden">
                          {mobileLayout === 'list' ? (
                            <div className="flex p-3">
                              {/* Image */}
                              <div className="w-20 h-20 rounded-lg overflow-hidden flex-shrink-0 mr-3 transition-all duration-300 ease-in-out">
                                {event.image_url ? (
                                  <img
                                    src={event.image_url.startsWith('http') ? event.image_url : supabase.storage.from('event-images').getPublicUrl(event.image_url).data.publicUrl}
                                    alt={event.title}
                                    className="w-full h-full object-cover transition-all duration-300 ease-in-out"
                                    onError={(e) => {
                                      e.currentTarget.style.display = 'none';
                                      e.currentTarget.nextElementSibling?.classList.remove('hidden');
                                    }}
                                  />
                                ) : null}
                                <div className={`w-full h-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center ${event.image_url ? 'hidden' : ''}`}>
                                  <Calendar className="w-6 h-6 text-white" />
                                </div>
                              </div>

                              {/* Content */}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between mb-1">
                                  <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-sm line-clamp-2 flex-1 mr-2 transition-all duration-300">
                                    {event.title}
                                  </h3>
                                  <div className="text-xs font-medium text-gray-900 dark:text-gray-100 flex-shrink-0 transition-all duration-300">
                                    {formatEventPrice(event.ticket_price, event.is_free) === "Free" ? (
                                      <span className="text-green-600 dark:text-green-400">Free</span>
                                    ) : (
                                      formatEventPrice(event.ticket_price, event.is_free)
                                    )}
                                  </div>
                                </div>

                                <div className="text-xs text-gray-500 dark:text-gray-400 mb-1 transition-all duration-300">
                                  {formatEventDate(event.start_date)}
                                </div>

                                <div className="flex items-center text-xs text-gray-500 dark:text-gray-400 transition-all duration-300">
                                  {event.is_virtual ? (
                                    <Monitor className="h-3 w-3 mr-1 flex-shrink-0 text-blue-600 dark:text-blue-400" />
                                  ) : (
                                    <MapPin className="h-3 w-3 mr-1 flex-shrink-0" />
                                  )}
                                  <span className="truncate">
                                    {event.is_virtual ? "Online" : truncateLocation(event.location)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="p-3">
                              <div className="aspect-video relative mb-3 transition-all duration-300 ease-out">
                                {event.image_url ? (
                                  <img
                                    src={event.image_url.startsWith('http') ? event.image_url : supabase.storage.from('event-images').getPublicUrl(event.image_url).data.publicUrl}
                                    alt={event.title}
                                    className="w-full h-full object-cover rounded-lg transition-all duration-300 ease-in-out"
                                    onError={(e) => {
                                      e.currentTarget.style.display = 'none';
                                      e.currentTarget.nextElementSibling?.classList.remove('hidden');
                                    }}
                                  />
                                ) : null}
                                <div className={`w-full h-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center rounded-lg transition-all duration-300 ${event.image_url ? 'hidden' : ''}`}>
                                  <Calendar className="w-8 h-8 text-white" />
                                </div>
                              </div>

                              <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-sm line-clamp-2 mb-1">
                                {event.title}
                              </h3>

                              <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">
                                {formatEventDate(event.start_date)}
                              </div>

                              <div className="flex items-center justify-between">
                                <div className="flex items-center text-xs text-gray-500 dark:text-gray-400">
                                  {event.is_virtual ? (
                                    <Monitor className="h-3 w-3 mr-1 flex-shrink-0 text-blue-600 dark:text-blue-400" />
                                  ) : (
                                    <MapPin className="h-3 w-3 mr-1 flex-shrink-0" />
                                  )}
                                  <span className="truncate">
                                    {event.is_virtual ? "Online" : truncateLocation(event.location)}
                                  </span>
                                </div>
                                <div className="text-xs font-medium text-gray-900 dark:text-gray-100 flex-shrink-0">
                                  {formatEventPrice(event.ticket_price, event.is_free) === "Free" ? (
                                    <span className="text-green-600 dark:text-green-400">Free</span>
                                  ) : (
                                    formatEventPrice(event.ticket_price, event.is_free)
                                  )}
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Live indicator for mobile - REMOVED */}

                          {/* Price badge for mobile grid layout - REMOVED */}
                        </div>

                        {/* Desktop Layout */}
                        <div className="hidden md:block p-4">
                          <div className="aspect-video relative rounded-lg overflow-hidden mb-4">
                            {event.image_url ? (
                              <img
                                src={event.image_url.startsWith('http') ? event.image_url : supabase.storage.from('event-images').getPublicUrl(event.image_url).data.publicUrl}
                                alt={event.title}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                  e.currentTarget.nextElementSibling?.classList.remove('hidden');
                                }}
                              />
                            ) : null}
                            <div className={`absolute inset-0 bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center ${event.image_url ? 'hidden' : ''}`}>
                              <Calendar className="w-12 h-12 text-white" />
                            </div>

                            {/* Live indicator - REMOVED */}

                            {/* Capacity indicator - REMOVED */}
                          </div>

                          <div>
                            <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">{formatEventDate(event.start_date)}</div>
                            <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-2 line-clamp-2">{event.title}</h3>

                            <div className="flex items-center justify-between">
                              <div className="flex items-center text-xs text-gray-500 dark:text-gray-400">
                                {event.is_virtual ? (
                                  <Monitor className="h-4 w-4 mr-1 flex-shrink-0 text-blue-600 dark:text-blue-400" />
                                ) : (
                                  <MapPin className="h-4 w-4 mr-1 flex-shrink-0" />
                                )}
                                <span className="truncate">
                                  {event.is_virtual ? "Online Event" : truncateLocation(event.location)}
                                </span>
                              </div>
                              <div className="text-sm font-medium text-gray-900 dark:text-gray-100 flex-shrink-0">
                                {formatEventPrice(event.ticket_price, event.is_free) === "Free" ? (
                                  <span className="text-green-600 dark:text-green-400">Free</span>
                                ) : (
                                  formatEventPrice(event.ticket_price, event.is_free)
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-12">
                  <Calendar className="w-12 h-12 text-gray-400 dark:text-gray-500 mx-auto mb-4" />
                  <p className="text-gray-600 dark:text-gray-400 mb-2">No events found for your interests</p>
                  <p className="text-sm text-gray-500 dark:text-gray-500">
                    Try browsing by category or check back later for new events
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Popular Events Section - hide when no events and no search */}
          {(isLoading || filteredEvents.length > 0 || !!searchQuery) && (
          <div className="mb-12">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                  {searchQuery ? "Search Results" : "Popular Events"}
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {searchQuery ? `${filteredEvents.length} events found` : ""}
                </p>
              </div>
              {!searchQuery && (
                <div>
                  <Button
                    variant="ghost"
                    className="text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 bg-transparent hover:bg-transparent"
                    onClick={() => navigate('/popular')}
                  >
                    View All →
                  </Button>
                </div>
              )}
            </div>

            {/* Events Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {isLoading ? (
                // Skeleton loading for events
                Array.from({ length: 6 }).map((_, index) => (
                  <div key={index} className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
                    {/* Mobile Layout Skeleton */}
                    <div className="md:hidden">
                      <div className="flex p-3">
                        {/* Image skeleton */}
                        <Skeleton className="w-20 h-20 rounded-lg flex-shrink-0 mr-3" />

                        {/* Content skeleton */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between mb-1">
                            <Skeleton className="h-4 w-3/4 mr-2" />
                            <Skeleton className="h-3 w-12 flex-shrink-0" />
                          </div>
                          <Skeleton className="h-3 w-1/2 mb-1" />
                          <Skeleton className="h-3 w-2/3" />
                        </div>
                      </div>
                    </div>

                    {/* Desktop Layout Skeleton */}
                    <div className="hidden md:block p-4">
                      {/* Image skeleton */}
                      <div className="aspect-video relative rounded-lg overflow-hidden mb-4 bg-gray-200 dark:bg-gray-700">
                        <Skeleton className="w-full h-full" />
                      </div>

                      {/* Content skeleton */}
                      <div>
                        {/* Date skeleton */}
                        <Skeleton className="h-4 w-1/2 mb-1" />

                        {/* Title skeleton */}
                        <Skeleton className="h-5 w-3/4 mb-2" />

                        {/* Location skeleton */}
                        <Skeleton className="h-4 w-2/3 mb-3" />

                        {/* Price skeleton */}
                        <Skeleton className="h-4 w-16" />
                      </div>
                    </div>
                  </div>
                ))
              ) : filteredEvents.length === 0 ? (
                <div className="col-span-full text-center py-12">
                  <Calendar className="w-12 h-12 text-gray-400 dark:text-gray-500 mx-auto mb-4" />
                  <p className="text-gray-600 dark:text-gray-400 mb-2">
                    {searchQuery ? `No events found for "${searchQuery}"` : "No events found"}
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-500">
                    {searchQuery ? "Try adjusting your search terms" : "Be the first to create an event!"}
                  </p>
                  {!searchQuery && (
                    <Button
                      onClick={() => navigate('/create-event')}
                      className="mt-4 bg-gray-900 dark:bg-gray-700 hover:bg-gray-800 dark:hover:bg-gray-600 text-white shadow-none ring-0 outline-none"
                      style={{
                        boxShadow: 'none',
                        outline: 'none',
                        border: 'none',
                        filter: 'none',
                        textShadow: 'none'
                      }}
                    >
                      Create Event
                    </Button>
                  )}
                </div>
              ) : (
                filteredEvents.map((event) => {
                  const capacityInfo = getCapacityInfo(event, event.attendeeCount || 0);

                  return (
                    <div
                      key={event.id}
                      className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden hover:shadow-md transition-all duration-300 ease-in-out cursor-pointer relative"
                      onClick={() => navigate(`/event/${event.id}`)}
                    >
                      {/* Mobile Layout */}
                      <div className="md:hidden">
                        {mobileLayout === 'list' ? (
                          <div className="flex p-3">
                            {/* Image */}
                            <div className="w-20 h-20 rounded-lg overflow-hidden flex-shrink-0 mr-3 transition-all duration-300 ease-in-out">
                              {event.image_url ? (
                                <img
                                  src={event.image_url.startsWith('http') ? event.image_url : supabase.storage.from('event-images').getPublicUrl(event.image_url).data.publicUrl}
                                  alt={event.title}
                                  className="w-full h-full object-cover transition-all duration-300 ease-in-out"
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                    e.currentTarget.nextElementSibling?.classList.remove('hidden');
                                  }}
                                />
                              ) : null}
                              <div className={`w-full h-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center ${event.image_url ? 'hidden' : ''}`}>
                                <Calendar className="w-6 h-6 text-white" />
                              </div>
                            </div>

                            {/* Content */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between mb-1">
                                <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-sm line-clamp-2 flex-1 mr-2 transition-all duration-300">
                                  {event.title}
                                </h3>
                                <div className="text-xs font-medium text-gray-900 dark:text-gray-100 flex-shrink-0 transition-all duration-300">
                                  {formatEventPrice(event.ticket_price, event.is_free) === "Free" ? (
                                    <span className="text-green-600 dark:text-green-400">Free</span>
                                  ) : (
                                    formatEventPrice(event.ticket_price, event.is_free)
                                  )}
                                </div>
                              </div>

                              <div className="text-xs text-gray-500 dark:text-gray-400 mb-1 transition-all duration-300">
                                {formatEventDate(event.start_date)}
                              </div>

                              <div className="flex items-center text-xs text-gray-500 dark:text-gray-400 transition-all duration-300">
                                {event.is_virtual ? (
                                  <Monitor className="h-3 w-3 mr-1 flex-shrink-0 text-blue-600 dark:text-blue-400" />
                                ) : (
                                  <MapPin className="h-3 w-3 mr-1 flex-shrink-0" />
                                )}
                                <span className="truncate">
                                  {event.is_virtual ? "Online" : truncateLocation(event.location)}
                                </span>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="p-3">
                            <div className="aspect-video relative mb-3 transition-all duration-300 ease-out">
                              {event.image_url ? (
                                <img
                                  src={event.image_url.startsWith('http') ? event.image_url : supabase.storage.from('event-images').getPublicUrl(event.image_url).data.publicUrl}
                                  alt={event.title}
                                  className="w-full h-full object-cover rounded-lg transition-all duration-300 ease-in-out"
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                    e.currentTarget.nextElementSibling?.classList.remove('hidden');
                                  }}
                                />
                              ) : null}
                              <div className={`w-full h-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center rounded-lg transition-all duration-300 ${event.image_url ? 'hidden' : ''}`}>
                                <Calendar className="w-8 h-8 text-white" />
                              </div>
                            </div>

                            <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-sm line-clamp-2 mb-1">
                              {event.title}
                            </h3>

                            <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">
                              {formatEventDate(event.start_date)}
                            </div>

                            <div className="flex items-center justify-between">
                              <div className="flex items-center text-xs text-gray-500 dark:text-gray-400">
                                {event.is_virtual ? (
                                  <Monitor className="h-3 w-3 mr-1 flex-shrink-0 text-blue-600 dark:text-blue-400" />
                                ) : (
                                  <MapPin className="h-3 w-3 mr-1 flex-shrink-0" />
                                )}
                                <span className="truncate">
                                  {event.is_virtual ? "Online" : truncateLocation(event.location)}
                                </span>
                              </div>
                              <div className="text-xs font-medium text-gray-900 dark:text-gray-100 flex-shrink-0">
                                {formatEventPrice(event.ticket_price, event.is_free) === "Free" ? (
                                  <span className="text-green-600 dark:text-green-400">Free</span>
                                ) : (
                                  formatEventPrice(event.ticket_price, event.is_free)
                                )}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Live indicator for mobile - REMOVED */}

                        {/* Price badge for mobile grid layout - REMOVED */}
                      </div>

                      {/* Desktop Layout */}
                      <div className="hidden md:block p-4">
                        <div className="aspect-video relative rounded-lg overflow-hidden mb-4">
                          {event.image_url ? (
                            <img
                              src={event.image_url.startsWith('http') ? event.image_url : supabase.storage.from('event-images').getPublicUrl(event.image_url).data.publicUrl}
                              alt={event.title}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                                e.currentTarget.nextElementSibling?.classList.remove('hidden');
                              }}
                            />
                          ) : null}
                          <div className={`w-full h-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center ${event.image_url ? 'hidden' : ''}`}>
                            <Calendar className="w-12 h-12 text-white opacity-50" />
                          </div>

                          {/* Live indicator - REMOVED */}

                          {/* Capacity indicator - REMOVED */}
                        </div>

                        <div>
                          <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">{formatEventDate(event.start_date)}</div>
                          <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-2 line-clamp-2">{event.title}</h3>

                          <div className="flex items-center justify-between">
                            <div className="flex items-center text-xs text-gray-500 dark:text-gray-400">
                              {event.is_virtual ? (
                                <Monitor className="h-4 w-4 mr-1 flex-shrink-0 text-blue-600 dark:text-blue-400" />
                              ) : (
                                <MapPin className="h-4 w-4 mr-1 flex-shrink-0" />
                              )}
                              <span className="truncate">
                                {event.is_virtual ? "Online Event" : truncateLocation(event.location)}
                              </span>
                            </div>
                            <div className="text-sm font-medium text-gray-900 dark:text-gray-100 flex-shrink-0">
                              {formatEventPrice(event.ticket_price, event.is_free) === "Free" ? (
                                <span className="text-green-600 dark:text-green-400">Free</span>
                              ) : (
                                formatEventPrice(event.ticket_price, event.is_free)
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
          )}

          {/* Browse by Interests Section */}
          {!searchQuery && (
            <div className="mb-12">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Browse by Interests</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">Explore events in your favorite categories</p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {isLoading ? (
                  // Skeleton loading for categories
                  Array.from({ length: 12 }).map((_, index) => (
                    <div key={index} className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-2xl shadow-xl border border-gray-200/50 dark:border-gray-800/50 p-4 text-center">
                      <Skeleton className="w-12 h-12 rounded-full mx-auto mb-3" />
                      <Skeleton className="h-4 w-20 mx-auto" />
                    </div>
                  ))
                ) : (
                  [
                    "Arts and Culture",
                    "Business",
                    "Education",
                    "Entertainment",
                    "Family and Kids",
                    "Food and Drink",
                    "Hobbies and Interest",
                    "Lifestyle and Fashion",
                    "Social Gatherings",
                    "Sports and Recreation",
                    "Technology",
                    "Travel"
                  ].map((interest, index) => {
                    // Different colors for each category
                    const colors = [
                      "text-purple-600 dark:text-purple-400", // Arts and Culture
                      "text-blue-600 dark:text-blue-400",     // Business
                      "text-green-600 dark:text-green-400",   // Education
                      "text-pink-600 dark:text-pink-400",     // Entertainment
                      "text-orange-600 dark:text-orange-400", // Family and Kids
                      "text-red-600 dark:text-red-400",       // Food and Drink
                      "text-indigo-600 dark:text-indigo-400", // Hobbies and Interest
                      "text-rose-600 dark:text-rose-400",     // Lifestyle and Fashion
                      "text-cyan-600 dark:text-cyan-400",     // Social Gatherings
                      "text-emerald-600 dark:text-emerald-400", // Sports and Recreation
                      "text-slate-600 dark:text-slate-400",   // Technology
                      "text-amber-600 dark:text-amber-400"    // Travel
                    ];

                    // Different icons for each category
                    const icons = [
                      Palette,      // Arts and Culture
                      Briefcase,    // Business
                      GraduationCap, // Education
                      Music,        // Entertainment
                      Baby,         // Family and Kids
                      Utensils,     // Food and Drink
                      Gamepad2,     // Hobbies and Interest
                      Sparkles,     // Lifestyle and Fashion
                      Users,        // Social Gatherings
                      Trophy,       // Sports and Recreation
                      Cpu,          // Technology
                      Plane         // Travel
                    ];

                    const IconComponent = icons[index];
                    const isUserInterest = userInterests.includes(interest);

                    return (
                      <div
                        key={index}
                        className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-2xl shadow-xl border border-gray-200/50 dark:border-gray-800/50 hover:shadow-2xl hover:translate-y-[-4px] transition-all duration-500 ease-out cursor-pointer text-center p-4 group"
                        onClick={() => {
                          navigate(`/category/${encodeURIComponent(interest)}`);
                        }}
                      >
                        <div className={`w-12 h-12 flex items-center justify-center mx-auto mb-3 ${colors[index]}`}>
                          <IconComponent className="w-8 h-8" />
                        </div>
                        <h3 className="font-medium text-gray-900 dark:text-gray-100 text-sm">
                          {interest}
                        </h3>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* My Events Section - Only show if user has registered for events */}
          {myEvents.length > 0 && !searchQuery && (
            <div className="mb-12">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">My Events</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Events you're attending or hosting</p>
                </div>
                <Button
                  onClick={() => navigate('/my-events')}
                  variant="ghost"
                  className="text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 bg-transparent hover:bg-transparent"
                >
                  View All →
                </Button>
              </div>

              {/* My Events Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {isLoadingMyEvents ? (
                  // Skeleton loading for my events
                  Array.from({ length: 3 }).map((_, index) => (
                    <div key={index} className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-2xl shadow-xl border border-gray-200/50 dark:border-gray-800/50 overflow-hidden">
                      {/* Mobile Layout Skeleton */}
                      <div className="md:hidden">
                        <div className="flex p-3">
                          {/* Image skeleton */}
                          <Skeleton className="w-20 h-20 rounded-lg flex-shrink-0 mr-3" />

                          {/* Content skeleton */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between mb-1">
                              <Skeleton className="h-4 w-3/4 mr-2" />
                              <Skeleton className="h-3 w-12 flex-shrink-0" />
                            </div>
                            <Skeleton className="h-3 w-1/2 mb-1" />
                            <Skeleton className="h-3 w-2/3" />
                          </div>
                        </div>
                      </div>

                      {/* Desktop Layout Skeleton */}
                      <div className="hidden md:block p-4">
                        {/* Image skeleton */}
                        <div className="aspect-video relative rounded-lg overflow-hidden mb-4 bg-gray-200 dark:bg-gray-700">
                          <Skeleton className="w-full h-full" />
                        </div>

                        {/* Content skeleton */}
                        <div>
                          {/* Date skeleton */}
                          <Skeleton className="h-4 w-1/2 mb-1" />

                          {/* Title skeleton */}
                          <Skeleton className="h-5 w-3/4 mb-2" />

                          {/* Location skeleton */}
                          <Skeleton className="h-4 w-2/3 mb-3" />

                          {/* Price skeleton */}
                          <Skeleton className="h-4 w-16" />
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  myEvents.slice(0, 3).map((event) => (
                    <div
                      key={event.id}
                      className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-2xl shadow-xl border border-gray-200/50 dark:border-gray-800/50 overflow-hidden hover:shadow-2xl hover:translate-y-[-4px] transition-all duration-500 ease-out cursor-pointer relative group"
                      onClick={() => navigate(`/event/${event.id}`)}
                    >
                      {/* Mobile Layout */}
                      <div className="md:hidden">
                        {mobileLayout === 'list' ? (
                          <div className="flex p-3">
                            {/* Image */}
                            <div className="w-20 h-20 rounded-lg overflow-hidden flex-shrink-0 mr-3 transition-all duration-300 ease-in-out">
                              {event.image_url ? (
                                <img
                                  src={event.image_url.startsWith('http') ? event.image_url : supabase.storage.from('event-images').getPublicUrl(event.image_url).data.publicUrl}
                                  alt={event.title}
                                  className="w-full h-full object-cover transition-all duration-300 ease-in-out"
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                    e.currentTarget.nextElementSibling?.classList.remove('hidden');
                                  }}
                                />
                              ) : null}
                              <div className={`w-full h-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center ${event.image_url ? 'hidden' : ''}`}>
                                <Calendar className="w-6 h-6 text-white" />
                              </div>
                            </div>

                            {/* Content */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between mb-1">
                                <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-sm line-clamp-2 flex-1 mr-2 transition-all duration-300">
                                  {event.title}
                                </h3>
                                <div className="text-xs font-medium text-gray-900 dark:text-gray-100 flex-shrink-0 transition-all duration-300">
                                  {formatEventPrice(event.ticket_price, event.is_free) === "Free" ? (
                                    <span className="text-green-600 dark:text-green-400">Free</span>
                                  ) : (
                                    formatEventPrice(event.ticket_price, event.is_free)
                                  )}
                                </div>
                              </div>

                              <div className="text-xs text-gray-500 dark:text-gray-400 mb-1 transition-all duration-300">
                                {formatEventDate(event.start_date)}
                              </div>

                              <div className="flex items-center text-xs text-gray-500 dark:text-gray-400 transition-all duration-300">
                                {event.is_virtual ? (
                                  <Monitor className="h-3 w-3 mr-1 flex-shrink-0 text-blue-600 dark:text-blue-400" />
                                ) : (
                                  <MapPin className="h-3 w-3 mr-1 flex-shrink-0" />
                                )}
                                <span className="truncate">
                                  {event.is_virtual ? "Online" : truncateLocation(event.location)}
                                </span>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="p-3">
                            <div className="aspect-video relative mb-3 transition-all duration-300 ease-out">
                              {event.image_url ? (
                                <img
                                  src={event.image_url.startsWith('http') ? event.image_url : supabase.storage.from('event-images').getPublicUrl(event.image_url).data.publicUrl}
                                  alt={event.title}
                                  className="w-full h-full object-cover rounded-lg transition-all duration-300 ease-in-out"
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                    e.currentTarget.nextElementSibling?.classList.remove('hidden');
                                  }}
                                />
                              ) : null}
                              <div className={`w-full h-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center rounded-lg transition-all duration-300 ${event.image_url ? 'hidden' : ''}`}>
                                <Calendar className="w-8 h-8 text-white" />
                              </div>
                            </div>

                            <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-sm line-clamp-2 mb-1">
                              {event.title}
                            </h3>

                            <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">
                              {formatEventDate(event.start_date)}
                            </div>

                            <div className="flex items-center justify-between">
                              <div className="flex items-center text-xs text-gray-500 dark:text-gray-400">
                                {event.is_virtual ? (
                                  <Monitor className="h-3 w-3 mr-1 flex-shrink-0 text-blue-600 dark:text-blue-400" />
                                ) : (
                                  <MapPin className="h-3 w-3 mr-1 flex-shrink-0" />
                                )}
                                <span className="truncate">
                                  {event.is_virtual ? "Online" : truncateLocation(event.location)}
                                </span>
                              </div>
                              <div className="text-xs font-medium text-gray-900 dark:text-gray-100 flex-shrink-0">
                                {formatEventPrice(event.ticket_price, event.is_free) === "Free" ? (
                                  <span className="text-green-600 dark:text-green-400">Free</span>
                                ) : (
                                  formatEventPrice(event.ticket_price, event.is_free)
                                )}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Role Badge for mobile - REMOVED */}
                      </div>

                      {/* Desktop Layout */}
                      <div className="hidden md:block p-4">
                        {/* Role Badge - REMOVED */}

                        <div className="aspect-video relative rounded-lg overflow-hidden mb-4">
                          {event.image_url ? (
                            <img
                              src={event.image_url.startsWith('http') ? event.image_url : supabase.storage.from('event-images').getPublicUrl(event.image_url).data.publicUrl}
                              alt={event.title}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                                e.currentTarget.nextElementSibling?.classList.remove('hidden');
                              }}
                            />
                          ) : null}
                          <div className={`w-full h-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center ${event.image_url ? 'hidden' : ''}`}>
                            <Calendar className="w-12 h-12 text-white opacity-50" />
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">{formatEventDate(event.start_date)}</div>
                          <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-2 line-clamp-2">{event.title}</h3>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center text-xs text-gray-500 dark:text-gray-400">
                              {event.is_virtual ? (
                                <Monitor className="h-4 w-4 mr-1 flex-shrink-0 text-blue-600 dark:text-blue-400" />
                              ) : (
                                <MapPin className="h-4 w-4 mr-1 flex-shrink-0" />
                              )}
                              <span className="truncate">
                                {event.is_virtual ? "Online Event" : truncateLocation(event.location)}
                              </span>
                            </div>
                            <div className="text-sm font-medium text-gray-900 dark:text-gray-100 flex-shrink-0">
                              {formatEventPrice(event.ticket_price, event.is_free) === "Free" ? (
                                <span className="text-green-600 dark:text-green-400">Free</span>
                              ) : (
                                formatEventPrice(event.ticket_price, event.is_free)
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Browse by Category Section - HIDDEN */}
          {/* 
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-6">Browse by Category</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {categories.map((category) => (
                <div key={category.id} className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6 px-8 hover:shadow-md transition-shadow cursor-pointer">
                  <div className="mb-4">
                    <img src={category.icon} alt={category.name} className="w-16 h-16" />
                  </div>
                  <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-1">{category.name}</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{category.events}</p>
                </div>
              ))}
            </div>
          </div>
          */}
        </div>

        {/* Ticket Modal Overlay */}
        {showTicketModal && selectedEventForTicket && user && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4" onClick={() => setShowTicketModal(false)}>
            <div className="w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
              <EventTicketView
                event={selectedEventForTicket}
                attendee={{ email: user.email!, name: getAttendeeName() }}
                onClose={() => setShowTicketModal(false)}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Explore; 