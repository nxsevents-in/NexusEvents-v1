import React, { useState, useEffect, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { supabase } from "@/integrations/supabase/client"
import { useToast } from "@/components/ui/use-toast"
import { Search, MapPin, Monitor, Calendar, Palette, Briefcase, GraduationCap, Music, Baby, Utensils, Gamepad2, Sparkles, Users, Trophy, Cpu, Plane, List, Grid3X3, X as XIcon } from "lucide-react"
import ShaderGradientStationary from '@/components/ShaderGradientStationary'
import EventTicketView from '@/components/EventTicketView'
import { User as UserType } from "@supabase/supabase-js"
import { getUserInterests } from "@/utils/userInterests"
import { AnnouncementBar } from "@/components/AnnouncementBar"
import { useAnnouncementBar } from "@/hooks/useAnnouncementBar"
import { Loader } from "@/components/ui/loader"
import { EventCard, type EventCardEvent } from "@/components/EventCard"

/* eslint-disable @typescript-eslint/no-explicit-any */

function isEventEnded(event: { end_date?: string; start_date?: string }) {
  const now = new Date()
  if (event?.end_date) return new Date(event.end_date) <= now
  if (event?.start_date) return new Date(event.start_date) <= now
  return false
}

function isHappeningNow(event: { start_date: string; end_date?: string }) {
  const now = new Date()
  const start = new Date(event.start_date)
  const end = event.end_date ? new Date(event.end_date) : start
  const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000)
  return (start <= now && start >= twoHoursAgo) || (now >= start && now <= end)
}

function isStartingSoon(event: { start_date: string }) {
  const now = new Date()
  const start = new Date(event.start_date)
  const twoHours = new Date(now.getTime() + 2 * 60 * 60 * 1000)
  return start > now && start <= twoHours
}

async function batchAttendeeCounts(eventIds: string[]): Promise<Record<string, number>> {
  if (eventIds.length === 0) return {}
  const { data, error } = await supabase
    .from('event_attendees')
    .select('event_id')
    .in('event_id', eventIds)
  if (error || !data) return {}
  const counts: Record<string, number> = {}
  for (const row of data) {
    counts[row.event_id] = (counts[row.event_id] || 0) + 1
  }
  return counts
}

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  "Arts and Culture": Palette,
  "Business": Briefcase,
  "Education": GraduationCap,
  "Entertainment": Music,
  "Family and Kids": Baby,
  "Food and Drink": Utensils,
  "Hobbies and Interest": Gamepad2,
  "Lifestyle and Fashion": Sparkles,
  "Social Gatherings": Users,
  "Sports and Recreation": Trophy,
  "Technology": Cpu,
  "Travel": Plane,
}

const CATEGORIES = Object.keys(CATEGORY_ICONS)

const DEFAULT_TITLE = "New event"

type MobileLayout = 'list' | 'grid'

