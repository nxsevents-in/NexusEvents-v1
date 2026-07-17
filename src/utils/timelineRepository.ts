import { supabase } from '@/integrations/supabase/client';

/**
 * A normalized run-of-show segment for an event (PRD-5). Mirrors the
 * pure-core + thin-client shape of {@link file://./eventsRepository.ts}.
 */
export type SegmentType = 'session' | 'break' | 'speaker' | 'other';

/** Client-derived live state of a segment relative to `now`. */
export type SegmentState = 'past' | 'live' | 'upcoming';

export interface TimelineItem {
  id: string;
  eventId: string;
  title: string;
  description: string | null;
  speakerName: string | null;
  speakerAvatarUrl: string | null;
  /** Absolute ISO start; null = unscheduled/TBD (no live treatment). */
  startTime: string | null;
  endTime: string | null;
  displayOrder: number;
  segmentType: SegmentType;
}

/** A raw `event_timeline_items` row as returned by Supabase. */
type TimelineRow = Record<string, any>;

const SEGMENT_TYPES: SegmentType[] = ['session', 'break', 'speaker', 'other'];

// ── Pure, tested logic ──────────────────────────────────────────────────────

/** Map a raw row to the normalized {@link TimelineItem}. */
export function normalizeTimelineItem(row: TimelineRow): TimelineItem {
  const segmentType = SEGMENT_TYPES.includes(row.segment_type)
    ? (row.segment_type as SegmentType)
    : 'session';
  return {
    id: row.id,
    eventId: row.event_id,
    title: row.title,
    description: row.description ?? null,
    speakerName: row.speaker_name ?? null,
    speakerAvatarUrl: row.speaker_avatar_url ?? null,
    startTime: row.start_time ?? null,
    endTime: row.end_time ?? null,
    displayOrder: Number(row.display_order) || 0,
    segmentType,
  };
}

/**
 * Order segments by manual `displayOrder`, breaking ties by `startTime`
 * (nulls last, since unscheduled items have no natural position).
 */
export function sortTimeline(items: TimelineItem[]): TimelineItem[] {
  return [...items].sort((a, b) => {
    if (a.displayOrder !== b.displayOrder) return a.displayOrder - b.displayOrder;
    const at = a.startTime ? new Date(a.startTime).getTime() : Infinity;
    const bt = b.startTime ? new Date(b.startTime).getTime() : Infinity;
    return at - bt;
  });
}

const ms = (iso: string | null): number | null =>
  iso ? new Date(iso).getTime() : null;

/**
 * Derive a segment's live state from the current time. `nextItem` supplies a
 * fallback end when the segment has no explicit `endTime` (the next segment's
 * start bounds this one). Unscheduled segments (null `startTime`) are always
 * `upcoming` — they get no live/past treatment (PRD-5 FR-6).
 *
 * @param now epoch milliseconds (e.g. `Date.now()`).
 */
export function deriveSegmentState(
  item: TimelineItem,
  now: number,
  nextItem?: TimelineItem | null,
): SegmentState {
  const start = ms(item.startTime);
  if (start === null) return 'upcoming';
  if (now < start) return 'upcoming';
  const end = ms(item.endTime) ?? ms(nextItem?.startTime ?? null);
  if (end !== null && now >= end) return 'past';
  return 'live';
}

/** A day-bucket of segments; `dayKey` is a `YYYY-MM-DD` local date or 'unscheduled'. */
export interface TimelineDayGroup {
  dayKey: string;
  items: TimelineItem[];
}

const localDayKey = (iso: string): string => {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

/**
 * Group a sorted timeline by calendar day for multi-day events (PRD-5 FR-5).
 * Scheduled days come first in date order; unscheduled items bucket last.
 */
export function groupByDay(items: TimelineItem[]): TimelineDayGroup[] {
  const sorted = sortTimeline(items);
  const groups = new Map<string, TimelineItem[]>();
  for (const item of sorted) {
    const key = item.startTime ? localDayKey(item.startTime) : 'unscheduled';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(item);
  }
  return Array.from(groups.entries())
    .sort(([a], [b]) => {
      if (a === 'unscheduled') return 1;
      if (b === 'unscheduled') return -1;
      return a < b ? -1 : a > b ? 1 : 0;
    })
    .map(([dayKey, groupItems]) => ({ dayKey, items: groupItems }));
}

// ── Client-touching functions ───────────────────────────────────────────────
// Thin adapters (not unit-tested); the real logic lives above. Verified by
// running the app. See eventsRepository.ts for this convention.

type Client = typeof supabase;

/** Editable fields of a segment (id/event_id supplied separately on write). */
export type TimelineItemInput = Omit<TimelineItem, 'id' | 'eventId'>;

const toRow = (eventId: string, input: TimelineItemInput) => ({
  event_id: eventId,
  title: input.title,
  description: input.description,
  speaker_name: input.speakerName,
  speaker_avatar_url: input.speakerAvatarUrl,
  start_time: input.startTime,
  end_time: input.endTime,
  display_order: input.displayOrder,
  segment_type: input.segmentType,
});

/** All segments for an event, normalized and sorted. */
export async function fetchTimeline(
  eventId: string,
  client: Client = supabase,
): Promise<TimelineItem[]> {
  // The generated Supabase types don't include this custom table; cast the
  // client to `any` for writes/reads here (matches src/utils/customFields.ts).
  const { data, error } = await (client as any)
    .from('event_timeline_items')
    .select('*')
    .eq('event_id', eventId);
  if (error) throw error;
  return sortTimeline((data ?? []).map(normalizeTimelineItem));
}

/** Insert (no id) or update (id given) a single segment. */
export async function upsertTimelineItem(
  eventId: string,
  input: TimelineItemInput,
  id: string | null,
  client: Client = supabase,
): Promise<TimelineItem> {
  const row = toRow(eventId, input);
  const table = (client as any).from('event_timeline_items');
  const query = id ? table.update(row).eq('id', id) : table.insert(row);
  const { data, error } = await query.select().single();
  if (error) throw error;
  return normalizeTimelineItem(data);
}

/** Persist a new manual order: writes each item's `display_order` by index. */
export async function reorderTimeline(
  orderedIds: string[],
  client: Client = supabase,
): Promise<void> {
  await Promise.all(
    orderedIds.map((id, index) =>
      (client as any)
        .from('event_timeline_items')
        .update({ display_order: index })
        .eq('id', id)
        .then(({ error }: { error: unknown }) => {
          if (error) throw error;
        }),
    ),
  );
}

export async function deleteTimelineItem(
  id: string,
  client: Client = supabase,
): Promise<void> {
  const { error } = await (client as any).from('event_timeline_items').delete().eq('id', id);
  if (error) throw error;
}
