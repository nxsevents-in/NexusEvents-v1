import React, { useState, useEffect, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { supabase } from "@/integrations/supabase/client"
import { useToast } from "@/components/ui/use-toast"
import { Search, MapPin, Calendar, Palette, Briefcase, GraduationCap, Music, Baby, Utensils, Gamepad2, Sparkles, Users, Trophy, Cpu, Plane, X as XIcon, Building2, ArrowRight, Plus, Compass } from "@/lib/icons"
import ShaderGradientStationary from '@/components/ShaderGradientStationary'
import EventTicketView from '@/components/EventTicketView'
import { User as UserType } from "@supabase/supabase-js"
import { getUserInterests } from "@/utils/userInterests"
import { AnnouncementBar } from "@/components/AnnouncementBar"
import { useAnnouncementBar } from "@/hooks/useAnnouncementBar"
import { Loader } from "@/components/ui/loader"
import { EventCard } from "@/components/EventCard"
import { fetchMyNexuses, type Nexus } from "@/utils/nexusRepository"
import { Pressable, Reveal } from "@/components/ui/motion-primitives"
import { motion } from "motion/react"
import { staggerContainer, staggerItem } from "@/lib/motion"

/* eslint-disable @typescript-eslint/no-explicit-any */

function isEventEnded(event: { end_date?: string; start_date?: string }) {
  const now = new Date()
  if (event?.end_date) return new Date(event.end_date) <= now
  if (event?.start_date) return new Date(event.start_date) <= now
  return false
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

// Extract a coarse "city" from a freeform location string: the last
// comma-separated token (e.g. "MG Road, Bengaluru" -> "Bengaluru").
function cityOf(location?: string | null): string | null {
  if (!location || typeof location !== 'string') return null
  const parts = location.split(',').map(p => p.trim()).filter(Boolean)
  if (parts.length === 0) return null
  const city = parts[parts.length - 1]
  // Guard against obviously non-city tails (very long, or online markers).
  if (city.length > 28 || /online|virtual|http/i.test(city)) return null
  return city
}

// Domain of an email, lowercased (e.g. "a@vit.edu" -> "vit.edu").
function emailDomain(email?: string | null): string | null {
  if (!email) return null
  const at = email.lastIndexOf('@')
  if (at < 0) return null
  return email.slice(at + 1).toLowerCase().trim() || null
}

// Common consumer providers are NOT a "campus".
const CONSUMER_DOMAINS = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'outlook.com', 'hotmail.com',
  'icloud.com', 'proton.me', 'protonmail.com', 'live.com', 'aol.com',
])

