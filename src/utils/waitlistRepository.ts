import { supabase } from '@/integrations/supabase/client';

/**
 * Waitlist for full events (PRD-6). Mirrors the pure-core + thin-client shape of
 * {@link file://./timelineRepository.ts}. All seat allocation is done
 * server-side by SECURITY DEFINER RPCs (see the `20260717030000_add_event_waitlist`
 * migration) so the client never has to reason about capacity races — the pure
 * logic here is only for display (queue rank, offer countdown, gating).
 */
export type WaitlistStatus =
  | 'waiting'
  | 'offered'
  | 'promoted'
  | 'expired'
  | 'cancelled'
  | 'declined';

/** Waitlist mode configured on the event. */
export type WaitlistMode = 'auto' | 'claim';

export interface WaitlistEntry {
  id: string;
  eventId: string;
  userId: string;
  position: number;
  status: WaitlistStatus;
  customFieldResponses: Record<string, unknown> | null;
  paymentStatus: string | null;
  paymentRef: string | null;
  offeredAt: string | null;
  offerExpiresAt: string | null;
  createdAt: string | null;
}

/** A raw `event_waitlist` row as returned by Supabase / the RPCs. */
type WaitlistRow = Record<string, any>;

/** Statuses that still hold a place in (or an offer against) the queue. */
const ACTIVE_STATUSES: WaitlistStatus[] = ['waiting', 'offered'];
/** Statuses a user can re-join from. */
const TERMINAL_STATUSES: WaitlistStatus[] = ['expired', 'cancelled', 'declined'];

const WAITLIST_STATUSES: WaitlistStatus[] = [
  'waiting', 'offered', 'promoted', 'expired', 'cancelled', 'declined',
];

// ── Pure, tested logic ──────────────────────────────────────────────────────

/** Map a raw row to the normalized {@link WaitlistEntry}. */
export function normalizeWaitlistEntry(row: WaitlistRow): WaitlistEntry {
  const status = WAITLIST_STATUSES.includes(row.status)
    ? (row.status as WaitlistStatus)
    : 'waiting';
  return {
    id: row.id,
    eventId: row.event_id,
    userId: row.user_id,
    position: Number(row.position) || 0,
    status,
    customFieldResponses: row.custom_field_responses ?? null,
    paymentStatus: row.payment_status ?? null,
    paymentRef: row.payment_ref ?? null,
    offeredAt: row.offered_at ?? null,
    offerExpiresAt: row.offer_expires_at ?? null,
    createdAt: row.created_at ?? null,
  };
}

const arrival = (e: WaitlistEntry): number =>
  e.createdAt ? new Date(e.createdAt).getTime() : Infinity;

const STATUS_RANK: Record<WaitlistStatus, number> = {
  waiting: 0, offered: 1, promoted: 2, expired: 3, declined: 3, cancelled: 4,
};

/**
 * Order a waitlist for host display: still-queued entries first (by manual
 * position, then arrival), offers next, then terminal states.
 */
export function sortWaitlist(entries: WaitlistEntry[]): WaitlistEntry[] {
  return [...entries].sort((a, b) => {
    if (STATUS_RANK[a.status] !== STATUS_RANK[b.status]) {
      return STATUS_RANK[a.status] - STATUS_RANK[b.status];
    }
    if (a.position !== b.position) return a.position - b.position;
    return arrival(a) - arrival(b);
  });
}

/**
 * The 1-based queue rank of `userId` among still-`waiting` entries, ordered by
 * manual position then arrival. Returns null if the user isn't waiting (e.g.
 * they've been offered/promoted, or aren't on the list).
 */
export function computePosition(
  entries: WaitlistEntry[],
  userId: string,
): number | null {
  const waiting = entries
    .filter((e) => e.status === 'waiting')
    .sort((a, b) => (a.position - b.position) || (arrival(a) - arrival(b)));
  const idx = waiting.findIndex((e) => e.userId === userId);
  return idx === -1 ? null : idx + 1;
}

/**
 * True when an entry is an offer whose claim window has elapsed. Non-offer
 * entries (and offers with no expiry) are never "expired" by this check.
 *
 * @param now epoch milliseconds (e.g. `Date.now()`).
 */
export function isOfferExpired(entry: WaitlistEntry, now: number): boolean {
  if (entry.status !== 'offered' || !entry.offerExpiresAt) return false;
  return new Date(entry.offerExpiresAt).getTime() <= now;
}

/**
 * Whole seconds left to claim an offer, clamped at 0. Returns null when the
 * entry isn't a live offer with an expiry — the UI shows no countdown then.
 */
