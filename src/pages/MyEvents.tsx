import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getStoragePublicUrl } from "@/utils/supabaseUrl";
import { useToast } from "@/components/ui/use-toast";
import { Search, Bell, User, Calendar, Settings, LogOut, MapPin } from "lucide-react";
import { User as UserType } from "@supabase/supabase-js";
import { ProfileImage } from "@/components/ProfileImage";
import { useHaptics } from "@/hooks/useHaptics";

const MyEvents = () => {
  const [user, setUser] = useState<UserType | null>(null);
  const [profileData, setProfileData] = useState<{
    full_name: string;
    avatar_url: string;
    created_at: string;
  } | null>(null);
  const [eventStats, setEventStats] = useState<{
    hostedCount: number;
    attendedCount: number;
  }>({
    hostedCount: 0,
    attendedCount: 0
  });
  const [userEvents, setUserEvents] = useState<any[]>([]);
  const navigate = useNavigate();
  const { toast } = useToast();
  const haptics = useHaptics();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setUser(session?.user ?? null);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  // Load profile data when user changes
  useEffect(() => {
    const loadProfileData = async () => {
      if (user) {
        const { data: profile, error } = await supabase
          .from('profiles')
          .select('full_name, avatar_url, created_at')
          .eq('user_id', user.id)
          .single();

        if (profile && !error) {
          setProfileData(profile);
        }
      } else {
        setProfileData(null);
      }
    };

    const loadEventStats = async () => {
      if (user) {
        try {
          // Count hosted events (events created by this user)
          const { data: hostedEvents, error: hostedError } = await supabase
            .from('events')
            .select('id')
            .eq('creator_id', user.id) as any;

          // Count events where user is an additional host
          const { data: additionalHostEvents, error: additionalHostError } = await supabase
            .from('event_hosts')
            .select('event_id')
            .eq('user_id', user.id) as any;

          // Count attended events (events this user is attending)
          const { data: attendedEvents, error: attendedError } = await supabase
            .from('event_attendees')
            .select('id')
            .eq('user_id', user.id) as any;

          if (!hostedError && !attendedError && !additionalHostError) {
            const totalHostedCount = (hostedEvents ? hostedEvents.length : 0) +
              (additionalHostEvents ? additionalHostEvents.length : 0);
            setEventStats({
              hostedCount: totalHostedCount,
              attendedCount: attendedEvents ? attendedEvents.length : 0
            });
          }
        } catch (error) {
          console.error('Error loading event stats:', error);
        }
      }
    };

    const loadUserEvents = async () => {
      if (user) {
        try {
          // Get events created by user
          const { data: createdEvents, error: createdError } = await supabase
            .from('events')
            .select('*')
            .eq('creator_id', user.id) as any;

          // Get events where user is an additional host
          const { data: hostEventIds, error: hostError } = await supabase
            .from('event_hosts')
            .select('event_id')
            .eq('user_id', user.id) as any;

          if (createdError && !hostError) {
            // Only host events available
            if (hostEventIds && hostEventIds.length > 0) {
              const eventIds = hostEventIds.map(h => h.event_id);
              const { data: hostEvents } = await supabase
                .from('events')
                .select('*')
                .in('id', eventIds) as any;

              if (hostEvents) {
                setUserEvents(hostEvents.sort((a, b) =>
                  new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
                ));
              }
            }
          } else if (!createdError && hostError) {
            // Only created events available
            if (createdEvents) {
              setUserEvents(createdEvents);
            }
          } else if (!createdError && !hostError) {
            // Both available - combine them
            const combinedEvents = [...(createdEvents || [])];

            if (hostEventIds && hostEventIds.length > 0) {
              const eventIds = hostEventIds.map(h => h.event_id);
              const { data: hostEvents } = await supabase
                .from('events')
                .select('*')
                .in('id', eventIds) as any;

              if (hostEvents) {
                // Add host events that aren't already in created events
                for (const hostEvent of hostEvents) {
                  if (!combinedEvents.find(e => e.id === hostEvent.id)) {
                    combinedEvents.push(hostEvent);
                  }
                }
              }
            }

            // Sort by created_at descending
            combinedEvents.sort((a, b) =>
              new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
            );

            setUserEvents(combinedEvents);
          }
        } catch (error) {
          console.error('Error loading user events:', error);
        }
      }
    };

    loadProfileData();
    loadEventStats();
    loadUserEvents();
  }, [user]);

  if (!user) return null;

  return (
    <div className="min-h-screen w-full bg-white dark:bg-black relative">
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
      <div className="pt-safe lg:pt-safe-lg pb-6 lg:pb-8 relative z-10">
        <div className="max-w-6xl mx-auto px-4 lg:px-6 xl:px-8">
          {/* Profile Header */}
          <div className="mb-8">
            <div className="flex flex-col md:flex-row md:items-center gap-6">
              {/* Profile Image */}
              <ProfileImage
                avatarUrl={profileData?.avatar_url}
                fullName={profileData?.full_name}
                email={user?.email}
                size="4xl"
                showBorder={true}
                borderColor="border-4 border-white dark:border-gray-700"
              />

              {/* Profile Info */}
              <div className="flex-1">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-2">
                  {profileData?.full_name || user?.email || 'User'}
                </h1>
                <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400 mb-4">
                  <div className="flex items-center gap-1">
                    <Calendar className="h-4 w-4" />
                    <span>
                      Joined {profileData?.created_at
                        ? new Date(profileData.created_at).toLocaleDateString('en-US', {
                          month: 'long',
                          year: 'numeric'
                        })
                        : 'Recently'
                      }
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-6 text-sm">
                  <div>
                    <span className="font-semibold text-gray-900 dark:text-gray-100">{eventStats.hostedCount}</span>
                    <span className="text-gray-600 dark:text-gray-400 ml-1">Hosted</span>
                  </div>
                  <div>
                    <span className="font-semibold text-gray-900 dark:text-gray-100">{eventStats.attendedCount}</span>
                    <span className="text-gray-600 dark:text-gray-400 ml-1">Attended</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Events Section */}
          <div className="bg-white/30 dark:bg-gray-800/30 backdrop-blur-md rounded-2xl p-8 shadow-sm border border-gray-100/20 dark:border-gray-700/20">
            {userEvents.length > 0 ? (
              /* User's Events */
              <div>
                <h3 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-6">Your Events</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {userEvents.map((event) => (
                    <div
                      key={event.id}
                      className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-2xl shadow-xl border border-gray-200/50 dark:border-gray-800/50 overflow-hidden hover:shadow-2xl hover:translate-y-[-4px] transition-all duration-500 ease-out cursor-pointer group"
                      onClick={() => {
                        haptics.tap();
                        navigate(`/event/${event.id}`);
                      }}
                    >
                      <div className="p-4">
                        <div className="aspect-video relative rounded-lg overflow-hidden mb-4">
                          {event.image_url ? (
                            <img
                              src={event.image_url.startsWith('http')
                                ? event.image_url
                                : getStoragePublicUrl('event-images', event.image_url)}
                              alt={event.title}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                console.error('Event image failed to load:', event.image_url);
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center">
                              <User className="h-12 w-12 text-white" />
                            </div>
                          )}
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">
                          {new Date(event.start_date).toLocaleDateString('en-US', {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit'
                          })}
                        </div>
                        <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-2 line-clamp-2">{event.title}</h3>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center text-xs text-gray-500 dark:text-gray-400">
                            <MapPin className="h-3 w-3 mr-1" />
                            <span className="line-clamp-1">{event.location}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-6 text-center">
                  <Button
                    onClick={() => {
                      haptics.tap();
                      navigate("/create-event");
                    }}
                    className="bg-gray-600 hover:bg-gray-700 dark:bg-gray-700 dark:hover:bg-gray-600 text-white px-6 py-2 rounded-lg shadow-none ring-0 outline-none"
                    style={{
                      boxShadow: 'none',
                      outline: 'none',
                      border: 'none',
                      filter: 'none',
                      textShadow: 'none'
                    }}
                  >
                    Create Another Event
                  </Button>
                </div>
              </div>
            ) : (
              /* Empty State */
              <div className="text-center py-4">
                {/* Calendar Icon */}
                <div className="w-64 h-64 mx-auto mb-4 flex items-center justify-center">
                  {/* Light Mode Icon */}
                  <svg className="w-48 h-48 text-gray-400 dark:hidden" viewBox="0 0 420 380" fill="none">
                    <rect x="80" y="33" width="236" height="236" rx="32" fill="url(#bg-light)"></rect>
                    <path fill="url(#calendar-light)" fillRule="evenodd" clipRule="evenodd" d="M115 57c-6.075 0-11 4.925-11 11s4.925 11 11 11h166c6.075 0 11-4.925 11-11s-4.925-11-11-11zm-10.232 62.58c-.768 1.624-.768 3.722-.768 7.92s0 6.296.768 7.92a8 8 0 0 0 3.812 3.812c1.624.768 3.722.768 7.92.768h33c4.198 0 6.296 0 7.92-.768a8 8 0 0 0 3.812-3.812c.768-1.624.768-3.722.768-7.92s0-6.296-.768-7.92a8 8 0 0 0-3.812-3.812c-1.624-.768-3.722-.768-7.92-.768h-33c-4.198 0-6.296 0-7.92.768a8 8 0 0 0-3.812 3.812M104 198.8c0-4.48 0-6.721.872-8.432a8 8 0 0 1 3.496-3.496c1.711-.872 3.952-.872 8.432-.872h32.4c4.48 0 6.721 0 8.432.872a8 8 0 0 1 3.496 3.496c.872 1.711.872 3.952.872 8.432v33.4c0 4.48 0 6.721-.872 8.432a8 8 0 0 1-3.496 3.496c-1.711.872-3.952.872-8.432.872h-32.4c-4.48 0-6.721 0-8.432-.872a8 8 0 0 1-3.496-3.496C104 238.921 104 236.68 104 232.2zm68.872-100.432C172 100.08 172 102.32 172 106.8v34.4c0 4.48 0 6.721.872 8.432a8 8 0 0 0 3.496 3.496c1.711.872 3.952.872 8.432.872h32.4c4.48 0 6.721 0 8.432-.872a8 8 0 0 0 3.496-3.496c.872-1.711.872-3.952.872-8.432v-34.4c0-4.48 0-6.721-.872-8.432a8 8 0 0 0-3.496-3.496C223.921 94 221.68 94 217.2 94h-32.4c-4.48 0-6.721 0-8.432.872a8 8 0 0 0-3.496 3.496M172 232.5c0-4.198 0-6.296.768-7.92a8 8 0 0 1 3.812-3.812c1.624-.768 3.722-.768 7.92-.768h33c4.198 0 6.296 0 7.92.768a8 8 0 0 1 3.812 3.812c.768 1.624.768 3.722.768 7.92s0 6.296-.768 7.92a8 8 0 0 1-3.812 3.812c-1.624.768-3.722.768-7.92.768h-33c-4.198 0-6.296 0-7.92-.768a8 8 0 0 1-3.812-3.812c-.768-1.624-.768-3.722-.768-7.92m68.872-74.132C240 160.079 240 162.32 240 166.8v29.4c0 4.48 0 6.721.872 8.432a8 8 0 0 0 3.496 3.496c1.711.872 3.952.872 8.432.872h32.4c4.48 0 6.721 0 8.432-.872a8 8 0 0 0 3.496-3.496c.872-1.711.872-3.952.872-8.432v-29.4c0-4.48 0-6.721-.872-8.432a8 8 0 0 0-3.496-3.496C291.921 154 289.68 154 285.2 154h-32.4c-4.48 0-6.721 0-8.432.872a8 8 0 0 0-3.496 3.496"></path>
                    <defs>
                      <linearGradient id="bg-light" x1="198" y1="33" x2="198" y2="269" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#FAFAFA"></stop>
                        <stop offset="1" stopColor="#FFFFFF"></stop>
                      </linearGradient>
                      <linearGradient id="calendar-light" x1="201" y1="57" x2="201" y2="245" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#DEDEDE"></stop>
                        <stop offset="1" stopColor="#F2F2F2"></stop>
                      </linearGradient>
                    </defs>
                  </svg>

                  {/* Dark Mode Icon */}
                  <svg className="w-48 h-48 text-gray-500 hidden dark:block" viewBox="0 0 420 380" fill="none">
                    <rect x="80" y="33" width="236" height="236" rx="32" fill="url(#bg-dark)"></rect>
                    <path fill="url(#calendar-dark)" fillRule="evenodd" clipRule="evenodd" d="M115 57c-6.075 0-11 4.925-11 11s4.925 11 11 11h166c6.075 0 11-4.925 11-11s-4.925-11-11-11zm-10.232 62.58c-.768 1.624-.768 3.722-.768 7.92s0 6.296.768 7.92a8 8 0 0 0 3.812 3.812c1.624.768 3.722.768 7.92.768h33c4.198 0 6.296 0 7.92-.768a8 8 0 0 0 3.812-3.812c.768-1.624.768-3.722.768-7.92s0-6.296-.768-7.92a8 8 0 0 0-3.812-3.812c-1.624-.768-3.722-.768-7.92-.768h-33c-4.198 0-6.296 0-7.92.768a8 8 0 0 0-3.812 3.812M104 198.8c0-4.48 0-6.721.872-8.432a8 8 0 0 1 3.496-3.496c1.711-.872 3.952-.872 8.432-.872h32.4c4.48 0 6.721 0 8.432.872a8 8 0 0 1 3.496 3.496c.872 1.711.872 3.952.872 8.432v33.4c0 4.48 0 6.721-.872 8.432a8 8 0 0 1-3.496 3.496c-1.711.872-3.952.872-8.432.872h-32.4c-4.48 0-6.721 0-8.432-.872a8 8 0 0 1-3.496-3.496C104 238.921 104 236.68 104 232.2zm68.872-100.432C172 100.08 172 102.32 172 106.8v34.4c0 4.48 0 6.721.872 8.432a8 8 0 0 0 3.496 3.496c1.711.872 3.952.872 8.432.872h32.4c4.48 0 6.721 0 8.432-.872a8 8 0 0 0 3.496-3.496c.872-1.711.872-3.952.872-8.432v-34.4c0-4.48 0-6.721-.872-8.432a8 8 0 0 0-3.496-3.496C223.921 94 221.68 94 217.2 94h-32.4c-4.48 0-6.721 0-8.432.872a8 8 0 0 0-3.496 3.496M172 232.5c0-4.198 0-6.296.768-7.92a8 8 0 0 1 3.812-3.812c1.624-.768 3.722-.768 7.92-.768h33c4.198 0 6.296 0 7.92.768a8 8 0 0 1 3.812 3.812c.768 1.624.768 3.722.768 7.92s0 6.296-.768 7.92a8 8 0 0 1-3.812 3.812c-1.624.768-3.722.768-7.92.768h-33c-4.198 0-6.296 0-7.92-.768a8 8 0 0 1-3.812-3.812c-.768-1.624-.768-3.722-.768-7.92m68.872-74.132C240 160.079 240 162.32 240 166.8v29.4c0 4.48 0 6.721.872 8.432a8 8 0 0 0 3.496 3.496c1.711.872 3.952.872 8.432.872h32.4c4.48 0 6.721 0 8.432-.872a8 8 0 0 0 3.496-3.496c.872-1.711.872-3.952.872-8.432v-29.4c0-4.48 0-6.721-.872-8.432a8 8 0 0 0-3.496-3.496C291.921 154 289.68 154 285.2 154h-32.4c-4.48 0-6.721 0-8.432.872a8 8 0 0 0-3.496 3.496"></path>
                    <defs>
                      <linearGradient id="bg-dark" x1="198" y1="33" x2="198" y2="269" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#374151"></stop>
                        <stop offset="1" stopColor="#1F2937"></stop>
                      </linearGradient>
                      <linearGradient id="calendar-dark" x1="201" y1="57" x2="201" y2="245" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#6B7280"></stop>
                        <stop offset="1" stopColor="#9CA3AF"></stop>
                      </linearGradient>
                    </defs>
                  </svg>
                </div>

                <h3 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-2">Nothing Here, Yet</h3>
                <p className="text-gray-600 dark:text-gray-400 mb-6">
                  {profileData?.full_name || user?.email || 'User'} has no public events at this time.
                </p>

                <Button
                  onClick={() => {
                    haptics.tap();
                    navigate("/create-event");
                  }}
                  className="bg-gray-600 hover:bg-gray-700 dark:bg-gray-700 dark:hover:bg-gray-600 text-white px-6 py-2 rounded-lg shadow-none ring-0 outline-none"
                  style={{
                    boxShadow: 'none',
                    outline: 'none',
                    border: 'none',
                    filter: 'none',
                    textShadow: 'none'
                  }}
                >
                  Create Your First Event
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default MyEvents; 