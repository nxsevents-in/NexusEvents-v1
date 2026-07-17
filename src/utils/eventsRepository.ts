import { supabase } from '@/integrations/supabase/client';
import { getUserInterests } from '@/utils/userInterests';

/**
 * The normalized, canonical shape of an event consumed across the app.
 * Derived facts (isVirtual, isFree, attendeeCount) are resolved here so callers
 * never re-derive them. See CONTEXT.md — "Event".
 */
export interface Event {
  id: string;
  title: string;
  startDate: string | null;
  endDate: string | null;
  location: string | null;
  imageUrl: string | null;
  isVirtual: boolean;
  isFree: boolean;
  ticketPrice: number;
  capacity: number | null;
  attendeeCount: number;
  category: string | null;
  isPublic: boolean;
  isFeatured: boolean;
}

/** A raw `events` row as returned by Supabase (loosely typed — the generated Database has no event types). */
type EventRow = Record<string, any>;

/** A person's relationship to an event. See CONTEXT.md — "Role". */
export type Role = 'creator' | 'host' | 'attendee';

/** The id sets a person belongs to, one per source relationship. */
export interface MyEventSources {
  creatorIds: string[];
  hostIds: string[];
  attendeeIds: string[];
}

/**
 * Tag each event with the person's {@link Role}, resolving precedence
 * creator > host > attendee when more than one applies. Ids are compared
 * as trimmed strings to tolerate mixed id types.
 */
export function assignRoles(
  events: Event[],
  sources: MyEventSources,
): Array<Event & { role: Role }> {
  const norm = (ids: string[]) => new Set(ids.map((id) => String(id).trim()));
  const creators = norm(sources.creatorIds);
  const hosts = norm(sources.hostIds);
  const attendees = norm(sources.attendeeIds);

  return events.map((event) => {
    const id = String(event.id).trim();
    const role: Role = creators.has(id)
      ? 'creator'
      : hosts.has(id)
        ? 'host'
        : 'attendee';
    return { ...event, role };
  });
}

// ── Client-touching fetch functions ────────────────────────────────────────
// Thin adapters: run one query shape, fold in attendee counts, normalize.
// Not unit-tested (would require faking the Supabase builder) — the tested
// logic lives in normalizeEvent / assignRoles above. Verified by running the app.

type Client = typeof supabase;

/** Count attendees per event id in a single query. */
export async function attendeeCounts(
  eventIds: string[],
  client: Client = supabase,
): Promise<Record<string, number>> {
  if (eventIds.length === 0) return {};
  const { data, error } = await client
    .from('event_attendees')
    .select('event_id')
    .in('event_id', eventIds);
  if (error) throw error;
  const counts: Record<string, number> = {};
  for (const row of data ?? []) {
    counts[row.event_id] = (counts[row.event_id] || 0) + 1;
  }
  return counts;
}

/** Normalize rows and fold in their attendee counts. */
async function withCounts(rows: EventRow[], client: Client): Promise<Event[]> {
  const counts = await attendeeCounts(rows.map((r) => r.id), client);
  return rows.map((r) => normalizeEvent({ ...r, attendeeCount: counts[r.id] || 0 }));
}

/** Featured events, soonest first. */
export async function fetchFeaturedEvents(client: Client = supabase): Promise<Event[]> {
  const { data, error } = await client
    .from('events')
    .select('*')
    .eq('is_featured', true)
    .order('start_date', { ascending: true })
    .limit(12);
  if (error) throw error;
  return withCounts(data ?? [], client);
}

/** Recent public events — the general search/browse feed. */
export async function fetchAllEvents(client: Client = supabase): Promise<Event[]> {
  const { data, error } = await client
    .from('events')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return withCounts(data ?? [], client);
}

/** Public events in a single category, newest first. */
export async function fetchEventsByCategory(
  category: string,
  client: Client = supabase,
): Promise<Event[]> {
  const { data, error } = await client
    .from('events')
    .select('*')
    .eq('is_public', true)
    .eq('category', category)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return withCounts(data ?? [], client);
}

/** Public events matching the given interest categories. */
export async function fetchEventsByInterests(
  interests: string[],
  client: Client = supabase,
): Promise<Event[]> {
  if (interests.length === 0) return [];
  const { data, error } = await client
    .from('events')
    .select('*')
    .eq('is_public', true)
    .in('category', interests)
    .order('created_at', { ascending: false })
    .limit(6);
  if (error) throw error;
  return withCounts(data ?? [], client);
}

/** Public events recommended from the user's saved interest preferences. */
export async function fetchRecommendedEvents(
  userId: string,
  client: Client = supabase,
): Promise<Event[]> {
  const interests = (await getUserInterests(userId))
    .filter((i) => i.interest_type === 'preference')
    .map((i) => i.interest_value);
  return fetchEventsByInterests(interests, client);
}

/**
 * A person's events: everything they created, host, or attend — deduped and
 * tagged with their {@link Role}. Holds no payment/registration state
 * (see CONTEXT.md — that belongs to the Registration domain).
 */
