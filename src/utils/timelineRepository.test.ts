import { describe, it, expect } from 'vitest';
import {
  normalizeTimelineItem,
  deriveSegmentState,
  sortTimeline,
  groupByDay,
  type TimelineItem,
} from '@/utils/timelineRepository';

const item = (over: Partial<TimelineItem> = {}): TimelineItem => ({
  id: 'i',
  eventId: 'e',
  title: 'Segment',
  description: null,
  speakerName: null,
  speakerAvatarUrl: null,
  startTime: null,
  endTime: null,
  displayOrder: 0,
  segmentType: 'session',
  ...over,
});

describe('normalizeTimelineItem', () => {
  it('maps snake_case columns to the normalized shape', () => {
    const t = normalizeTimelineItem({
      id: '1',
      event_id: 'e1',
      title: 'Keynote',
      speaker_name: 'Ada',
      start_time: '2026-07-17T10:00:00Z',
      display_order: 3,
      segment_type: 'speaker',
    });
    expect(t).toMatchObject({
      id: '1',
      eventId: 'e1',
      title: 'Keynote',
      speakerName: 'Ada',
      startTime: '2026-07-17T10:00:00Z',
      displayOrder: 3,
      segmentType: 'speaker',
    });
    expect(t.description).toBeNull();
  });

  it('falls back to session for an unknown segment_type', () => {
    expect(normalizeTimelineItem({ id: '1', title: 'x', segment_type: 'bogus' }).segmentType).toBe(
      'session',
    );
  });
});

describe('deriveSegmentState', () => {
  const t0 = Date.parse('2026-07-17T10:00:00Z');
  const t1 = Date.parse('2026-07-17T11:00:00Z');
  const seg = item({ startTime: '2026-07-17T10:00:00Z', endTime: '2026-07-17T11:00:00Z' });

  it('is upcoming before its start', () => {
    expect(deriveSegmentState(seg, t0 - 1)).toBe('upcoming');
  });

  it('is live at exactly its start time (inclusive)', () => {
    expect(deriveSegmentState(seg, t0)).toBe('live');
  });

  it('is live between start and end', () => {
    expect(deriveSegmentState(seg, t0 + 60_000)).toBe('live');
  });

  it('is past at exactly its end time (exclusive)', () => {
    expect(deriveSegmentState(seg, t1)).toBe('past');
  });

  it('uses the next item start as the end when endTime is null', () => {
    const open = item({ startTime: '2026-07-17T10:00:00Z', endTime: null });
    const next = item({ startTime: '2026-07-17T11:00:00Z' });
    expect(deriveSegmentState(open, t1 - 1, next)).toBe('live');
    expect(deriveSegmentState(open, t1, next)).toBe('past');
  });

  it('stays live once started when there is no end and no next item', () => {
    const open = item({ startTime: '2026-07-17T10:00:00Z', endTime: null });
    expect(deriveSegmentState(open, t1 + 999_999)).toBe('live');
  });

  it('treats an unscheduled (null start) segment as upcoming, never live/past', () => {
    const tbd = item({ startTime: null });
    expect(deriveSegmentState(tbd, t1)).toBe('upcoming');
  });
});

describe('sortTimeline', () => {
  it('orders by displayOrder, then by startTime with nulls last', () => {
    const a = item({ id: 'a', displayOrder: 1, startTime: '2026-07-17T12:00:00Z' });
    const b = item({ id: 'b', displayOrder: 0, startTime: null });
    const c = item({ id: 'c', displayOrder: 0, startTime: '2026-07-17T09:00:00Z' });
    expect(sortTimeline([a, b, c]).map((x) => x.id)).toEqual(['c', 'b', 'a']);
  });
});

describe('groupByDay', () => {
  it('buckets by calendar day in date order with unscheduled last', () => {
    const day1 = item({ id: 'd1', startTime: '2026-07-17T10:00:00' });
    const day2 = item({ id: 'd2', startTime: '2026-07-18T10:00:00' });
    const tbd = item({ id: 'tbd', startTime: null });
    const groups = groupByDay([day2, tbd, day1]);
    expect(groups.map((g) => g.dayKey)).toEqual(['2026-07-17', '2026-07-18', 'unscheduled']);
    expect(groups[0].items.map((i) => i.id)).toEqual(['d1']);
    expect(groups[2].items.map((i) => i.id)).toEqual(['tbd']);
  });
});
