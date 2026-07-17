# Nexus — PRD Set

This directory contains the product requirements for **Nexus**: curated community pages where organizers host events, manage members, and broadcast updates, with access gated by membership, email domain, and audience.

## Decisions locked (2026-07-16)

These four product decisions are settled and every PRD below assumes them:

1. **A Nexus owns its events** (container model). Events gain a `nexus_id`. Nexus-owned events inherit the Nexus's rules; standalone events (no `nexus_id`) keep today's behavior.
2. **Membership is configurable per Nexus**: `free` | `one_time` | `recurring`. MVP ships `free` + `one_time`; `recurring` is a later phase.
3. **Razorpay is the single payment gateway for everything** — membership fees, Nexus event tickets, **and** standalone event tickets. The manual UPI-screenshot + verification flow is retired/migrated. (Updated 2026-07-17.)
4. **Access gates are Nexus-level only.** All of a Nexus's events inherit its gates; no per-event gate overrides. (A per-event *publish/visibility* toggle is separate — see PRD-2.)
5. **Nexus roles are owner / admin / organiser / member.** Owner = full control; admin = community management (members, settings, notices); organiser = event operations (create/run events, check-in); member = belongs & attends. (Added 2026-07-17.)

## The PRDs

| # | PRD | What it covers |
|---|-----|----------------|
| 0 | [Platform Overview](./0-nexus-platform-overview.md) | Vision, entities, how the pieces fit, phasing |
| 1 | [Nexus & Communities](./1-nexus-communities.md) | Creating/managing a Nexus, ownership, roles, event containment |
| 2 | [Membership & Access Control](./2-membership-and-access-control.md) | Membership types, join flow, the gates (membership / email-domain / gender) |
| 3 | [Payments — Razorpay](./3-payments-razorpay.md) | Razorpay for membership + Nexus event tickets; coexistence with UPI |
| 4 | [Notice Board & Custom Page](./4-notice-board-and-custom-page.md) | Community broadcasts and the custom Nexus page |
| 5 | [Live Event Timeline](./5-live-event-timeline.md) | Structured, time-aware agenda/run-of-show shown live on the event page |
| 6 | [Waitlist for Full Events](./6-waitlist-and-capacity.md) | Join-a-queue when full, promote as seats free up |

## Grounding in the current codebase

- **No** community/group/membership/organization table exists today — Nexus is net-new.
- **Razorpay is not integrated** — new. Current payments: manual UPI-screenshot + verification (`UPIPaymentModal.tsx`, `payments`, `payment_history`, `transactions`, `coupons`).
- Event-level gating **already partially exists**: `events.visibility`, `events.is_public`, `events.email_suffix`. The `.edu` gate extends this proven mechanism up to the Nexus level.
- Attendee tracking already exists (`event_attendees`, `event_check_ins`, `EventManage.tsx`) — Nexus attendee tracking builds on it.
- **No `gender` field** on profiles today — audience targeting needs new, sensitive profile data (see PRD-2 open questions).

## Status

Draft — pending review. Terms will be promoted into `CONTEXT.md` as they are accepted.