export function offerSecondsRemaining(
  entry: WaitlistEntry,
  now: number,
): number | null {
  if (entry.status !== 'offered' || !entry.offerExpiresAt) return null;
  const ms = new Date(entry.offerExpiresAt).getTime() - now;
  return Math.max(0, Math.floor(ms / 1000));
}

/**
 * Whether the current user may join the waitlist. Registered users can't, nor
 * can users already holding an active entry (waiting/offered) or already
 * promoted; a terminal entry (cancelled/declined/expired) can be re-joined.
 */
export function canJoinWaitlist(
  entry: WaitlistEntry | null,
  isRegistered: boolean,
): boolean {
  if (isRegistered) return false;
  if (!entry) return true;
  return TERMINAL_STATUSES.includes(entry.status);
}

/** The user's single active entry (waiting/offered), if any. */
export function activeEntryFor(
  entries: WaitlistEntry[],
  userId: string,
): WaitlistEntry | null {
  return (
    entries.find(
      (e) => e.userId === userId && ACTIVE_STATUSES.includes(e.status),
    ) ?? null
  );
}

// ── Client-touching functions ───────────────────────────────────────────────
// Thin adapters (not unit-tested); real logic lives above and in the DB RPCs.
// The generated Supabase types don't include this custom table or these RPCs,
// so we cast the client to `any` (matches src/utils/customFields.ts).

type Client = typeof supabase;

/** Join the queue for a full event (idempotent; returns the active entry). */
export async function joinWaitlist(
  eventId: string,
  customFieldResponses: Record<string, unknown> | null = null,
  client: Client = supabase,
): Promise<WaitlistEntry> {
  const { data, error } = await (client as any).rpc('join_waitlist', {
    p_event_id: eventId,
    p_custom_field_responses: customFieldResponses,
  });
  if (error) throw error;
  return normalizeWaitlistEntry(Array.isArray(data) ? data[0] : data);
}

/** Leave the queue (user cancels their own entry). */
export async function leaveWaitlist(
  entryId: string,
  client: Client = supabase,
): Promise<void> {
  const { error } = await (client as any)
    .from('event_waitlist')
    .update({ status: 'cancelled' })
    .eq('id', entryId);
  if (error) throw error;
}

/** The current user's active entry for an event, or null. */
export async function fetchMyEntry(
  eventId: string,
  userId: string,
  client: Client = supabase,
): Promise<WaitlistEntry | null> {
  const { data, error } = await (client as any)
    .from('event_waitlist')
    .select('*')
    .eq('event_id', eventId)
    .eq('user_id', userId)
    .in('status', ACTIVE_STATUSES)
    .maybeSingle();
  if (error) throw error;
  return data ? normalizeWaitlistEntry(data) : null;
}

/**
 * The current user's live queue rank (1-based) among waiting entries, or null
 * if they aren't waiting. Computed server-side (RLS hides other users' rows).
 */
export async function fetchMyPosition(
  eventId: string,
  client: Client = supabase,
): Promise<number | null> {
  const { data, error } = await (client as any).rpc('my_waitlist_position', {
    p_event_id: eventId,
  });
  if (error) throw error;
  return data == null ? null : Number(data);
}

/** All waitlist entries for an event (host view), normalized and sorted. */
export async function fetchWaitlist(
  eventId: string,
  client: Client = supabase,
): Promise<WaitlistEntry[]> {
  const { data, error } = await (client as any)
    .from('event_waitlist')
    .select('*')
    .eq('event_id', eventId);
  if (error) throw error;
  return sortWaitlist((data ?? []).map(normalizeWaitlistEntry));
}

