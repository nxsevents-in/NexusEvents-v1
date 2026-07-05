import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { getStoragePublicUrl } from "@/utils/supabaseUrl";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin, Monitor, Calendar } from "lucide-react";
import { useHaptics } from '@/hooks/useHaptics';

const PopularEvents = () => {
  const [events, setEvents] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [mobileLayout, setMobileLayout] = useState<'list' | 'grid'>('list');
  const navigate = useNavigate();

  // Load saved mobile layout preference (syncs with Explore page)
  useEffect(() => {
    const savedLayout = localStorage.getItem('nexus-mobile-layout');
    if (savedLayout === 'list' || savedLayout === 'grid') {
      setMobileLayout(savedLayout);
    }
  }, []);

  const haptics = useHaptics();
  const triggerHapticFeedback = haptics.tap;

  // Handle layout change with haptic feedback and persistence (syncs with Explore page)
  const handleLayoutChange = (newLayout: 'list' | 'grid') => {
    triggerHapticFeedback();
    setMobileLayout(newLayout);
    localStorage.setItem('nexus-mobile-layout', newLayout);
  };

  const isEventEnded = (event: any) => {
    const now = new Date();
    if (event?.end_date) return new Date(event.end_date) <= now;
    if (event?.start_date) return new Date(event.start_date) <= now;
    return false;
  };

  const formatEventDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric',
      hour: 'numeric', minute: '2-digit', hour12: true
    });
  };

  const formatEventPrice = (ticketPrice: number, isFree: boolean) => {
    if (isFree || ticketPrice === 0) return "Free";
    return `₹${ticketPrice.toFixed(0)}`;
  };

  const truncateLocation = (location: string) => {
    if (!location) return "";
    return location.length > 30 ? `${location.substring(0, 30)}...` : location;
  };

  useEffect(() => {
    const fetchAllPublicUpcoming = async () => {
      try {
        setIsLoading(true);

        const { data, error } = await supabase
          .from('events')
          .select('*')
          .eq('is_public', true)
          .order('start_date', { ascending: true })
          .limit(200);

        if (error) {
          setEvents([]);
          return;
        }

        const withCounts = await Promise.all(
          (data || []).map(async (event) => {
            const { count } = await supabase
              .from('event_attendees')
              .select('*', { count: 'exact', head: true })
              .eq('event_id', event.id);
            return { ...event, attendeeCount: count || 0 };
          })
        );

        const upcoming = withCounts.filter(e => !isEventEnded(e));
        setEvents(upcoming);
      } finally {
        setIsLoading(false);
      }
    };

    fetchAllPublicUpcoming();
  }, []);

  return (
    <div className="min-h-screen w-full bg-white dark:bg-black">
      {/* Header is now rendered globally in App.tsx */}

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

      <div className="pt-24 pb-8 relative z-10">
        <div className="max-w-7xl mx-auto px-8 lg:px-12">
          {/* Back link above title */}
          <div className="mb-4">
            <button
              type="button"
              onClick={() => navigate('/explore')}
              className="text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 bg-transparent p-0"
            >
              ← Back to Explore
            </button>
          </div>

          <div className="mb-6">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">Popular Events</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">All public upcoming events</p>
            
            {/* Layout Toggle (Mobile Only) */}
            <div className="md:hidden flex items-center space-x-1 bg-gray-100 dark:bg-gray-800 rounded-lg p-1 w-fit">
              <button
                onClick={() => handleLayoutChange('list')}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-all duration-300 ease-out ${
                  mobileLayout === 'list'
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
                className={`px-3 py-2 rounded-md text-sm font-medium transition-all duration-300 ease-out ${
                  mobileLayout === 'grid'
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

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {isLoading ? (
              Array.from({ length: 9 }).map((_, idx) => (
                <div key={idx} className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
                  {/* Mobile Layout Skeleton */}
                  <div className="md:hidden">
                    {mobileLayout === 'list' ? (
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
                    ) : (
                      <div className="p-3">
                        <Skeleton className="aspect-video rounded-lg mb-3" />
                        <Skeleton className="h-4 w-3/4 mb-2" />
                        <Skeleton className="h-3 w-1/2 mb-1" />
                        <Skeleton className="h-3 w-2/3" />
                      </div>
                    )}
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
            ) : events.length === 0 ? (
              <div className="col-span-full text-center py-12">
                <Calendar className="w-12 h-12 text-gray-400 dark:text-gray-500 mx-auto mb-4" />
                <p className="text-gray-600 dark:text-gray-400">No upcoming public events</p>
              </div>
            ) : (
              events.map((event) => (
                <div 
                  key={event.id}
                  className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden hover:shadow-md transition-all duration-300 ease-in-out cursor-pointer"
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
                              src={event.image_url.startsWith('http')
                                ? event.image_url
                                : getStoragePublicUrl('event-images', event.image_url)}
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
                  </div>
                  {/* Desktop Layout */}
                  <div className="hidden md:block p-4">
                    <div className="aspect-video relative rounded-lg overflow-hidden mb-4">
                      {event.image_url ? (
                        <img
                          src={event.image_url.startsWith('http')
                            ? event.image_url
                            : getStoragePublicUrl('event-images', event.image_url)}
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
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PopularEvents;