export async function fetchMyEvents(
  userId: string,
  client: Client = supabase,
): Promise<Array<Event & { role: Role }>> {
  const [created, hosted, attended] = await Promise.all([
    client.from('events').select('id').eq('creator_id', userId),
    client.from('event_hosts').select('event_id').eq('user_id', userId),
    client.from('event_attendees').select('event_id').eq('user_id', userId),
  ]);
  if (created.error) throw created.error;
  if (hosted.error) throw hosted.error;
  if (attended.error) throw attended.error;

  const creatorIds = (created.data ?? []).map((r: any) => String(r.id));
  const hostIds = (hosted.data ?? []).map((r: any) => String(r.event_id));
  const attendeeIds = (attended.data ?? []).map((r: any) => String(r.event_id));

  const allIds = Array.from(new Set([...creatorIds, ...hostIds, ...attendeeIds]));
  if (allIds.length === 0) return [];

  const { data, error } = await client
    .from('events')
    .select('*')
    .in('id', allIds)
    .order('start_date', { ascending: true });
  if (error) throw error;

  const events = await withCounts(data ?? [], client);
  return assignRoles(events, { creatorIds, hostIds, attendeeIds });
}

/**
 * Events hosted under a Nexus, soonest first. Same intent-fetcher shape as the
 * others — one query, fold in attendee counts, normalize. Used by the Nexus
 * manage view's Events tab. (Nexus tables are cast to `any` because the
 * generated Database types don't include them.)
 */
export async function fetchEventsByNexus(
  nexusId: string,
  client: Client = supabase,
): Promise<Event[]> {
  if (!nexusId) return [];
  const { data, error } = await (client as any)
    .from('events')
    .select('*')
    .eq('nexus_id', nexusId)
    .order('start_date', { ascending: true });
  if (error) throw error;
  return withCounts(data ?? [], client);
}

/** An attendee row aggregated across a Nexus's events, tagged with its event. */
export interface NexusAttendee {
  eventId: string;
  userId: string;
  status: string | null;
  ticketId: string | null;
  paymentStatus: string | null;
  createdAt: string | null;
}

/**
 * All attendee rows across every event under a Nexus, keyed by event via
 * `eventId`. Returns raw-ish per-attendee rows (the UI formats/dedupes and joins
 * profiles) rather than counts — mirrors how the attendee table in EventManage
 * consumes event_attendees. Empty when the Nexus has no events.
 */
export async function fetchNexusAttendees(
  nexusId: string,
  client: Client = supabase,
): Promise<NexusAttendee[]> {
  if (!nexusId) return [];

  const eventsRes = await (client as any)
    .from('events')
    .select('id')
    .eq('nexus_id', nexusId);
  if (eventsRes.error) throw eventsRes.error;

  const eventIds: string[] = (eventsRes.data ?? []).map((r: any) => String(r.id));
  if (eventIds.length === 0) return [];

  const { data, error } = await client
    .from('event_attendees')
    .select('event_id, user_id, status, ticket_id, payment_status, created_at')
    .in('event_id', eventIds);
  if (error) throw error;

  return (data ?? []).map((r: any) => ({
    eventId: String(r.event_id),
    userId: String(r.user_id),
    status: r.status ?? null,
    ticketId: r.ticket_id ?? null,
    paymentStatus: r.payment_status ?? null,
    createdAt: r.created_at ?? null,
  }));
}

/**
 * Derive whether an event is free. An explicit `is_free === false` wins;
 * otherwise an event is free only when it has no positive ticket price.
 */
function deriveIsFree(row: EventRow): boolean {
  if (row.is_free === false) return false;
  const price = Number(row.ticket_price) || 0;
  return price <= 0;
}

/** Resolve a stored image path to a public URL. Full URLs pass through untouched. */
export type ImageResolver = (path: string) => string;

const defaultImageResolver: ImageResolver = (path) =>
  supabase.storage.from('event-images').getPublicUrl(path).data.publicUrl;

function resolveImage(row: EventRow, resolve: ImageResolver): string | null {
  const path = row.image_url;
  if (!path) return null;
  if (path.startsWith('http')) return path;
  return resolve(path);
}

/** Map a raw Supabase event row to the normalized {@link Event}. */
export function normalizeEvent(
  row: EventRow,
  resolveImageUrl: ImageResolver = defaultImageResolver,
): Event {
  return {
    id: row.id,
    title: row.title,
    startDate: row.start_date ?? null,
    endDate: row.end_date ?? null,
    location: row.location ?? null,
    imageUrl: resolveImage(row, resolveImageUrl),
    isVirtual: Boolean(row.is_online),
    isFree: deriveIsFree(row),
    ticketPrice: Number(row.ticket_price) || 0,
    capacity: row.capacity ?? null,
    attendeeCount: row.attendeeCount ?? 0,
    category: row.category ?? null,
    isPublic: Boolean(row.is_public),
    isFeatured: Boolean(row.is_featured),
  };
}
