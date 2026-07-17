# PRD-6 — Waitlist for Full Events

**Status:** Draft · **Date:** 2026-07-17 · **Related:** PRD-3 (payments), EventDetails registration flow

> **Scope note / interpretation:** the request was for a "waitlist or [over-capacity] system." This PRD treats that as a **waitlist**: a queue people join when an event is at capacity, from which they are promoted (automatically or by the host) as seats free up. Confirm interpretation — see Open Questions.

## 1. Summary

When an event is **full**, let people **join a waitlist** instead of hitting a dead end. When a seat opens (an attendee cancels, or the host raises capacity), the next person on the waitlist is offered the spot — either promoted automatically or notified to claim it within a window. Hosts get a managed queue with position ordering.

## 2. Problem

Today capacity is a hard wall. `EventDetails.tsx` computes `getCapacityInfo()` (`isFull`, `remainingSeats`, `isHurryUp`) and, in `handleRSVP`, re-checks the live count against `capacity` and **blocks with a toast** when full. There is no waitlist: interested people simply leave, the host loses demand signal, and freed seats (cancellations) go unfilled because no one is watching. Capacity is enforced but not *recovered*.

## 3. Goals

- When an event is full, an attendee can **join the waitlist** in one tap (with custom fields / payment intent captured or deferred — see §6).
- Waitlist is **ordered** (FIFO by join time); each person can see their position.
- When a seat frees up, the system **promotes** the next person — auto-promote or notify-to-claim (host-configurable).
- Host can **view and manage** the waitlist (order, manually promote/remove, see counts).
- Waitlisters are notified on join, on promotion offer, and on confirmation, via the existing notifications system.

## 4. Non-goals

- Overbooking / selling beyond capacity (this is the opposite — orderly backfill).
- Paid "skip the line" priority tiers.
- Waitlist for individual timeline segments (PRD-5) — this is event-level only.
- Reworking the core registration/payment pipeline; waitlist sits *in front of* it and hands off to the existing (soon Razorpay, PRD-3) flow on promotion.

## 5. Data — `event_waitlist` (new)

| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid PK | |
| `event_id` | uuid → events | cascade delete |
| `user_id` | uuid → profiles | one active entry per user per event (unique partial index where status active) |
| `position` | int | FIFO ordering; or derive from `created_at` |
| `status` | text | `waiting` \| `offered` \| `promoted` \| `expired` \| `cancelled` \| `declined` |
| `custom_field_responses` | jsonb null | captured at join, or deferred to claim (§6) |
| `offered_at` | timestamptz null | when a seat was offered |
| `offer_expires_at` | timestamptz null | claim window deadline (notify-to-claim mode) |
| `created_at` | timestamptz | join time |

- **Event config (new columns on `events`):** `waitlist_enabled boolean default false`, `waitlist_mode text` (`auto` \| `claim`), `waitlist_claim_window_minutes int null` (for `claim` mode).
- **RLS:** a user reads/writes their own entry; host/creator reads all entries for their event and can promote/remove (mirror `event_attendees` policies).
- Reuses the existing "already registered?" check pattern in `EventDetails.tsx` to prevent an attendee from also being waitlisted.

## 6. Promotion flow

**Trigger:** a seat opens when `attendeeCount < capacity` — i.e. an attendee cancels, a pending payment is rejected, or the host raises `capacity`. Detected via the same live count query already used in `handleRSVP` / `reloadAttendees`, ideally enforced server-side (Supabase function/trigger) so it holds under concurrency.

**Mode A — auto (`waitlist_mode = auto`):** next `waiting` entry is converted straight into an `event_attendees` registration; user is notified "You're in." Simplest; best for free events.

**Mode B — notify-to-claim (`waitlist_mode = claim`):** next entry is set `offered`, `offer_expires_at = now + window`; user is notified with a **claim** CTA. If they confirm (and pay, for paid events) before expiry → registered. If the window lapses → `expired`, offer rolls to the next person. Best for paid events (avoids charging someone who's moved on).

**Concurrency:** seat allocation must be atomic — decrement-and-claim in a DB function, not client-side — so two simultaneous cancellations/promotions can't oversell. This is the main technical risk.

## 7. Attendee & host UX

**Attendee (event page, `EventDetails.tsx`):**
- When `capacityInfo.isFull` and `waitlist_enabled`: the blocked "Event Full" state becomes **"Join Waitlist"** instead of a dead toast.
- After joining: show **"You're #N on the waitlist"** with a leave option.
- On promotion: `auto` → ticket appears / registered state; `claim` → prominent "Claim your spot (expires in mm:ss)" with countdown.

**Host (event manage screen):**
- New **Waitlist** section: ordered list, positions, statuses, counts (waiting / offered).
- Toggle `waitlist_enabled`, pick mode, set claim window.
- Manual **promote** and **remove**; raising capacity auto-triggers promotions.

## 8. Requirements

- **FR-1** Host can enable/disable a waitlist per event and choose auto vs notify-to-claim.
- **FR-2** When an event is full and waitlist is enabled, a user can join once; a user already registered or already waiting cannot double-join.
- **FR-3** Waitlist entries are strictly ordered; each user can see their position.
- **FR-4** When a seat opens, the next eligible entry is promoted per the configured mode; seat allocation is atomic and never exceeds `capacity`.
- **FR-5** In claim mode, an unclaimed offer expires after the window and rolls to the next person.
- **FR-6** Users are notified on: join confirmation, promotion/offer, claim success, and offer expiry.
- **FR-7** Host can view the full waitlist and manually promote or remove entries.
- **FR-8** Raising `capacity` triggers promotions to fill the new seats.
- **FR-9** Cancelling a registration (attendee or rejected payment) frees a seat and triggers promotion.

## 9. Reuse map

- Capacity math & full-state → `getCapacityInfo()`, `capacityInfo.isFull` in `EventDetails.tsx`.
- Live count / atomic checks → the count query in `handleRSVP`; harden into a Supabase RPC/trigger.
- Custom fields & payment on claim → existing registration flow (`CustomFieldsModal`, payment modals; Razorpay per PRD-3).
- Notifications → `useNotificationsContext`, `NotificationService`, `notifications` table.
- Real-time position/status updates → existing Supabase `postgres_changes` subscription pattern already used for payment status in `EventDetails.tsx`.
- Host management UI → the event manage screens that already list attendees.

## 10. Open questions

1. **Confirm interpretation:** is "waitlist or [over-capacity] system" a waitlist (this PRD), or did you also want plain capacity *overrides* (host manually adds beyond limit)? The latter is a much smaller change.
2. Default mode — `auto` for free events, `claim` for paid? Or always host-chosen?
3. Claim window default (e.g. 30 min? 24 h?) and whether it differs free vs paid.
4. For paid events: capture payment intent at waitlist join, or only on claim? (Claim-time is safer; join-time reduces drop-off.)
5. Should waitlist size itself be capped (e.g. 2× capacity)?
6. Does a promoted paid user get the same coupon/price as original registrants?
7. Interaction with `registration_paused` — can people waitlist while registration is paused?
