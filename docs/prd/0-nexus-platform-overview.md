# PRD-0 — Nexus Platform Overview

**Status:** Draft · **Date:** 2026-07-16 · **Owner:** Raaj

## 1. Summary

Today NexusEvents is a flat catalog: any user creates an event, any user discovers and registers for it. There is no notion of a **community** — a persistent group with its own members, its own events, and its own front door.

**Nexus** introduces that. A Nexus is a curated community page. Its owner hosts events under it, tracks who attends, decides who is allowed in (by membership, email domain, or audience), and broadcasts updates to members through a notice board and a custom page.

## 2. Problem

- Organizers running a recurring community (a university club, a city meetup, a paid cohort) have no home. Each event is an island; there's no membership, no returning audience, no shared identity.
- There's no way to gate a *body of events* to a defined group (e.g. "only my university's students," "only paying members," "women-only collective").
- There's no channel to reach a community between events (announcements, updates).
- Monetizing a community (membership dues) is impossible; payments today are per-event and manual.

## 3. Goals

- Let an organizer create a **Nexus** and host events under it.
- Let a Nexus define **who may join and attend** — free, paid membership, email-domain-restricted, or audience-restricted.
- Collect **all payments via Razorpay** — membership, Nexus tickets, and standalone tickets — retiring the manual UPI-screenshot flow.
- Give each Nexus a **notice board** and a **custom page** to represent itself and reach members.
- Preserve the standalone-event flow (event creation/attendance) while moving its payments onto Razorpay.

## 4. Non-goals (this initiative)

- Per-event access gates that differ from the Nexus (decision: Nexus-level gating only).
- Cross-Nexus social features (following, discovery feed across communities), analytics dashboards beyond existing event analytics, or a public Nexus directory (candidate for a later phase).
- Recurring subscription billing in the first release (membership `recurring` is phased later).

## 5. Domain model (proposed)

```
Nexus (community)
 ├─ owner            → profiles.user_id
 ├─ membership_type  → 'free' | 'one_time' | 'recurring'
 ├─ membership_fee   → number (if paid)
 ├─ gates            → { email_domains[], audience, members_only }
 ├─ events[]         → events.nexus_id (nullable; set = Nexus-owned)
 ├─ members[]        → nexus_members
 ├─ notices[]        → nexus_notices
 └─ page             → nexus_pages (custom content)
```

### New tables
- **`nexuses`** — the community: name, slug, owner, description, branding, `membership_type`, `membership_fee`, `membership_period`, gate config, status.
- **`nexus_members`** — join records: `nexus_id`, `user_id`, `role` (`owner`/`admin`/`member`), `status` (`active`/`expired`/`pending`), `joined_at`, `expires_at` (recurring), payment ref.
- **`nexus_notices`** — notice-board posts: `nexus_id`, author, title, body, `pinned`, `audience`, `published_at`.
- **`nexus_pages`** — custom page content per Nexus (blocks/sections).

### Changed tables
- **`events`** — add `nexus_id` (nullable FK). Set ⇒ Nexus-owned (inherits gates, Razorpay); null ⇒ standalone (today's flow).
- **`profiles`** — add audience attributes needed for gating (e.g. `gender`) and a notion of verified email domain (see PRD-2).

## 6. How the pieces relate (PRD map)

- **PRD-1 (Nexus & Communities)** — the container: create/manage a Nexus, roles, attaching events, attendee tracking.
- **PRD-2 (Membership & Access Control)** — who's allowed: membership types, join flow, the three gates. Depends on PRD-1.
- **PRD-3 (Payments — Razorpay)** — how money moves: membership fees + Nexus event tickets. Depends on PRD-1/2.
- **PRD-4 (Notice Board & Custom Page)** — how a Nexus speaks to its members. Depends on PRD-1.

## 7. Primary users

- **Owner** — creates the community; full control incl. membership, gates, billing, roles, hide/restore (no hard delete).
- **Admin** — delegated community management: members, settings, notices, page. No billing/delete.
- **Organiser** — event operations: creates and runs the Nexus's events, tracks/checks-in attendees. No community-level admin.
- **Member** — joins (possibly paying), attends the Nexus's events, reads notices.
- **Prospective visitor** — lands on a Nexus page, sees what's public, is prompted to join if gated.

See PRD-1 §5 for the full role/permission matrix.

## 8. Key flows (high level)

1. **Create a Nexus** → owner sets name/slug, membership type & fee, gates, branding.
2. **Join a Nexus** → visitor passes gate checks (email domain / audience) → pays via Razorpay if fee → becomes active member.
3. **Host a Nexus event** → owner creates event with `nexus_id` set → event inherits Nexus gates → members register; paid tickets via Razorpay.
4. **Broadcast** → owner posts a notice → visible to members on the Nexus page / notifications.

## 9. Phasing

- **Phase 1 (MVP):** `nexuses` + `nexus_members`; membership `free` + `one_time`; **Razorpay one-time payments for membership + Nexus event tickets**; Nexus-owned events inheriting email-domain + members-only gates; basic Nexus page; **owner + organiser** roles.
- **Phase 2:** **migrate standalone-event ticket payments onto Razorpay and retire the UPI-screenshot + manual-verification flow**; notice board; custom page builder; audience (gender) gating; **admin** role.
- **Phase 3:** recurring membership (Razorpay Subscriptions, renewals/expiry), richer analytics, public Nexus directory.

> **Payment migration note:** all payments end on Razorpay. New Nexus payments start there (Phase 1); the existing standalone/UPI flow is migrated and retired in Phase 2 so it can be cut over deliberately rather than in a big-bang.

## 10. Cross-cutting open questions

1. Standalone events persist alongside Nexus events — confirm the two paths stay separate indefinitely, or is standalone eventually deprecated?
2. Can a user own multiple Nexuses? Can an event belong to more than one Nexus? (Assumed: many Nexuses per owner; one Nexus per event.)
3. How is a user's email *domain* trusted for `.edu` gating — their signup email, or a separately verified email? (See PRD-2.)
4. Gender/audience data is sensitive — self-declared, optional, and how stored? (See PRD-2.)
5. Refunds/chargebacks for membership and tickets — in scope for MVP? (See PRD-3.)