/** Promote the next waiting entry if a seat is free. Null when none applied. */
export async function promoteFromWaitlist(
  eventId: string,
  client: Client = supabase,
): Promise<WaitlistEntry | null> {
  const { data, error } = await (client as any).rpc('promote_from_waitlist', {
    p_event_id: eventId,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return row ? normalizeWaitlistEntry(row) : null;
}

/** Claim an outstanding offer (claim mode) → becomes a real registration. */
export async function claimOffer(
  entryId: string,
  client: Client = supabase,
): Promise<WaitlistEntry> {
  const { data, error } = await (client as any).rpc('claim_waitlist_offer', {
    p_waitlist_id: entryId,
  });
  if (error) throw error;
  return normalizeWaitlistEntry(Array.isArray(data) ? data[0] : data);
}

/** Expire lapsed offers and re-promote to fill the freed seats. */
export async function expireAndRepromote(
  eventId: string,
  client: Client = supabase,
): Promise<number> {
  const { data, error } = await (client as any).rpc(
    'expire_and_repromote_waitlist',
    { p_event_id: eventId },
  );
  if (error) throw error;
  return Number(data) || 0;
}

/** Host: remove an entry from the queue. */
export async function removeFromWaitlist(
  entryId: string,
  client: Client = supabase,
): Promise<void> {
  const { error } = await (client as any)
    .from('event_waitlist')
    .update({ status: 'cancelled' })
    .eq('id', entryId);
  if (error) throw error;
}

export interface WaitlistConfig {
  waitlistEnabled: boolean;
  waitlistMode: WaitlistMode;
  waitlistClaimWindowMinutes: number | null;
  allowOverCapacity: boolean;
}

/** Host: persist the event's waitlist configuration. */
export async function setWaitlistConfig(
  eventId: string,
  config: WaitlistConfig,
  client: Client = supabase,
): Promise<void> {
  const { error } = await (client as any)
    .from('events')
    .update({
      waitlist_enabled: config.waitlistEnabled,
      waitlist_mode: config.waitlistMode,
      waitlist_claim_window_minutes: config.waitlistClaimWindowMinutes,
      allow_over_capacity: config.allowOverCapacity,
    })
    .eq('id', eventId);
  if (error) throw error;
}

/** The event's waitlist configuration plus its capacity. */
export async function fetchWaitlistConfig(
  eventId: string,
  client: Client = supabase,
): Promise<WaitlistConfig & { capacity: number | null }> {
  const { data, error } = await (client as any)
    .from('events')
    .select('capacity, waitlist_enabled, waitlist_mode, waitlist_claim_window_minutes, allow_over_capacity')
    .eq('id', eventId)
    .single();
  if (error) throw error;
  return {
    capacity: data.capacity ?? null,
    waitlistEnabled: !!data.waitlist_enabled,
    waitlistMode: (data.waitlist_mode as WaitlistMode) ?? 'auto',
    waitlistClaimWindowMinutes: data.waitlist_claim_window_minutes ?? null,
    allowOverCapacity: !!data.allow_over_capacity,
  };
}

/** Current number of registered attendees (each row = one occupied seat). */
export async function fetchAttendeeCount(
  eventId: string,
  client: Client = supabase,
): Promise<number> {
  const { count, error } = await (client as any)
    .from('event_attendees')
    .select('id', { count: 'exact', head: true })
    .eq('event_id', eventId);
  if (error) throw error;
  return count ?? 0;
}

export interface WaitlistUser {
  userId: string;
  fullName: string | null;
  email: string | null;
  avatarUrl: string | null;
}

/** Look up profiles for a set of user ids, keyed by user id (for display). */
export async function fetchWaitlistProfiles(
  userIds: string[],
  client: Client = supabase,
): Promise<Record<string, WaitlistUser>> {
  if (userIds.length === 0) return {};
  const { data, error } = await (client as any)
    .from('profiles')
    .select('user_id, full_name, email, avatar_url')
    .in('user_id', userIds);
  if (error) throw error;
  const map: Record<string, WaitlistUser> = {};
  (data ?? []).forEach((p: any) => {
    map[p.user_id] = {
      userId: p.user_id,
      fullName: p.full_name ?? null,
      email: p.email ?? null,
      avatarUrl: p.avatar_url ?? null,
    };
  });
  return map;
}

/** Find a user by exact email (for the host manual over-capacity add). */
export async function findUserByEmail(
  email: string,
  client: Client = supabase,
): Promise<WaitlistUser | null> {
  const { data, error } = await (client as any)
    .from('profiles')
    .select('user_id, full_name, email, avatar_url')
    .ilike('email', email.trim())
    .maybeSingle();
  if (error) throw error;
  return data
    ? { userId: data.user_id, fullName: data.full_name ?? null, email: data.email ?? null, avatarUrl: data.avatar_url ?? null }
    : null;
}

/**
 * Host escape hatch: register a chosen user beyond `capacity`. The DB gates this
 * on `allow_over_capacity` via RLS + the host's own insert rights; here we just
 * perform the insert (bypassing the queue entirely).
 */
export async function manualOverCapacityAdd(
  eventId: string,
  userId: string,
  client: Client = supabase,
): Promise<void> {
  const { error } = await (client as any)
    .from('event_attendees')
    .insert({ event_id: eventId, user_id: userId, status: 'registered' });
  if (error) throw error;
}
