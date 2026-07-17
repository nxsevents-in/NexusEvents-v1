import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getStoragePublicUrl } from "@/utils/supabaseUrl";
import { useToast } from "@/components/ui/use-toast";
import ShaderGradientStationary from '@/components/ShaderGradientStationary'
import { ArrowLeft, Calendar, MapPin, Monitor, Palette, Briefcase, GraduationCap, Music, Baby, Utensils, Gamepad2, Sparkles, Users, Trophy, Cpu, Plane, Search } from "lucide-react";
import { User as UserType } from "@supabase/supabase-js";
import { useHaptics } from '@/hooks/useHaptics';
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

const InterestCategory = () => {
  const [user, setUser] = useState<UserType | null>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [mobileLayout, setMobileLayout] = useState<'list' | 'grid'>('list');
  const [searchQuery, setSearchQuery] = useState("");
  const [filteredEvents, setFilteredEvents] = useState<any[]>([]);
  const navigate = useNavigate();
  const { category } = useParams();
  const { toast } = useToast();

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
    const isHurryUp = remainingSeats <= Math.ceil(totalCapacity * 0.2);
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

  // Get category icon and color
  const getCategoryInfo = (categoryName: string) => {
    const categoryMap = {
      "Arts and Culture": { icon: Palette, color: "bg-purple-100 dark:bg-purple-900/20", textColor: "text-purple-600 dark:text-purple-400" },
      "Business": { icon: Briefcase, color: "bg-blue-100 dark:bg-blue-900/20", textColor: "text-blue-600 dark:text-blue-400" },
      "Education": { icon: GraduationCap, color: "bg-green-100 dark:bg-green-900/20", textColor: "text-green-600 dark:text-green-400" },
      "Entertainment": { icon: Music, color: "bg-pink-100 dark:bg-pink-900/20", textColor: "text-pink-600 dark:text-pink-400" },
      "Family and Kids": { icon: Baby, color: "bg-orange-100 dark:bg-orange-900/20", textColor: "text-orange-600 dark:text-orange-400" },
      "Food and Drink": { icon: Utensils, color: "bg-red-100 dark:bg-red-900/20", textColor: "text-red-600 dark:text-red-400" },
      "Hobbies and Interest": { icon: Gamepad2, color: "bg-indigo-100 dark:bg-indigo-900/20", textColor: "text-indigo-600 dark:text-indigo-400" },
      "Lifestyle and Fashion": { icon: Sparkles, color: "bg-rose-100 dark:bg-rose-900/20", textColor: "text-rose-600 dark:text-rose-400" },
      "Social Gatherings": { icon: Users, color: "bg-cyan-100 dark:bg-cyan-900/20", textColor: "text-cyan-600 dark:text-cyan-400" },
      "Sports and Recreation": { icon: Trophy, color: "bg-emerald-100 dark:bg-emerald-900/20", textColor: "text-emerald-600 dark:text-emerald-400" },
      "Technology": { icon: Cpu, color: "bg-slate-100 dark:bg-slate-900/20", textColor: "text-slate-600 dark:text-slate-400" },
      "Travel": { icon: Plane, color: "bg-amber-100 dark:bg-amber-900/20", textColor: "text-amber-600 dark:text-amber-400" }
    };
    return categoryMap[categoryName as keyof typeof categoryMap] || { icon: Calendar, color: "bg-gray-100 dark:bg-gray-900/20", textColor: "text-gray-600 dark:text-gray-400" };
  };

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setUser(session?.user ?? null);
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Fetch events for this category
  useEffect(() => {
    const fetchCategoryEvents = async () => {
      if (!category) return;

      try {
        setIsLoading(true);
        
        // Get events for this category
        const { data: eventsData, error } = await supabase
          .from('events')
          .select('*')
          .eq('is_public', true)
          .eq('category', category)
          .order('created_at', { ascending: false });

        if (error) {
          console.error('Error fetching category events:', error);
          toast({
            title: "Error",
            description: "Failed to load events for this category.",
            variant: "destructive",
          });
          return;
        }

        // Get attendee counts for each event
        const eventsWithAttendees = await Promise.all(
          (eventsData || []).map(async (event) => {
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

        setEvents(eventsWithAttendees);
      } catch (error) {
        console.error('Error fetching category events:', error);
        toast({
          title: "Error",
          description: "Failed to load events for this category.",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchCategoryEvents();
  }, [category, toast]);

  // Filter events based on search query
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredEvents(events);
      return;
    }

    const query = searchQuery.toLowerCase().trim();
    const filtered = events.filter(event => {
      // Check if any of the searchable fields contain the query
      const searchableFields = [
        event.title,
        event.location,
        event.category,
        event.description
      ].filter(field => field && typeof field === 'string'); // Filter out null/undefined values
      
      return searchableFields.some(field => 
        field.toLowerCase().includes(query)
      );
    });
    
    setFilteredEvents(filtered);
  }, [searchQuery, events]);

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

  // Helper to check if event is live
  const isEventLive = (event: any) => {
    if (!event.start_date || !event.end_date) return false;
    const now = new Date();
    const start = new Date(event.start_date);
    const end = new Date(event.end_date);
    return now >= start && now <= end;
  };


  const categoryInfo = getCategoryInfo(category || "");
  const IconComponent = categoryInfo.icon;

  return (
    <div className="min-h-screen w-full bg-white dark:bg-black relative">
      <ShaderGradientStationary opacity={0.3} />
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
      
      {/* Header is now rendered globally in App.tsx */}

      {/* Main Content */}
      <div className="pt-24 pb-8 relative z-10">
        <div className="max-w-7xl mx-auto px-8 lg:px-12">
          {/* Back Button */}
          <div className="mb-6">
            <Button
              variant="ghost"
              onClick={() => navigate('/explore')}
              className="flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Explore
            </Button>
          </div>

          {/* Category Header */}
          <div className="mb-8">
            <div className="flex items-start justify-between mb-4 gap-4">
              <div className="flex items-center gap-4 flex-1 min-w-0">
                <div className={`w-16 h-16 ${categoryInfo.color} rounded-xl flex items-center justify-center flex-shrink-0`}>
                  <IconComponent className={`w-8 h-8 ${categoryInfo.textColor}`} />
                </div>
                <div className="min-w-0 flex-1">
                  <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 break-words">{category}</h1>
                  <p className="text-gray-600 dark:text-gray-400">{events.length} Events</p>
                </div>
              </div>
              
              {/* Mobile Layout Toggle */}
              <div className="md:hidden flex-shrink-0">
                <div className="bg-gray-100 dark:bg-gray-800 rounded-lg p-0.5">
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
            </div>
          </div>

          {/* Search Bar */}
          <div className="mb-8">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
              <Input
                type="text"
                placeholder="Search events in this category..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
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
            {searchQuery && (
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                Found {filteredEvents.length} event{filteredEvents.length !== 1 ? 's' : ''} for "{searchQuery}"
              </p>
            )}
          </div>

          {/* Events Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {isLoading ? (
              // Skeleton loading for events
              Array.from({ length: 6 }).map((_, index) => (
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
            ) : (searchQuery ? filteredEvents : events).length === 0 ? (
              <div className="col-span-full text-center py-12">
                <Calendar className="w-12 h-12 text-gray-400 dark:text-gray-500 mx-auto mb-4" />
                <p className="text-gray-600 dark:text-gray-400 mb-2">
                  {searchQuery ? `No events found for "${searchQuery}"` : "No events found in this category"}
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-500">
                  {searchQuery ? "Try adjusting your search terms" : "Be the first to create an event in this category!"}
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
              (searchQuery ? filteredEvents : events).map((event) => {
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
                        <div className={`absolute inset-0 bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center ${event.image_url ? 'hidden' : ''}`}>
                          <Calendar className="w-12 h-12 text-white" />
                        </div>
                        
                        {/* Live indicator */}
                        {isEventLive(event) && (
                          <div className="absolute top-2 left-2 flex items-center gap-1 bg-red-500/20 border border-red-500 text-red-600 dark:text-red-400 px-2 py-0.5 rounded-full text-xs font-medium">
                            <div className="w-1 h-1 bg-red-500 rounded-full animate-pulse"></div>
                            <span>LIVE</span>
                          </div>
                        )}
                        
                        {/* Capacity indicator */}
                        {capacityInfo.hasCapacity && capacityInfo.isHurryUp && !capacityInfo.isFull && (
                          <div className="absolute top-2 right-2 bg-orange-500 text-white px-2 py-1 rounded-full text-xs font-semibold shadow-sm">
                            Hurry Up
                          </div>
                        )}
                        {capacityInfo.hasCapacity && capacityInfo.isFull && (
                          <div className="absolute top-2 right-2 bg-red-500 text-white px-2 py-1 rounded-full text-xs font-semibold shadow-sm">
                            Full
                          </div>
                        )}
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
      </div>
    </div>
  );
};

export default InterestCategory; 