function Explore() {
  const [user, setUser] = useState<UserType | null>(null)
  const [sessionChecked, setSessionChecked] = useState(false)
  const [events, setEvents] = useState<any[]>([])
  const [recommendedEvents, setRecommendedEvents] = useState<any[]>([])
  const [featuredEvents, setFeaturedEvents] = useState<any[]>([])
  const [userInterests, setUserInterests] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [filteredEvents, setFilteredEvents] = useState<any[]>([])
  const [myNexuses, setMyNexuses] = useState<Nexus[]>([])
  const [isLoadingNexuses, setIsLoadingNexuses] = useState(true)
  const [showTicketModal, setShowTicketModal] = useState(false)
  const [selectedEventForTicket, setSelectedEventForTicket] = useState<any | null>(null)
  const navigate = useNavigate()
  const { toast } = useToast()
  const { config } = useAnnouncementBar()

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
    if (interests.length === 0) { setRecommendedEvents([]); return }
    try {
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('is_public', true)
        .in('category', interests)
        .order('created_at', { ascending: false })
        .limit(8)
      if (error || !data) { setRecommendedEvents([]); return }
      const ids = data.map(e => e.id)
      const counts = await batchAttendeeCounts(ids)
      const withCounts = data.map(e => ({ ...e, attendeeCount: counts[e.id] || 0 }))
      setRecommendedEvents(withCounts.filter(e => !isEventEnded(e)))
    } catch { setRecommendedEvents([]) }
  }

  useEffect(() => {
    if (user) { loadInterests(user.id).then(fetchRecommended) }
  }, [user])

  // ── Search ──

  useEffect(() => {
    if (!searchQuery.trim()) { setFilteredEvents([]); return }
    const q = searchQuery.toLowerCase().trim()
    const matching = events.filter(e => {
      const fields = [e.title, e.location, e.category, e.description].filter(f => f && typeof f === 'string')
      return fields.some(f => f.toLowerCase().includes(q))
    })
    setFilteredEvents(matching.filter(e => e.is_public && !isEventEnded(e)))
  }, [searchQuery, events])

  // ── All Events (for search / popular / cities) ──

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
        const { data, error } = await supabase.from('events').select('*').eq('is_featured', true).order('start_date', { ascending: true }).limit(12)
        if (error || !data) { setFeaturedEvents([]); return }
        const ids = data.map(e => e.id)
        const counts = await batchAttendeeCounts(ids)
        setFeaturedEvents(data.map(e => ({ ...e, attendeeCount: counts[e.id] || 0 })))
      } catch { setFeaturedEvents([]) }
    }
    fetchFeatured()
  }, [])

  // ── My Nexuses ──

  useEffect(() => {
    const load = async () => {
      if (!user) { setMyNexuses([]); setIsLoadingNexuses(false); return }
      try {
        setIsLoadingNexuses(true)
        const rows = await fetchMyNexuses(user.id)
        setMyNexuses(rows.filter(n => n.status === 'active'))
      } catch { setMyNexuses([]) } finally { setIsLoadingNexuses(false) }
    }
    load()
  }, [user])

  // ── Computed sections ──

  const publicEvents = useMemo(() => events.filter(e => e.is_public && !isEventEnded(e)), [events])

  const validRecommended = useMemo(() => recommendedEvents.filter(e => e.title !== DEFAULT_TITLE), [recommendedEvents])
  const validFeatured = useMemo(() => featuredEvents.filter(e => e.title !== DEFAULT_TITLE && !isEventEnded(e)), [featuredEvents])
  const validPopular = useMemo(() => publicEvents.filter(e => e.title !== DEFAULT_TITLE), [publicEvents])

  // "Events for you" — recommendations first, then featured, then popular; deduped.
  const forYouEvents = useMemo(() => {
    const seen = new Set<string>()
    const out: any[] = []
    for (const list of [validRecommended, validFeatured, validPopular]) {
      for (const e of list) {
        if (seen.has(e.id)) continue
        seen.add(e.id)
        out.push(e)
        if (out.length >= 8) return out
      }
    }
    return out
  }, [validRecommended, validFeatured, validPopular])

  // "At your university" — events restricted to the signed-in user's email domain.
  const campusDomain = useMemo(() => {
    const d = emailDomain(user?.email)
    if (!d || CONSUMER_DOMAINS.has(d)) return null
    return d
  }, [user])

  const campusLabel = useMemo(() => {
    if (!campusDomain) return null
    // "vit.edu" -> "Vit", "iith.ac.in" -> "Iith"
    const first = campusDomain.split('.')[0]
    return first.charAt(0).toUpperCase() + first.slice(1)
  }, [campusDomain])

  const campusEvents = useMemo(() => {
    if (!campusDomain) return []
    return publicEvents.filter(e => {
      const suffix = String((e as any).restricted_email_suffix || '').toLowerCase().replace(/^@/, '').trim()
      return suffix && campusDomain.endsWith(suffix)
    }).slice(0, 6)
  }, [publicEvents, campusDomain])

  // City tiles derived from event locations, ranked by event count.
  const cities = useMemo(() => {
    const counts = new Map<string, number>()
    for (const e of publicEvents) {
      const c = cityOf(e.location)
      if (!c) continue
      counts.set(c, (counts.get(c) || 0) + 1)
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, count]) => ({ name, count }))
  }, [publicEvents])

  // ── Helpers ──

  const getAttendeeName = (): string => {
    const meta = (user as any)?.user_metadata || {}
    const composed = meta.given_name && meta.family_name ? `${meta.given_name} ${meta.family_name}` : ''
    return meta.full_name || meta.name || composed || (user?.email ?? 'Guest')
  }

  const isSearching = Boolean(searchQuery.trim())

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
    <div className="min-h-screen w-full bg-[#000000] relative">
      <ShaderGradientStationary opacity={0.4} />
      <AnnouncementBar config={config} page="explore" />

      <div className="pt-safe-mobile pb-16 relative z-10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">

          {/* ─── Header ─── */}
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6 sm:mb-8">
            <div>
              <h1 className="text-[1.75rem] leading-[1.05] sm:text-4xl font-bold text-[#ffffff] tracking-[-0.02em]">Events for you</h1>
              <p className="text-sm text-[#a1a4a5] mt-1.5">Discover what&rsquo;s happening around you and across your communities.</p>
            </div>
            {/* Search: full-width, comfortable 44px touch target on mobile */}
            <div className="relative w-full sm:w-80">
              <label htmlFor="explore-search" className="sr-only">Search events</label>
              <Search weight="bold" className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-[#a1a4a5] pointer-events-none" />
              <Input
                id="explore-search"
                type="search"
                placeholder="Search events, places, categories…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="glass-input h-12 sm:h-11 pl-11 pr-10 w-full text-[#f0f0f0] placeholder:text-[#a1a4a5] text-[15px] sm:text-sm border-0"
              />
              {searchQuery && (
                <Pressable
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 grid h-7 w-7 place-items-center rounded-full text-[#a1a4a5] hover:text-[#f0f0f0]"
                >
                  <XIcon className="w-4 h-4" />
                </Pressable>
              )}
            </div>
          </div>

          {/* ─── Category rail — primary mobile discovery, sits right under search.
                 Horizontal snap scroll with a scroll-edge fade so it reads as
                 floating chrome, not a hard-cut strip. ─── */}
          {!isSearching && (
            <div className="mb-7 -mx-5 sm:-mx-8 lg:-mx-12">
              <div
                className="flex gap-2.5 overflow-x-auto scrollbar-hide snap-x px-5 sm:px-8 lg:px-12 pb-1"
                style={{ maskImage: "linear-gradient(90deg, transparent, #000 20px, #000 calc(100% - 20px), transparent)", WebkitMaskImage: "linear-gradient(90deg, transparent, #000 20px, #000 calc(100% - 20px), transparent)" }}
              >
                {CATEGORIES.map((name) => {
                  const Icon = CATEGORY_ICONS[name]
                  const isInterest = userInterests.includes(name)
                  return (
                    <Pressable
                      key={name}
                      onClick={() => navigate(`/category/${encodeURIComponent(name)}`)}
                      haptic="selection"
                      className={`glass snap-start shrink-0 flex items-center gap-2 rounded-full pl-2.5 pr-3.5 h-10 ${isInterest ? 'text-[#9281f7]' : 'text-[#f0f0f0]'}`}
                    >
                      <span className={`grid place-items-center h-6 w-6 rounded-full ${isInterest ? 'bg-[#9281f7]/15' : 'bg-white/5'}`}>
                        <Icon className="w-[15px] h-[15px]" />
                      </span>
                      <span className="text-[13px] font-medium whitespace-nowrap">{name}</span>
                    </Pressable>
                  )
                })}
              </div>
            </div>
          )}

          {/* ─── Search Results (replaces discover grid while searching) ─── */}
          {isSearching ? (
            <div>
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-[#ffffff]">Search Results</h2>
                <p className="text-sm text-[#a1a4a5]">
                  {filteredEvents.length} event{filteredEvents.length !== 1 ? 's' : ''} for &ldquo;{searchQuery}&rdquo;
                </p>
              </div>
              {filteredEvents.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredEvents.map(event => (
                    <EventCard key={event.id} event={event} />
                  ))}
                </div>
              ) : (
                <div className="glass-raised p-12 text-center">
                  <Calendar className="w-10 h-10 text-[#a1a4a5] mx-auto mb-4" />
                  <p className="text-[#a1a4a5] mb-1">No events match your search</p>
                  <p className="text-xs text-[#a1a4a5]">Try a different title, place, or category</p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-8">

              {/* ─── Events for you (top grid) ─── */}
              {forYouEvents.length > 0 && (
                <section>
                  <motion.div
                    variants={staggerContainer}
                    initial="initial"
                    animate="animate"
                    className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4"
                  >
                    {forYouEvents.map(event => (
                      <motion.div key={event.id} variants={staggerItem}>
                        <EventCard event={event} />
                      </motion.div>
                    ))}
                  </motion.div>
                </section>
              )}

              {/* ─── Two-column: University · Places ─── */}
              <Reveal className="grid grid-cols-1 lg:grid-cols-2 gap-6">

                {/* At your university */}
                <section className="glass-raised p-6 flex flex-col">
                  <div className="flex items-center gap-2.5 mb-1">
                    <div className="w-9 h-9 rounded-full flex items-center justify-center bg-[#9281f7]/15 text-[#9281f7]">
                      <Building2 weight="duotone" className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-[#ffffff] leading-tight">At your university</h2>
                      <p className="text-xs text-[#a1a4a5]">
                        {campusLabel ? `Events for ${campusDomain}` : 'Events at your campus'}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex-1">
                    {!campusDomain ? (
                      <div className="h-full flex flex-col items-center justify-center text-center py-8">
                        <GraduationCap className="w-8 h-8 text-[#a1a4a5] mb-3" />
                        <p className="text-sm text-[#a1a4a5] mb-1">Sign in with your campus email</p>
                        <p className="text-xs text-[#6e727a]">We&rsquo;ll surface events exclusive to your university here.</p>
                      </div>
                    ) : campusEvents.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center py-8">
                        <Calendar className="w-8 h-8 text-[#a1a4a5] mb-3" />
                        <p className="text-sm text-[#a1a4a5] mb-1">No campus events yet</p>
                        <p className="text-xs text-[#6e727a]">Events restricted to {campusDomain} will show up here.</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {campusEvents.map(event => (
                          <Pressable
                            key={event.id}
                            onClick={() => navigate(`/event/${event.id}`)}
                            pressScale={0.98}
                            className="glass-interactive w-full flex items-center gap-3 rounded-xl p-2.5 text-left"
                          >
                            <div className="w-14 h-14 rounded-lg overflow-hidden bg-[#0b0e14] flex items-center justify-center shrink-0">
                              {event.image_url ? (
                                <img
                                  src={event.image_url.startsWith('http') ? event.image_url : supabase.storage.from('event-images').getPublicUrl(event.image_url).data.publicUrl}
                                  alt=""
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <Calendar className="w-5 h-5 text-[#a1a4a5]" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-[#f0f0f0] line-clamp-1">{event.title}</p>
                              <p className="text-xs text-[#a1a4a5] line-clamp-1">
                                {new Date(event.start_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                                {event.location ? ` · ${event.location}` : ''}
                              </p>
                            </div>
                            <ArrowRight className="w-4 h-4 text-[#a1a4a5] shrink-0" />
                          </Pressable>
                        ))}
                      </div>
                    )}
                  </div>
                </section>

                {/* Browse by place */}
                <section className="glass-raised p-6 flex flex-col">
                  <div className="flex items-center gap-2.5 mb-1">
                    <div className="w-9 h-9 rounded-full flex items-center justify-center bg-[#3b9eff]/15 text-[#3b9eff]">
                      <MapPin weight="duotone" className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-[#ffffff] leading-tight">Browse by place</h2>
                      <p className="text-xs text-[#a1a4a5]">Discover events city by city</p>
                    </div>
                  </div>

                  <div className="mt-4 flex-1">
                    {cities.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center py-8">
                        <MapPin className="w-8 h-8 text-[#a1a4a5] mb-3" />
                        <p className="text-sm text-[#a1a4a5]">Cities appear as events are added</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {cities.map(({ name, count }) => (
                          <Pressable
                            key={name}
                            onClick={() => setSearchQuery(name)}
                            className="glass-interactive rounded-xl p-3 text-left aspect-[4/3] flex flex-col justify-between"
                          >
                            <MapPin weight="fill" className="w-4 h-4 text-[#3b9eff]" />
                            <div>
                              <p className="text-sm font-semibold text-[#f0f0f0] line-clamp-1">{name}</p>
                              <p className="text-[11px] text-[#a1a4a5]">{count} event{count !== 1 ? 's' : ''}</p>
                            </div>
                          </Pressable>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              </Reveal>

              {/* ─── Your nexus ─── */}
              <Reveal className="glass-raised p-6">
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full flex items-center justify-center bg-[#3ad389]/15 text-[#3ad389]">
                      <Compass weight="duotone" className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-[#ffffff] leading-tight">Your nexus</h2>
                      <p className="text-xs text-[#a1a4a5]">Communities you&rsquo;re part of</p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    onClick={() => navigate('/nexus/create')}
                    className="text-sm text-[#a1a4a5] hover:text-[#f0f0f0] bg-transparent hover:bg-transparent gap-1.5"
                  >
                    <Plus className="w-4 h-4" /> New
                  </Button>
                </div>

                {isLoadingNexuses ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <Skeleton key={i} className="h-24 w-full rounded-2xl bg-[#292d30]" />
                    ))}
                  </div>
                ) : myNexuses.length === 0 ? (
                  <div className="text-center py-10">
                    <Users weight="duotone" className="w-10 h-10 text-[#a1a4a5] mx-auto mb-4" />
                    <p className="text-[#a1a4a5] mb-1">You haven&rsquo;t joined any communities yet</p>
                    <p className="text-xs text-[#6e727a] mb-4">Create a Nexus to host events and gather your people.</p>
                    <Button variant="liquidGlass" onClick={() => navigate('/nexus/create')} className="gap-1.5">
                      <Plus className="w-4 h-4" /> Create a Nexus
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {myNexuses.map(nexus => (
                      <Pressable
                        key={nexus.id}
                        onClick={() => navigate(`/nexus/${nexus.slug}`)}
                        pressScale={0.98}
                        className="glass-interactive rounded-2xl p-4 text-left flex items-center gap-3"
                      >
                        <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#0b0e14] flex items-center justify-center shrink-0">
                          {nexus.avatarUrl ? (
                            <img src={nexus.avatarUrl} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-lg font-bold text-[#9281f7]">{nexus.name.charAt(0).toUpperCase()}</span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[#f0f0f0] line-clamp-1">{nexus.name}</p>
                          <p className="text-xs text-[#a1a4a5] line-clamp-1">{nexus.description || `@${nexus.slug}`}</p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#a1a4a5] shrink-0" />
                      </Pressable>
                    ))}
                  </div>
                )}
              </Reveal>

            </div>
          )}
        </div>

        {/* Ticket Modal */}
        {showTicketModal && selectedEventForTicket && user && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center glass-backdrop p-4" onClick={() => setShowTicketModal(false)}>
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
