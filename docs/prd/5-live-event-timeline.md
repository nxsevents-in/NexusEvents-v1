# PRD-5 — Live Event Timeline (Agenda / Run-of-Show)

**Status:** Draft · **Date:** 2026-07-17 · **Related:** EventDetails page, PRD-6 (waitlist)

## 1. Summary

Give an event a structured **timeline** — an ordered list of segments (talks, speakers, breaks, sessions) with times — and surface it on the event page. While the event is running, the timeline is **live**: the segment happening *now* is highlighted, past segments are dimmed, and upcoming ones show a countdown. It answers "what's on right now, who's next?" for attendees and gives hosts a run-of-show to publish.

## 2. Problem

Today an event is a single block with one `start_date`/`end_date`, a title, and a description (`EventDetails.tsx`). There is no way to express *what happens inside* the event — speaker order, session times, breaks. Attendees at a multi-session event (conference, workshop, fest) can't see the flow; hosts paste the agenda into the free-text description, which is unstructured, not time-aware, and never "live."

## 3. Goals

- A host can build an ordered **timeline** of segments for their event (title, time, optional speaker/description).
- Attendees see the timeline on the event page, rendered as a vertical time-ordered list.
- During the event the timeline is **live**: current segment highlighted, past dimmed, "up next" indicated — updating without a page reload.
- Timeline is optional per event; events without one look exactly as they do today.

## 4. Non-goals

- Personal per-attendee schedules / multi-track "pick your own sessions" (single shared track in MVP).
- Live streaming, video, or real-time chat per segment.
- Speaker profiles as first-class entities (a speaker is just text on a segment in MVP; link to a full speaker directory later).
- Editing the timeline *during* the event by non-hosts, or attendee-submitted items.
- Push notifications on segment change (Phase 2 — reuses the notifications system).

## 5. Data — `event_timeline_items` (new)

| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid PK | |
| `event_id` | uuid → events | cascade delete with event |
| `title` | text | e.g. "Keynote", "Lunch break" |
| `description` | text null | optional detail |
| `speaker_name` | text null | free text in MVP |
| `speaker_avatar_url` | text null | optional; reuse `ProfileImage` fallback |
| `start_time` | timestamptz null | absolute; null = "unscheduled / TBD" |
| `end_time` | timestamptz null | optional; used to detect "now" and duration |
| `display_order` | int | manual ordering; ties broken by `start_time` |
| `segment_type` | text | `session` \| `break` \| `speaker` \| `other` (drives icon/styling) |
| `created_at` | timestamptz | |

- **RLS:** readable by anyone who can read the parent event; writable only by the event creator/hosts (mirror the `event_custom_fields` policies — see that migration for the pattern).
- Ordering convention matches `event_custom_fields.display_order` already used in `EventDetails.tsx`.

## 6. Live-state model (client-derived)

No new server state — "live" is derived on the client from `now` vs each item's `start_time`/`end_time`, reusing the existing time helpers in `EventDetails.tsx` (`isEventLive`, `getTimeUntilEvent`, `isEventOver`).

Per item, at render time:
- **past** — `end_time` (or next item's `start_time`) is before `now`. Dimmed, check icon.
- **live** — `now` is within `[start_time, end_time)`. Highlighted (accent border/pulse), "LIVE" badge.
- **upcoming** — `start_time` is after `now`. Normal; the next-up item shows a countdown via `getTimeUntilEvent`-style formatting.

A single `setInterval` (e.g. every 30s) re-evaluates state so the highlight advances without a reload. Only runs while `isEventLive()` is true.

## 7. Flows

1. **Host builds timeline** → event manage screen → new **Timeline** tab → add/reorder segments (title, time, speaker, type). Drag-to-reorder reuses `@dnd-kit` (already a dependency, used in `CustomFieldsManager.tsx`).
2. **Attendee views** → event page shows a **Timeline** section (below description) when the event has ≥1 item. Vertical list, time-labelled, grouped by day for multi-day events (multi-day check-ins already exist — mirror that day-grouping).
3. **During the event** → the section auto-scrolls/anchors to the live segment; a compact "Now / Up next" strip can appear near the top of the page when `isEventLive()`.

## 8. Requirements

- **FR-1** Host can create, edit, reorder, and delete timeline segments for events they own/host.
- **FR-2** Segments render on the event page in time order (`display_order`, then `start_time`), only when the event has at least one.
- **FR-3** While the event is live, exactly one segment is marked **live** based on the current time; past/upcoming states render distinctly.
- **FR-4** The live highlight advances over time without a page reload.
- **FR-5** Multi-day events group segments by day.
- **FR-6** Unscheduled segments (`start_time` null) render in manual order without live-state treatment.
- **FR-7** Events with no timeline are visually unchanged from today.

## 9. Reuse map

- Time formatting / live detection → `formatDate`, `isEventLive`, `getTimeUntilEvent`, `isEventOver` in `EventDetails.tsx`.
- Drag-and-drop editor → `@dnd-kit/*` (as in `CustomFieldsManager.tsx`).
- Speaker avatar → `ProfileImage.tsx`.
- Section styling / animation → `framer-motion`, existing `Card`/`Badge`/`Separator` usage on the page.
- Icons → `lucide-react` (`Clock`, `Pause`/coffee for breaks, `Mic` for speakers).

## 10. Open questions

1. Do segment times need explicit timezone handling, or is the event's local time assumed (matching how `start_date` is treated today)?
2. Should "up next" fire an in-app notification when a segment goes live (Phase 2), and to whom — all attendees or only checked-in ones?
3. Multi-track events: worth a `track` field now for forward-compat, even though MVP renders one track?
4. Can a segment reference a real speaker (host/user) instead of free text, to link profiles?
5. Should the timeline be visible before registration, or gated to registered attendees (like resources can be)?
