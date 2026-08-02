import React, { useState, useEffect, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { supabase } from "@/integrations/supabase/client"
import { useToast } from "@/components/ui/use-toast"
import { Search, MapPin, Calendar, Palette, Briefcase, GraduationCap, Music, Baby, Utensils, Gamepad2, Sparkles, Users, Trophy, Cpu, Plane, X as XIcon, Building2, ArrowRight, Plus, Compass } from "@/lib/icons"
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

// Quiet, editorial empty state used inside the "Your world" instrument cells.
function EmptyState({ icon: Icon, title, body }: { icon: React.ComponentType<{ className?: string }>; title: string; body?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      <Icon className="mb-3 h-8 w-8 text-[#a1a4a5]" />
      <p className="text-[13px] text-[#a1a4a5]">{title}</p>
      {body && <p className="mt-1 text-[12px] text-[#6e727a]">{body}</p>}
    </div>
  )
}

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
      <div className="min-h-screen w-full ambient-bg flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-center">
          <Loader size="lg" className="text-[#a1a4a5]" />
          <p className="text-[#a1a4a5] text-[13px]">Loading events…</p>
        </div>
      </div>
    )
  }

  // ── Render ──

  return (
    <div className="min-h-screen w-full ambient-bg relative">
      <AnnouncementBar config={config} page="explore" />

      <div className="pt-safe-mobile pb-24 relative z-10">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8 lg:px-12">

          {/* ─── Masthead: editorial serif title + search, closed by a hairline ─── */}
          <header className="pt-7 sm:pt-12">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.22em] text-[#a1a4a5]">
                  Discover
                </p>
                <h1 className="mt-3 font-domaine font-medium text-white text-[2.35rem] leading-[0.98] tracking-[-0.015em] sm:text-[3.15rem] lg:text-[3.6rem]">
                  Events for you
                </h1>
                <p className="mt-3 max-w-[52ch] text-[15px] leading-6 text-[#a1a4a5]">
                  Find the rooms, workshops, and nights worth showing up for.
                </p>
              </div>

              {/* Search: full-width, comfortable 48px touch target on mobile */}
              <div className="relative w-full shrink-0 sm:w-[20rem]">
                <label htmlFor="explore-search" className="sr-only">Search events</label>
                <Search weight="bold" className="absolute left-4 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-[#a1a4a5] pointer-events-none" />
                <Input
                  id="explore-search"
                  type="search"
                  placeholder="Search events, places, categories…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="glass-input h-12 w-full rounded-[13px] border-0 pl-12 pr-11 text-[15px] text-[#f0f0f0] placeholder:text-[#a1a4a5]"
                />
                {searchQuery && (
                  <Pressable
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 grid h-7 w-7 place-items-center rounded-full text-[#a1a4a5] hover:text-[#f0f0f0]"
                  >
                    <XIcon className="h-4 w-4" />
                  </Pressable>
                )}
              </div>
            </div>
            <div className="mt-6 h-px w-full bg-white/10 sm:mt-8" />
          </header>

          {/* ─── Category rail — full-bleed horizontal snap scroll with edge fade ─── */}
          {!isSearching && (
            <div className="mt-5 -mx-5 sm:-mx-8 lg:-mx-12">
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
                        <Icon className="h-[15px] w-[15px]" />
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
            <div className="pt-8">
              <div className="mb-6 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className="font-domaine text-[26px] font-medium leading-none text-white">Search results</h2>
                <span className="text-[13px] text-[#a1a4a5]">
                  {filteredEvents.length} event{filteredEvents.length !== 1 ? 's' : ''} for &ldquo;{searchQuery}&rdquo;
                </span>
              </div>
              {filteredEvents.length > 0 ? (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredEvents.map(event => (
                    <EventCard key={event.id} event={event} />
                  ))}
                </div>
              ) : (
                <div className="nexus-glass-panel theme-blue rounded-[34px] p-12 text-center">
                  <div className="nexus-glass-content">
                    <Calendar className="mx-auto mb-4 h-10 w-10 text-[#a1a4a5]" />
                    <p className="mb-1 text-[#f0f0f0]">No events match your search</p>
                    <p className="text-[13px] text-[#a1a4a5]">Try a different title, place, or category</p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-8 pt-8 sm:space-y-10">

              {/* ─── Picked for you (discovery grid — cards stay discrete objects) ─── */}
              {forYouEvents.length > 0 && (
                <section>
                  <div className="mb-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h2 className="font-domaine text-[22px] font-medium leading-none text-white sm:text-[26px]">Picked for you</h2>
                    <span className="text-[13px] text-[#a1a4a5]">{forYouEvents.length} events</span>
                  </div>
                  <motion.div
                    variants={staggerContainer}
                    initial="initial"
                    animate="animate"
                    className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4"
                  >
                    {forYouEvents.map(event => (
                      <motion.div key={event.id} variants={staggerItem}>
                        <EventCard event={event} />
                      </motion.div>
                    ))}
                  </motion.div>
                </section>
              )}

              {/* ─── Your world — one hairline-divided instrument (landing ledger DNA) ─── */}
              <Reveal>
                <section className="nexus-glass-panel theme-blue rounded-[34px]">
                  {/* Instrument header */}
                  <div className="nexus-glass-content flex items-center justify-between gap-4 border-b border-white/[0.12] px-5 py-4 sm:px-7 sm:py-5">
                    <div>
                      <h2 className="font-domaine text-[20px] font-medium leading-none text-white sm:text-[22px]">Your world</h2>
                      <p className="mt-1.5 text-[13px] text-[#a1a4a5]">Campus, cities, and the communities you keep</p>
                    </div>
                    <div className="hidden shrink-0 items-center gap-2 rounded-full border border-white/[0.16] bg-black/[0.24] px-3 py-1.5 text-[13px] text-[#f0f0f0] sm:flex">
                      <span className="h-2 w-2 rounded-full bg-[#3ad389]" />
                      Around you
                    </div>
                  </div>

                  {/* Divided cells: hairlines come from gap-px over a light bg */}
                  <div className="nexus-glass-content grid gap-px bg-white/10 lg:grid-cols-12">

                    {/* At your university */}
                    <div className="nexus-glass-cell p-5 sm:p-7 lg:col-span-7">
                      <div className="flex items-center gap-2.5">
                        <div className="grid h-9 w-9 place-items-center rounded-full bg-[#9281f7]/15 text-[#9281f7]">
                          <Building2 weight="duotone" className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="text-[15px] font-semibold leading-tight text-white">At your university</h3>
                          <p className="text-[13px] text-[#a1a4a5]">
                            {campusLabel ? `Events for ${campusDomain}` : 'Events at your campus'}
                          </p>
                        </div>
                      </div>

                      <div className="mt-5">
                        {!campusDomain ? (
                          <EmptyState icon={GraduationCap} title="Sign in with your campus email" body="We’ll surface events exclusive to your university here." />
                        ) : campusEvents.length === 0 ? (
                          <EmptyState icon={Calendar} title="No campus events yet" body={`Events restricted to ${campusDomain} will show up here.`} />
                        ) : (
                          <div className="divide-y divide-white/10">
                            {campusEvents.map(event => (
                              <Pressable
                                key={event.id}
                                onClick={() => navigate(`/event/${event.id}`)}
                                pressScale={0.99}
                                className="flex w-full items-center gap-3 py-3 text-left first:pt-0 last:pb-0"
                              >
                                <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-[13px] bg-[#0b0e14]">
                                  {event.image_url ? (
                                    <img
                                      src={event.image_url.startsWith('http') ? event.image_url : supabase.storage.from('event-images').getPublicUrl(event.image_url).data.publicUrl}
                                      alt=""
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <Calendar className="h-5 w-5 text-[#a1a4a5]" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="line-clamp-1 text-[15px] font-medium text-[#f0f0f0]">{event.title}</p>
                                  <p className="line-clamp-1 text-[13px] text-[#a1a4a5]">
                                    {new Date(event.start_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                                    {event.location ? ` · ${event.location}` : ''}
                                  </p>
                                </div>
                                <ArrowRight className="h-4 w-4 shrink-0 text-[#a1a4a5]" />
                              </Pressable>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Browse by place */}
                    <div className="nexus-glass-cell p-5 sm:p-7 lg:col-span-5">
                      <div className="flex items-center gap-2.5">
                        <div className="grid h-9 w-9 place-items-center rounded-full bg-[#3b9eff]/15 text-[#3b9eff]">
                          <MapPin weight="duotone" className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="text-[15px] font-semibold leading-tight text-white">Browse by place</h3>
                          <p className="text-[13px] text-[#a1a4a5]">Discover events city by city</p>
                        </div>
                      </div>

                      <div className="mt-5">
                        {cities.length === 0 ? (
                          <EmptyState icon={MapPin} title="Cities appear as events are added" />
                        ) : (
                          <div className="grid grid-cols-2 gap-2">
                            {cities.map(({ name, count }) => (
                              <Pressable
                                key={name}
                                onClick={() => setSearchQuery(name)}
                                className="glass-interactive flex aspect-[16/10] flex-col justify-between rounded-[13px] p-3 text-left"
                              >
                                <MapPin weight="fill" className="h-4 w-4 text-[#3b9eff]" />
                                <div>
                                  <p className="line-clamp-1 text-[14px] font-semibold text-[#f0f0f0]">{name}</p>
                                  <p className="text-[11px] text-[#a1a4a5]">{count} event{count !== 1 ? 's' : ''}</p>
                                </div>
                              </Pressable>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Your nexus */}
                    <div className="nexus-glass-cell p-5 sm:p-7 lg:col-span-12">
                      <div className="mb-5 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="grid h-9 w-9 place-items-center rounded-full bg-[#3ad389]/15 text-[#3ad389]">
                            <Compass weight="duotone" className="h-5 w-5" />
                          </div>
                          <div>
                            <h3 className="text-[15px] font-semibold leading-tight text-white">Your nexus</h3>
                            <p className="text-[13px] text-[#a1a4a5]">Communities you’re part of</p>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          onClick={() => navigate('/nexus/create')}
                          className="gap-1.5 bg-transparent text-[13px] text-[#a1a4a5] hover:bg-transparent hover:text-[#f0f0f0]"
                        >
                          <Plus className="h-4 w-4" /> New
                        </Button>
                      </div>

                      {isLoadingNexuses ? (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {Array.from({ length: 3 }).map((_, i) => (
                            <Skeleton key={i} className="h-[76px] w-full rounded-[13px] bg-white/5" />
                          ))}
                        </div>
                      ) : myNexuses.length === 0 ? (
                        <div className="py-8 text-center">
                          <Users weight="duotone" className="mx-auto mb-3 h-9 w-9 text-[#a1a4a5]" />
                          <p className="mb-1 text-[15px] text-[#f0f0f0]">You haven’t joined any communities yet</p>
                          <p className="mb-4 text-[13px] text-[#a1a4a5]">Create a Nexus to host events and gather your people.</p>
                          <Button variant="liquidGlass" onClick={() => navigate('/nexus/create')} className="gap-1.5">
                            <Plus className="h-4 w-4" /> Create a Nexus
                          </Button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {myNexuses.map(nexus => (
                            <Pressable
                              key={nexus.id}
                              onClick={() => navigate(`/nexus/${nexus.slug}`)}
                              pressScale={0.99}
                              className="glass-interactive flex items-center gap-3 rounded-[13px] p-3 text-left"
                            >
                              <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-[12px] bg-[#0b0e14]">
                                {nexus.avatarUrl ? (
                                  <img src={nexus.avatarUrl} alt="" className="h-full w-full object-cover" />
                                ) : (
                                  <span className="text-lg font-bold text-[#9281f7]">{nexus.name.charAt(0).toUpperCase()}</span>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="line-clamp-1 text-[15px] font-semibold text-[#f0f0f0]">{nexus.name}</p>
                                <p className="line-clamp-1 text-[13px] text-[#a1a4a5]">{nexus.description || `@${nexus.slug}`}</p>
                              </div>
                              <ArrowRight className="h-4 w-4 shrink-0 text-[#a1a4a5]" />
                            </Pressable>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </section>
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
