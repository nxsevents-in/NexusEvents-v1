import { useEffect, useMemo, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { Users, Calendar } from "lucide-react"
import type { User as UserType } from "@supabase/supabase-js"
import { supabase } from "@/integrations/supabase/client"
import { Button } from "@/components/ui/button"
import { Loader } from "@/components/ui/loader"
import { useToast } from "@/components/ui/use-toast"
import { EventCard, type EventCardEvent } from "@/components/EventCard"
import ShaderGradientStationary from "@/components/ShaderGradientStationary"
import { useNexus, useMyNexusRole } from "@/hooks/useNexus"
import { joinFreeNexus, anyEmailPassesDomainGate, fetchMyVerifiedEmails, canManageEvents } from "@/utils/nexusRepository"
import { fetchEventsByNexus, type Event } from "@/utils/eventsRepository"
import { DomainVerifyDialog } from "@/components/DomainVerifyDialog"

/**
 * The public front door for a Nexus, routed at /nexus/:slug (see the Nexus
 * Phase 1 plan, Slice 6). Works for logged-out visitors: it shows the Nexus
 * identity and its upcoming public events, and offers a Join CTA that prompts
 * sign-in when the visitor isn't authenticated. Static content only — the page
 * builder is a later PRD.
 */

/**
 * Adapt a normalized (camelCase) {@link Event} to the snake_case shape
 * {@link EventCard} consumes. EventCard predates the Events repository's
 * normalized type, so it still reads raw-row field names.
 */
function toCardEvent(event: Event): EventCardEvent {
  return {
    id: event.id,
    title: event.title,
    image_url: event.imageUrl,
    start_date: event.startDate ?? "",
    end_date: event.endDate,
    location: event.location,
    is_virtual: event.isVirtual,
    is_free: event.isFree,
    ticket_price: event.ticketPrice,
    capacity: event.capacity,
    attendeeCount: event.attendeeCount,
    category: event.category,
  }
}

function NexusPage() {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const { toast } = useToast()
  const { nexus, loading, error } = useNexus(slug)

  const [user, setUser] = useState<UserType | null>(null)
  const [sessionChecked, setSessionChecked] = useState(false)

  const [events, setEvents] = useState<Event[]>([])
  const [eventsLoading, setEventsLoading] = useState(false)

  const [joined, setJoined] = useState(false)
  const [joining, setJoining] = useState(false)

  // Already a member? Reflect it so we don't offer a duplicate Join (→ 409).
  const { role: myRole } = useMyNexusRole(nexus?.id, user?.id)
  useEffect(() => {
    if (myRole) setJoined(true)
  }, [myRole])

  // Verified secondary emails (for domain-gated join) + the verify dialog.
  const [verifiedEmails, setVerifiedEmails] = useState<string[]>([])
  const [verifyOpen, setVerifyOpen] = useState(false)

  // ── Auth (works for both logged-in and logged-out visitors) ──
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser((prev) => (prev?.id === session?.user?.id ? prev : session?.user ?? null))
      setSessionChecked(true)
    })
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser((prev) => (prev?.id === session?.user?.id ? prev : session?.user ?? null))
      setSessionChecked(true)
    })
    return () => subscription.unsubscribe()
  }, [])

  // ── Verified secondary emails (for domain-gated join) ──
  useEffect(() => {
    if (!user) {
      setVerifiedEmails([])
      return
    }
    let active = true
    fetchMyVerifiedEmails(user.id)
      .then((rows) => {
        if (active) setVerifiedEmails(rows)
      })
      .catch(() => {
        if (active) setVerifiedEmails([])
      })
    return () => {
      active = false
    }
  }, [user])

  // ── Upcoming events for this Nexus ──
  useEffect(() => {
    if (!nexus?.id) {
      setEvents([])
      return
    }
    let active = true
    setEventsLoading(true)
    fetchEventsByNexus(nexus.id)
      .then((list) => {
        if (active) setEvents(list)
      })
      .catch(() => {
        if (active) setEvents([])
      })
      .finally(() => {
        if (active) setEventsLoading(false)
      })
    return () => {
      active = false
    }
  }, [nexus?.id])

  const upcomingEvents = useMemo(() => {
    const now = Date.now()
    return events.filter((e) => {
      const ref = e.endDate ?? e.startDate
      if (!ref) return true
      return new Date(ref).getTime() >= now
    })
  }, [events])

  const isFree = nexus?.membershipType === "free"

  // Every email that can satisfy the gate: the login email + verified ones.
  const gateEmails = useMemo(
    () => [user?.email, ...verifiedEmails],
    [user?.email, verifiedEmails],
  )

  // A signed-in user is blocked when the Nexus has a gate none of their emails
  // satisfy — but they can verify an eligible address to get in.
  const gateBlocks = useMemo(
    () =>
      !joined &&
      !!user &&
      !!nexus &&
      !anyEmailPassesDomainGate(gateEmails, nexus.gateEmailDomains),
    [joined, user, nexus, gateEmails],
  )

  const handleJoin = async () => {
    if (!nexus) return
    // Logged out → route to sign-in and come back to this page.
    if (!user) {
      const here = `/nexus/${nexus.slug}`
      navigate(`/auth?redirectTo=${encodeURIComponent(here)}`)
      return
    }
    // Gated and no eligible email yet → open the verification flow instead.
    if (gateBlocks) {
      setVerifyOpen(true)
      return
    }
    try {
      setJoining(true)
      await joinFreeNexus(nexus.id, user.id, { emails: gateEmails, domains: nexus.gateEmailDomains })
      setJoined(true)
      toast({ title: "Joined", description: `You're now a member of ${nexus.name}.` })
    } catch (err) {
      handleJoinError(err)
    } finally {
      setJoining(false)
    }
  }

  // After a successful verification, add the address and immediately join.
  const handleVerified = async (verifiedEmail: string) => {
    if (!nexus || !user) return
    const nextEmails = [...gateEmails, verifiedEmail]
    setVerifiedEmails((prev) => (prev.includes(verifiedEmail) ? prev : [...prev, verifiedEmail]))
    try {
      setJoining(true)
      await joinFreeNexus(nexus.id, user.id, { emails: nextEmails, domains: nexus.gateEmailDomains })
      setJoined(true)
      toast({ title: "Joined", description: `You're now a member of ${nexus.name}.` })
    } catch (err) {
      handleJoinError(err)
    } finally {
      setJoining(false)
    }
  }

  // A duplicate insert (unique nexus_id+user_id) means they're already in.
  const handleJoinError = (err: unknown) => {
    const code = (err as { code?: string })?.code
    const status = (err as { status?: number })?.status
    if (code === "23505" || status === 409) {
      setJoined(true)
      toast({ title: "Already a member", description: `You're already part of ${nexus?.name}.` })
      return
    }
    const message = err instanceof Error ? err.message : "Please try again."
    toast({ title: "Couldn't join", description: message, variant: "destructive" })
  }

  // ── Loading ──
  if (loading || !sessionChecked) {
    return (
      <div className="min-h-screen w-full bg-[#000000] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-center">
          <Loader size="lg" className="text-[#a1a4a5]" />
          <p className="text-[#a1a4a5] text-sm">Loading community...</p>
        </div>
      </div>
    )
  }

  // ── Not found (null from a public read — hidden/missing Nexus for this visitor) ──
  if (error || !nexus) {
    return (
      <div className="min-h-screen w-full bg-[#000000] flex items-center justify-center px-8">
        <div className="flex flex-col items-center gap-4 text-center max-w-md">
          <Users className="w-12 h-12 text-[#a1a4a5]" />
          <h1 className="text-2xl font-bold text-[#ffffff]">Nexus not found</h1>
          <p className="text-sm text-[#a1a4a5]">
            This community doesn&rsquo;t exist or isn&rsquo;t publicly available.
          </p>
          <Button variant="liquidGlass" onClick={() => navigate("/explore")} className="mt-2">
            Explore events
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen w-full bg-[#000000]">
      <ShaderGradientStationary opacity={0.4} />

      <div className="pb-16 relative z-10">
        {/* ─── Identity header ─── */}
        <div className="relative">
          {/* Banner */}
          <div className="h-40 sm:h-56 w-full bg-[#0b0e14] overflow-hidden">
            {nexus.bannerUrl ? (
              <img src={nexus.bannerUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#0b0e14] to-[#000000]" />
            )}
          </div>

          <div className="max-w-5xl mx-auto px-8 lg:px-12">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4 -mt-12 sm:-mt-14">
              {/* Avatar */}
              <div className="w-24 h-24 rounded-[16px] overflow-hidden shrink-0 bg-[#0b0e14] border border-[#292d30] flex items-center justify-center">
                {nexus.avatarUrl ? (
                  <img src={nexus.avatarUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  <Users className="w-10 h-10 text-[#a1a4a5]" />
                )}
              </div>

              {/* Name + Join CTA */}
              <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-1">
                <div className="min-w-0">
                  <h1 className="text-2xl sm:text-3xl font-bold text-[#ffffff] truncate">{nexus.name}</h1>
                </div>

                <div className="shrink-0 flex flex-col items-stretch sm:items-end gap-1.5">
                  {canManageEvents(myRole) && (
                    <Button
                      variant="liquidGlass"
                      onClick={() => navigate(`/nexus/${nexus.slug}/manage`)}
                    >
                      Manage
                    </Button>
                  )}
                  {isFree ? (
                    <>
                      <Button
                        variant="liquidGlass"
                        onClick={handleJoin}
                        disabled={joined || joining}
                      >
                        {joined
                          ? "Joined"
                          : joining
                            ? "Joining..."
                            : gateBlocks
                              ? `Verify ${nexus.gateEmailDomains.join(", ")} email`
                              : "Join"}
                      </Button>
                      {gateBlocks && (
                        <p className="text-xs text-[#a1a4a5] max-w-[16rem] text-left sm:text-right">
                          Restricted to {nexus.gateEmailDomains.join(", ")} emails. Verify an eligible
                          address to join — it doesn&rsquo;t have to be your login email.
                        </p>
                      )}
                    </>
                  ) : (
                    <Button variant="liquidGlass" disabled>
                      Membership — coming soon
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {nexus.description && (
              <p className="text-sm text-[#a1a4a5] mt-4 max-w-2xl whitespace-pre-line">
                {nexus.description}
              </p>
            )}
          </div>
        </div>

        {/* ─── Upcoming events ─── */}
        <div className="max-w-5xl mx-auto px-8 lg:px-12 mt-12">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-[#ffffff]">Upcoming events</h2>
            <p className="text-sm text-[#a1a4a5]">Events hosted by {nexus.name}</p>
          </div>

          {eventsLoading ? (
            <div className="flex items-center gap-3 text-[#a1a4a5] py-12">
              <Loader size="md" className="text-[#a1a4a5]" />
              <span className="text-sm">Loading events...</span>
            </div>
          ) : upcomingEvents.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {upcomingEvents.map((event) => (
                <EventCard key={event.id} event={toCardEvent(event)} />
              ))}
            </div>
          ) : (
            <div className="text-center py-12 border border-[#292d30] rounded-[16px]">
              <Calendar className="w-10 h-10 text-[#a1a4a5] mx-auto mb-4" />
              <p className="text-[#a1a4a5] mb-1">No upcoming events</p>
              <p className="text-xs text-[#a1a4a5]">Check back soon for new events from this community</p>
            </div>
          )}
        </div>
      </div>

      {nexus && (
        <DomainVerifyDialog
          open={verifyOpen}
          onOpenChange={setVerifyOpen}
          gateDomains={nexus.gateEmailDomains}
          onVerified={handleVerified}
        />
      )}
    </div>
  )
}

export default NexusPage
