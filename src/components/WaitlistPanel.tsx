import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { NotificationService } from "@/utils/notificationService";
import { Clock, Users, CheckCircle2, X, Loader2 } from "lucide-react";
import {
  fetchMyEntry,
  fetchMyPosition,
  joinWaitlist,
  leaveWaitlist,
  claimOffer,
  expireAndRepromote,
  offerSecondsRemaining,
  type WaitlistEntry,
  type WaitlistMode,
} from "@/utils/waitlistRepository";

interface WaitlistPanelProps {
  eventId: string;
  /** Current auth user id, or null when signed out. */
  userId: string | null;
  waitlistEnabled: boolean;
  waitlistMode: WaitlistMode;
  /** Called after the user is registered off the waitlist (auto or claim). */
  onPromoted: () => void;
}

const mmss = (secs: number): string => {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
};

/**
 * Attendee-facing waitlist control (PRD-6) shown in the "Event Full" slot of
 * EventDetails. Falls back to the original "contact the host" message when the
 * event has no waitlist, so full events without one look exactly as before.
 * Styled to the EventDetails dark palette (#0b0e14 / #ffffff / #a1a4a5 / #292d30).
 */
export const WaitlistPanel = ({
  eventId,
  userId,
  waitlistEnabled,
  waitlistMode,
  onPromoted,
}: WaitlistPanelProps) => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [entry, setEntry] = useState<WaitlistEntry | null>(null);
  const [position, setPosition] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const promotedFiredRef = useRef(false);
  const expiredFiredRef = useRef(false);

  const refresh = useMemo(
    () => async () => {
      if (!userId) {
        setEntry(null);
        setPosition(null);
        return;
      }
      const mine = await fetchMyEntry(eventId, userId);
      setEntry(mine);
      setPosition(mine?.status === "waiting" ? await fetchMyPosition(eventId) : null);
    },
    [eventId, userId],
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    refresh()
      .catch((err) => console.error("Failed to load waitlist entry", err))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refresh]);

  // Realtime: the user's own waitlist row flips to offered/promoted when a seat
  // frees (RLS lets them see their own row), so refetch on any change.
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`waitlist-${eventId}-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "event_waitlist",
          filter: `event_id=eq.${eventId}`,
        },
        () => { refresh().catch(() => {}); },
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [eventId, userId, refresh]);

  // 1s tick only while an offer is live, to drive the claim countdown.
  const isOffered = entry?.status === "offered";
  useEffect(() => {
    if (!isOffered) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [isOffered]);

  // Fire the parent's promotion refresh once when we become registered.
  useEffect(() => {
    if (entry?.status === "promoted" && !promotedFiredRef.current) {
      promotedFiredRef.current = true;
      onPromoted();
    }
    if (entry?.status !== "promoted") promotedFiredRef.current = false;
  }, [entry?.status, onPromoted]);

  const secondsLeft = entry ? offerSecondsRemaining(entry, now) : null;

  // When an offer's countdown hits 0, clean up server-side and refetch.
  useEffect(() => {
    if (isOffered && secondsLeft === 0 && !busy && !expiredFiredRef.current) {
      expiredFiredRef.current = true;
      if (userId) NotificationService.notifyWaitlistOfferExpired(eventId, userId).catch(() => {});
      expireAndRepromote(eventId)
        .then(() => refresh())
        .catch((err) => console.error("Failed to expire offer", err));
    }
    if (!isOffered) expiredFiredRef.current = false;
  }, [isOffered, secondsLeft, busy, eventId, userId, refresh]);

  const handleJoin = async () => {
    if (!userId) {
      navigate(`/auth?redirectTo=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    setBusy(true);
    try {
      const joined = await joinWaitlist(eventId);
      await refresh();
      NotificationService.notifyWaitlistJoined(eventId, userId, joined.position).catch(() => {});
      toast({ title: "You're on the waitlist", description: "We'll let you know if a spot opens up." });
    } catch (err: any) {
      toast({ title: "Couldn't join waitlist", description: err?.message ?? "Please try again.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    if (!entry) return;
    setBusy(true);
    try {
      await leaveWaitlist(entry.id);
      await refresh();
      toast({ title: "Left the waitlist" });
    } catch (err: any) {
      toast({ title: "Couldn't leave waitlist", description: err?.message ?? "Please try again.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const handleClaim = async () => {
    if (!entry) return;
    setBusy(true);
    try {
      await claimOffer(entry.id);
      await refresh();
      if (userId) NotificationService.notifyWaitlistPromoted(eventId, userId).catch(() => {});
      toast({ title: "Spot claimed!", description: "You're registered for this event." });
      onPromoted();
    } catch (err: any) {
      toast({ title: "Couldn't claim spot", description: err?.message ?? "This offer may have expired.", variant: "destructive" });
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const shellClass = "text-center py-4";

  if (loading) {
    return (
      <div className={shellClass}>
        <Loader2 className="w-5 h-5 text-[#a1a4a5] animate-spin mx-auto" />
      </div>
    );
  }

  // No waitlist configured → preserve the original full-event message.
  if (!waitlistEnabled) {
    return (
      <div className={shellClass}>
        <div className="w-12 h-12 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto mb-3">
          <X className="w-6 h-6 text-red-600 dark:text-red-400" />
        </div>
        <h4 className="text-lg font-semibold text-[#ffffff] mb-2">Event Full</h4>
        <p className="text-[#a1a4a5] mb-4">
          This event has reached its maximum capacity. No more registrations are being accepted.
        </p>
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3">
          <p className="text-sm text-red-800 dark:text-red-200">
            <strong>Note:</strong> You can still contact the host to inquire about waitlist options.
          </p>
        </div>
      </div>
    );
  }

  // Claim-mode offer outstanding.
  if (entry?.status === "offered") {
    const expired = secondsLeft === 0;
    return (
      <div className={shellClass}>
        <div className="w-12 h-12 bg-[#3b9eff]/15 rounded-full flex items-center justify-center mx-auto mb-3">
          <Clock className="w-6 h-6 text-[#3b9eff]" />
        </div>
        <h4 className="text-lg font-semibold text-[#ffffff] mb-1">A spot opened up!</h4>
        <p className="text-[#a1a4a5] mb-4">
          {expired
            ? "This offer has expired. Refreshing your place…"
            : <>Claim it within <span className="font-semibold text-[#ffffff]">{mmss(secondsLeft ?? 0)}</span> before it passes to the next person.</>}
        </p>
        <Button
          onClick={handleClaim}
          disabled={busy || expired}
          className="w-full bg-[#3b9eff] hover:bg-[#3b9eff]/90 text-[#000000]"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Claim my spot"}
        </Button>
      </div>
    );
  }

  // On the queue, waiting.
  if (entry?.status === "waiting") {
    return (
      <div className={shellClass}>
        <div className="w-12 h-12 bg-[#292d30] rounded-full flex items-center justify-center mx-auto mb-3">
          <Users className="w-6 h-6 text-[#a1a4a5]" />
        </div>
        <h4 className="text-lg font-semibold text-[#ffffff] mb-1">You're on the waitlist</h4>
        <p className="text-[#a1a4a5] mb-1">
          {position ? <>You're <span className="font-semibold text-[#ffffff]">#{position}</span> in line.</> : "We'll notify you if a spot opens up."}
        </p>
        <p className="text-xs text-[#a1a4a5] mb-4">
          {waitlistMode === "claim"
            ? "If a seat frees, you'll get a limited-time offer to claim it."
            : "If a seat frees, you'll be registered automatically."}
        </p>
        <Button
          onClick={handleLeave}
          disabled={busy}
          variant="outline"
          className="w-full border-[#292d30] text-[#ffffff] hover:bg-[#292d30]"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Leave waitlist"}
        </Button>
      </div>
    );
  }

  // Just registered off the waitlist.
  if (entry?.status === "promoted") {
    return (
      <div className={shellClass}>
        <div className="w-12 h-12 bg-green-500/15 rounded-full flex items-center justify-center mx-auto mb-3">
          <CheckCircle2 className="w-6 h-6 text-green-500" />
        </div>
        <h4 className="text-lg font-semibold text-[#ffffff] mb-2">You're in!</h4>
        <p className="text-[#a1a4a5]">You've been registered from the waitlist.</p>
      </div>
    );
  }

  // Full, no active entry → offer to join.
  return (
    <div className={shellClass}>
      <div className="w-12 h-12 bg-[#292d30] rounded-full flex items-center justify-center mx-auto mb-3">
        <Users className="w-6 h-6 text-[#a1a4a5]" />
      </div>
      <h4 className="text-lg font-semibold text-[#ffffff] mb-2">Event Full</h4>
      <p className="text-[#a1a4a5] mb-4">
        This event is at capacity — but you can join the waitlist and grab a spot if one opens up.
      </p>
      <Button
        onClick={handleJoin}
        disabled={busy}
        className="w-full bg-[#3b9eff] hover:bg-[#3b9eff]/90 text-[#000000]"
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : userId ? "Join Waitlist" : "Sign in to join waitlist"}
      </Button>
    </div>
  );
};

export default WaitlistPanel;