function Explore() {
  const [user, setUser] = useState<UserType | null>(null)
  const [sessionChecked, setSessionChecked] = useState(false)
  const [events, setEvents] = useState<any[]>([])
  const [myEvents, setMyEvents] = useState<any[]>([])
  const [recommendedEvents, setRecommendedEvents] = useState<any[]>([])
  const [featuredEvents, setFeaturedEvents] = useState<any[]>([])
  const [isLoadingFeatured, setIsLoadingFeatured] = useState(true)
  const [userInterests, setUserInterests] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingMyEvents, setIsLoadingMyEvents] = useState(true)
  const [isLoadingRecommended, setIsLoadingRecommended] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [filteredEvents, setFilteredEvents] = useState<any[]>([])
  const [mobileLayout, setMobileLayout] = useState<MobileLayout>('list')
  const [showTicketModal, setShowTicketModal] = useState(false)
  const [selectedEventForTicket, setSelectedEventForTicket] = useState<any | null>(null)
  const [featuredSectionTitle, setFeaturedSectionTitle] = useState('Featured Events')
  const [featuredSectionSubtitle, setFeaturedSectionSubtitle] = useState('Hand-picked events for you')
  const navigate = useNavigate()
  const { toast } = useToast()
  const { config } = useAnnouncementBar()

  useEffect(() => {
    const saved = localStorage.getItem('nexus-mobile-layout')
    if (saved === 'list' || saved === 'grid') setMobileLayout(saved)
  }, [])

  const handleLayoutChange = (layout: MobileLayout) => {
    setMobileLayout(layout)
    localStorage.setItem('nexus-mobile-layout', layout)
  }

  // ── Auth ──

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(prev => (prev?.id === session?.user?.id ? prev : session?.user ?? null))
      setSessionChecked(true)
    })
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(prev => (prev?.id === session?.user?.id ? prev : session?.user ?? null))
      setSessionChecked(true)
    })
    return () => subscription.unsubscribe()
  }, [])

  // ── Interests & Recommended ──

  const loadInterests = async (userId: string) => {
    try {
      const interests = await getUserInterests(userId)
      const values = interests.filter(i => i.interest_type === 'preference').map(i => i.interest_value)
      setUserInterests(values)
      return values
    } catch { return [] }
  }

  const fetchRecommended = async (interests: string[]) => {
    if (interests.length === 0) { setRecommendedEvents([]); setIsLoadingRecommended(false); return }
    try {
      setIsLoadingRecommended(true)
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('is_public', true)
        .in('category', interests)
        .order('created_at', { ascending: false })
        .limit(6)
      if (error || !data) { setRecommendedEvents([]); return }
      const ids = data.map(e => e.id)
      const counts = await batchAttendeeCounts(ids)
      const withCounts = data.map(e => ({ ...e, attendeeCount: counts[e.id] || 0 }))
      setRecommendedEvents(withCounts.filter(e => !isEventEnded(e)))
    } catch { setRecommendedEvents([]) } finally { setIsLoadingRecommended(false) }
  }

  useEffect(() => {
    if (user) { loadInterests(user.id).then(fetchRecommended) }
  }, [user])

  // ── Search ──

  useEffect(() => {
    if (!searchQuery.trim()) {
      const publicEvents = events.filter(e => e.is_public && !isEventEnded(e)).slice(0, 6)
      setFilteredEvents(publicEvents)
      return
    }
    const q = searchQuery.toLowerCase().trim()
    const matching = events.filter(e => {
      const fields = [e.title, e.location, e.category, e.description].filter(f => f && typeof f === 'string')
      return fields.some(f => f.toLowerCase().includes(q))
    })
    setFilteredEvents(matching.filter(e => e.is_public && !isEventEnded(e)))
  }, [searchQuery, events])

  // ── All Events (for search / popular) ──

  useEffect(() => {
    const fetchAll = async () => {
      try {
        if (events.length === 0) setIsLoading(true)
        const { data, error } = await supabase.from('events').select('*').order('created_at', { ascending: false }).limit(50)
        if (error) {
          toast({ title: "Error", description: `Failed to load events: ${error.message}`, variant: "destructive" })
          return
        }
        if (!data) { setEvents([]); return }
        const ids = data.map(e => e.id)
        const counts = await batchAttendeeCounts(ids)
        setEvents(data.map(e => ({ ...e, attendeeCount: counts[e.id] || 0 })))
      } catch (err: any) {
        toast({ title: "Error", description: `Failed to load events: ${err.message || 'Unknown error'}`, variant: "destructive" })
      } finally { setIsLoading(false) }
    }
    fetchAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast])

  // ── Featured ──

  useEffect(() => {
    const fetchFeatured = async () => {
      try {
        if (featuredEvents.length === 0) setIsLoadingFeatured(true)
        const { data, error } = await supabase.from('events').select('*').eq('is_featured', true).order('start_date', { ascending: true }).limit(12)
        if (error || !data) { setFeaturedEvents([]); return }
        const ids = data.map(e => e.id)
        const counts = await batchAttendeeCounts(ids)
        setFeaturedEvents(data.map(e => ({ ...e, attendeeCount: counts[e.id] || 0 })))
      } catch { setFeaturedEvents([]) } finally { setIsLoadingFeatured(false) }
    }
    fetchFeatured()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Featured section label ──

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase.from('site_settings').select('key, value').in('key', ['featured_section_title', 'featured_section_subtitle', 'featured_section_icon'])
      if (!data) return
      data.forEach((row: { key: string; value: string }) => {
        if (row.key === 'featured_section_title' && row.value) setFeaturedSectionTitle(row.value)
        if (row.key === 'featured_section_subtitle') setFeaturedSectionSubtitle(row.value || 'Hand-picked events for you')
      })
    }
    load()
  }, [])

  // ── My Events ──

  useEffect(() => {
    const fetchMyEvents = async () => {
      if (!user) { setMyEvents([]); setIsLoadingMyEvents(false); return }
      try {
        setIsLoadingMyEvents(true)
        const [rsvp, host, creator] = await Promise.all([
          supabase.from('event_attendees').select('event_id').eq('user_id', user.id),
          (supabase as any).from('event_hosts').select('event_id').eq('user_id', user.id),
          supabase.from('events').select('id').eq('creator_id', user.id),
        ])
        const rsvpIds = rsvp.data?.map(r => r.event_id) || []
        const hostIds = host.data?.map((h: any) => h.event_id) || []
        const creatorIds = creator.data?.map(c => c.id) || []
        const allIds = [...new Set([...rsvpIds, ...hostIds, ...creatorIds])]
        if (allIds.length === 0) { setMyEvents([]); return }
        const { data: eventsData, error: eventsError } = await supabase
          .from('events').select('*').in('id', allIds).order('start_date', { ascending: true })
        if (eventsError || !eventsData) { setMyEvents([]); return }

        const withRoles = eventsData.map(event => {
          const eid = String(event.id).trim()
          const uid = String(user.id).trim()
          const isC = String(event.creator_id).trim() === uid
          const isH = hostIds.map(i => String(i).trim()).includes(eid)
          const isA = rsvpIds.map(i => String(i).trim()).includes(eid)
          return { ...event, role: isC ? 'creator' : isH ? 'host' : isA ? 'attending' : 'attending' }
        })

        const ids = withRoles.map(e => e.id)
        const counts = await batchAttendeeCounts(ids)

        const withPayments = await Promise.all(withRoles.map(async (event) => {
          let paymentStatus: string | null = null
          try {
            const { data: pa } = await supabase
              .from('event_attendees').select('payment_status').eq('event_id', event.id).eq('user_id', user.id).maybeSingle()
            if (pa) paymentStatus = pa.payment_status || null
          } catch {}
          return { ...event, attendeeCount: counts[event.id] || 0, myPaymentStatus: paymentStatus }
        }))

        const now = new Date()
        setMyEvents(withPayments.filter(e => {
          const end = e.end_date ? new Date(e.end_date) : new Date(e.start_date)
          return end > now
        }))
      } catch { setMyEvents([]) } finally { setIsLoadingMyEvents(false) }
    }
    fetchMyEvents()
  }, [user])

  // ── Computed sections ──

  const happeningNowEvents = useMemo(() => {
    return myEvents.filter(e => {
      if (!(!isEventEnded(e) && (isHappeningNow(e) || isStartingSoon(e)))) return false
      if (e.role !== 'attending') return false
      const paid = (e.is_free === false) || ((e.ticket_price || 0) > 0)
      if (paid) return e.myPaymentStatus === 'verified'
      return true
    }).slice(0, 6)
  }, [myEvents])

  const publicEvents = useMemo(() => {
    return events.filter(e => e.is_public && !isEventEnded(e))
  }, [events])

  const validFeatured = useMemo(() => {
    return featuredEvents.filter(e => e.title !== DEFAULT_TITLE)
  }, [featuredEvents])

  const validRecommended = useMemo(() => {
    return recommendedEvents.filter(e => e.title !== DEFAULT_TITLE)
  }, [recommendedEvents])

  const validPopular = useMemo(() => {
    return publicEvents.filter(e => e.title !== DEFAULT_TITLE).slice(0, 6)
  }, [publicEvents])

  const validMyEvents = useMemo(() => {
    return myEvents.filter(e => e.title !== DEFAULT_TITLE)
  }, [myEvents])

  // ── Online link helper ──

  const getOnlineLink = (ev: any): string | null => {
    let raw = (ev?.online_link || ev?.online_event_link || ev?.meeting_link || ev?.link || (ev?.is_hybrid ? ev?.online_link : null) || '').toString().trim()
    if (raw && !/^(https?:\/\/|www\.)/i.test(raw) && !/\./.test(raw)) raw = ''
    if (!raw) return null
    return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
  }

  const getAttendeeName = (): string => {
    const meta = (user as any)?.user_metadata || {}
    const composed = meta.given_name && meta.family_name ? `${meta.given_name} ${meta.family_name}` : ''
    return meta.full_name || meta.name || composed || (user?.email ?? 'Guest')
  }

  // ── Loading state ──

  if (!sessionChecked || isLoading) {
    return (
      <div className="min-h-screen w-full bg-[#000000] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-center">
          <Loader size="lg" className="text-[#a1a4a5]" />
          <p className="text-[#a1a4a5] text-sm">Loading events...</p>
        </div>
      </div>
    )
  }

  // ── Render ──

  return (
    <div className="min-h-screen w-full bg-[#000000]">
      <ShaderGradientStationary opacity={0.4} />
      <AnnouncementBar config={config} page="explore" />

      <div className="pt-safe-mobile pb-8 relative z-10">
        <div className="max-w-7xl mx-auto px-8 lg:px-12">
          {/* Title */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-[#ffffff] mb-2">Discover Events</h1>
            <p className="text-sm text-[#a1a4a5]">Explore popular events near you, browse by category, or check out some of the great community calendars.</p>
          </div>

          {/* Search */}
          <div className="mb-8">
            <div className="flex items-center gap-3">
              <div className="relative flex-1 max-w-md">
                <label htmlFor="explore-search" className="sr-only">Search events</label>
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#a1a4a5]" />
                <Input
                  id="explore-search"
                  type="search"
                  placeholder="Search by title, location, or category..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 pr-4 py-2 sm:py-3 bg-[#000000] border border-[#292d30] rounded-[6px] text-[#f0f0f0] placeholder:text-[#a1a4a5] text-sm sm:text-base"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#a1a4a5] hover:text-[#f0f0f0]"
                  >
                    <XIcon className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Mobile layout toggle */}
              <div className="md:hidden">
                <div className="bg-[#0b0e14] rounded-[6px] p-0.5 flex" role="group" aria-label="View layout">
                  <button
                    onClick={() => handleLayoutChange('list')}
                    aria-label="Switch to list view"
                    aria-pressed={mobileLayout === 'list'}
                    className={`px-3 py-2 rounded-[4px] text-sm font-medium transition-colors ${
                      mobileLayout === 'list'
                        ? 'bg-[#000000] text-[#f0f0f0] border border-[#292d30]'
                        : 'text-[#a1a4a5] hover:text-[#f0f0f0]'
                    }`}
                  >
                    <List className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleLayoutChange('grid')}
                    aria-label="Switch to grid view"
                    aria-pressed={mobileLayout === 'grid'}
                    className={`px-3 py-2 rounded-[4px] text-sm font-medium transition-colors ${
                      mobileLayout === 'grid'
                        ? 'bg-[#000000] text-[#f0f0f0] border border-[#292d30]'
                        : 'text-[#a1a4a5] hover:text-[#f0f0f0]'
                    }`}
                  >
                    <Grid3X3 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
            {searchQuery && (
              <p className="text-sm text-[#a1a4a5] mt-2">
                Found {filteredEvents.length} event{filteredEvents.length !== 1 ? 's' : ''} for &ldquo;{searchQuery}&rdquo;
              </p>
            )}
          </div>

          {/* ─── Featured ─── */}
          {!searchQuery && (isLoadingFeatured || validFeatured.length > 0) && (
            <div className="mb-12">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-[#ffffff]">{featuredSectionTitle}</h2>
                <p className="text-sm text-[#a1a4a5]">{featuredSectionSubtitle}</p>
              </div>
              {isLoadingFeatured ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="bg-[#000000] border border-[#292d30] rounded-[16px] overflow-hidden">
                      <Skeleton className="aspect-video w-full rounded-none" />
                      <div className="p-4">
                        <Skeleton className="h-4 w-1/2 mb-2" />
                        <Skeleton className="h-5 w-3/4 mb-2" />
                        <Skeleton className="h-4 w-2/3" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {validFeatured.map(event => (
                    <EventCard key={event.id} event={event} mobileLayout={mobileLayout} />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ─── Happening Now ─── */}
          {!searchQuery && happeningNowEvents.length > 0 && (
            <div className="mb-12">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-[#ffffff]">Happening Now</h2>
                <p className="text-sm text-[#a1a4a5]">Events happening now or starting soon</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {happeningNowEvents.map(event => {
                  const happening = isHappeningNow(event)
                  const onlineUrl = getOnlineLink(event)
                  const isOnline = Boolean(event.is_virtual || event.is_online || onlineUrl)

                  return (
                    <div
                      key={event.id}
                      className="bg-[#000000] border border-[#292d30] rounded-[16px] overflow-hidden hover:border-[#ffffff]/20 transition-colors duration-200 cursor-pointer"
                      onClick={() => navigate(`/event/${event.id}`)}
                    >
                      <div className="p-4">
                        <div className="aspect-video rounded-[6px] overflow-hidden mb-3 bg-[#0b0e14] flex items-center justify-center">
                          {event.image_url ? (
                            <img
                              src={event.image_url.startsWith('http') ? event.image_url : supabase.storage.from('event-images').getPublicUrl(event.image_url).data.publicUrl}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Calendar className="w-8 h-8 text-[#a1a4a5]" />
                          )}
                        </div>
                        <div className="text-xs text-[#a1a4a5] mb-1">
                          {(() => {
                            const start = new Date(event.start_date)
                            const end = event.end_date ? new Date(event.end_date) : null
                            const datePart = start.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
                            const timePart = start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                            const endTime = end ? end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null
                            return `${datePart}, ${timePart}${endTime ? ` \u2013 ${endTime}` : ''}`
                          })()}
                        </div>
                        <h3 className="font-semibold text-[#f0f0f0] text-base line-clamp-2 mb-2">{event.title}</h3>
                        <div className="flex items-center text-xs text-[#a1a4a5] mb-3">
                          <MapPin className="w-3 h-3 mr-1 shrink-0" />
                          <span className="line-clamp-1">{event.location}</span>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={(e) => { e.stopPropagation(); setSelectedEventForTicket(event); setShowTicketModal(true) }}
                            className="flex-1 bg-[#000000] border border-[#292d30] text-[#f0f0f0] text-sm font-medium py-2 px-3 rounded-[6px] hover:border-[#ffffff]/40 transition-colors"
                          >
                            View Ticket
                          </button>
                          {isOnline ? (
                            <button
                              onClick={(e) => { e.stopPropagation(); const url = getOnlineLink(event); if (url) window.open(url, '_blank', 'noopener') }}
                              className="bg-[#3b9eff] hover:bg-[#3b9eff]/90 text-[#000000] text-sm font-medium py-2 px-3 rounded-[6px] transition-colors"
                            >
                              Join
                            </button>
                          ) : (
                            <button
                              onClick={(e) => { e.stopPropagation(); if (event.location) window.open(`https://maps.google.com/?q=${encodeURIComponent(event.location)}`, '_blank') }}
                              className="bg-[#3b9eff] hover:bg-[#3b9eff]/90 text-[#000000] text-sm font-medium py-2 px-3 rounded-[6px] transition-colors"
                            >
                              Directions
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* ─── My Events ─── */}
          {!searchQuery && (isLoadingMyEvents || validMyEvents.length > 0) && (
            <div className="mb-12">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-[#ffffff]">My Events</h2>
                  <p className="text-sm text-[#a1a4a5]">Events you&rsquo;re attending or hosting</p>
                </div>
                <Button
                  onClick={() => navigate('/my-events')}
                  variant="ghost"
                  className="text-sm text-[#a1a4a5] hover:text-[#f0f0f0] bg-transparent hover:bg-transparent"
                >
                  View All &rarr;
                </Button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {isLoadingMyEvents ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="bg-[#000000] border border-[#292d30] rounded-[16px] overflow-hidden">
                      <Skeleton className="aspect-video w-full rounded-none" />
                      <div className="p-4">
                        <Skeleton className="h-4 w-1/2 mb-2" />
                        <Skeleton className="h-5 w-3/4 mb-2" />
                        <Skeleton className="h-4 w-2/3" />
                      </div>
                    </div>
                  ))
                ) : validMyEvents.length > 0 ? (
                  validMyEvents.slice(0, 3).map(event => (
                    <EventCard key={event.id} event={event} mobileLayout={mobileLayout} />
                  ))
                ) : (
                  <div className="col-span-full text-center py-12">
                    <Calendar className="w-10 h-10 text-[#a1a4a5] mx-auto mb-4" />
                    <p className="text-[#a1a4a5] mb-1">No upcoming events</p>
                    <p className="text-xs text-[#a1a4a5]">Events you attend or host will appear here</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ─── Recommended ─── */}
          {userInterests.length > 0 && !searchQuery && (isLoadingRecommended || validRecommended.length > 0) && (
            <div className="mb-12">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-[#ffffff]">Events You Might Like</h2>
                <p className="text-sm text-[#a1a4a5]">Based on your interests</p>
              </div>
              {isLoadingRecommended ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="bg-[#000000] border border-[#292d30] rounded-[16px] overflow-hidden">
                      <Skeleton className="aspect-video w-full rounded-none" />
                      <div className="p-4">
                        <Skeleton className="h-4 w-1/2 mb-2" />
                        <Skeleton className="h-5 w-3/4 mb-2" />
                        <Skeleton className="h-4 w-2/3" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : validRecommended.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {validRecommended.map(event => (
                    <EventCard key={event.id} event={event} mobileLayout={mobileLayout} />
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <Calendar className="w-10 h-10 text-[#a1a4a5] mx-auto mb-4" />
                  <p className="text-[#a1a4a5] mb-1">No events found for your interests</p>
                  <p className="text-xs text-[#a1a4a5]">Try browsing by category or check back later</p>
                </div>
              )}
            </div>
          )}

          {/* ─── Popular Events ─── */}
          {(isLoading || validPopular.length > 0 || !!searchQuery) && (
            <div className="mb-12">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-[#ffffff]">
                    {searchQuery ? "Search Results" : "Popular Events"}
                  </h2>
                  <p className="text-sm text-[#a1a4a5]">
                    {searchQuery ? `${filteredEvents.length} events found` : ""}
                  </p>
                </div>
                {!searchQuery && (
                  <Button
                    variant="ghost"
                    className="text-sm text-[#a1a4a5] hover:text-[#f0f0f0] bg-transparent hover:bg-transparent"
                    onClick={() => navigate('/popular')}
                  >
                    View All &rarr;
                  </Button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {isLoading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="bg-[#000000] border border-[#292d30] rounded-[16px] overflow-hidden">
                      <Skeleton className="aspect-video w-full rounded-none" />
                      <div className="p-4">
                        <Skeleton className="h-4 w-1/2 mb-2" />
                        <Skeleton className="h-5 w-3/4 mb-2" />
                        <Skeleton className="h-4 w-2/3" />
                      </div>
                    </div>
                  ))
                ) : validPopular.length === 0 && !searchQuery ? (
                  <div className="col-span-full text-center py-12">
                    <Calendar className="w-10 h-10 text-[#a1a4a5] mx-auto mb-4" />
                    <p className="text-[#a1a4a5] mb-2">No popular events yet</p>
                    <p className="text-xs text-[#a1a4a5]">Check back soon for new events</p>
                    <Button
                      variant="liquidGlass"
                      onClick={() => navigate('/create-event')}
                      className="mt-4"
                    >
                      Create Event
                    </Button>
                  </div>
                ) : (
                  (searchQuery ? filteredEvents : validPopular).map(event => (
                    <EventCard key={event.id} event={event} mobileLayout={mobileLayout} />
                  ))
                )}
              </div>
            </div>
          )}

          {/* ─── Browse by Interests ─── */}
          {!searchQuery && (
            <div className="mb-12">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-[#ffffff]">Browse by Interests</h2>
                <p className="text-sm text-[#a1a4a5]">Explore events in your favorite categories</p>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide snap-x snap-mandatory -mx-8 px-8 lg:-mx-12 lg:px-12">
                {CATEGORIES.map((name) => {
                  const Icon = CATEGORY_ICONS[name]
                  const isInterest = userInterests.includes(name)

                  return (
                    <div
                      key={name}
                      onClick={() => navigate(`/category/${encodeURIComponent(name)}`)}
                      className="snap-start shrink-0 w-[140px] bg-[#000000] border border-[#292d30] rounded-[16px] p-4 text-center cursor-pointer hover:border-[#ffffff]/20 transition-colors duration-200"
                    >
                      <div className={`w-10 h-10 flex items-center justify-center mx-auto mb-3 rounded-[6px] ${isInterest ? 'bg-[#9281f7]/10' : ''} text-[#9281f7]`}>
                        <Icon className="w-6 h-6" />
                      </div>
                      <h3 className="text-sm text-[#f0f0f0]">{name}</h3>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* Ticket Modal */}
        {showTicketModal && selectedEventForTicket && user && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#000000]/60 p-4" onClick={() => setShowTicketModal(false)}>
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
  )
}

export default Explore
