# PRD-2 — Membership & Access Control

**Status:** Draft · **Date:** 2026-07-16 · **Depends on:** PRD-1 · **Related:** PRD-3 (payments)

## 1. Summary

Defines **who is allowed into a Nexus and its events**, and how they join. Two intertwined concepts:

- **Membership** — the record of belonging to a Nexus (`free`, `one_time`, or `recurring`).
- **Access gates** — the rules that decide whether a given person *may* join / attend: **email domain**, **audience**, and **members-only**. Per the locked decision, gates are **Nexus-level only** — every event under a Nexus inherits them.

A separate, orthogonal concept is the per-event **publish/visibility** toggle (is this event listed at all), which stays on the event and is *not* a gate.

## 2. Problem

Organizers need to restrict a community to the right people: only their university (`.edu`), only paying members, only a specific audience — and have every event in the community respect that automatically, without reconfiguring each event.

## 3. Goals

- Configure, per Nexus, a **membership type** and fee.
- Configure, per Nexus, up to three **gates**: email-domain allow-list, audience, members-only.
- Enforce gates consistently at **join time** and at **event-registration time**.
- Keep a clean split between *gate* (who may access) and *publish/visibility* (is it listed).

## 4. Membership model

`nexuses.membership_type`:

| Type | Meaning | Payment | Phase |
|------|---------|---------|-------|
| `free` | Anyone passing the gates can join instantly | none | 1 |
| `one_time` | Pay once to become a permanent member | Razorpay one-time (PRD-3) | 1 |
| `recurring` | Pay per cycle to stay active; `expires_at` tracked | Razorpay Subscriptions (PRD-3) | 3 |

A **member** record lives in `nexus_members` (PRD-1) with `status` ∈ `active`/`pending`/`expired`.

## 5. The gates

All configured on the Nexus (PRD-1 columns). A person must pass **every** enabled gate.

### 5.1 Email-domain gate — `gate_email_domains: text[]`
- Allow-list of domain suffixes, e.g. `['edu']`, `['iitb.ac.in','iitd.ac.in']`.
- A user passes if their **trusted email**'s domain matches a suffix.
- **Extends existing mechanism:** events already carry `email_suffix` and `EventDetails.tsx` already enforces an email-suffix check at registration. This gate lifts that logic to the Nexus and generalizes single-suffix → list.
- **Trust question (open):** is the user's signup email sufficient, or must they verify an email on the required domain? MVP recommendation: use the verified signup email; add a "verify a school email" step later if needed.

### 5.2 Audience gate — `gate_audience: 'all' | 'women' | 'men'`
- Restricts membership to a self-declared audience. Covers the "for girls / for boys" requirement.
- **Requires new profile data:** `profiles.gender` does not exist today. Must be:
  - **Self-declared**, **optional**, collected at profile/onboarding.
  - Stored minimally; used only for gate checks.
- **Sensitivity:** this is personal data. Requirements: explicit, optional collection; clear purpose; the ability to decline (and thus be unable to join audience-gated Nexuses). Consider `prefer_not_to_say`. Legal/privacy review flagged as an open question.

### 5.3 Members-only gate — `gate_members_only: boolean`
- When true, registering for any of the Nexus's events requires an **active** membership.
- When false, non-members can register for the Nexus's (public) events without joining.

## 6. Enforcement points

| Point | Check |
|-------|-------|
| **View Nexus page** | Public identity always visible; gated content (member list, members-only events) hidden/teased for non-members. |
| **Join Nexus** | Email-domain gate + audience gate must pass. If paid, proceed to payment (PRD-3); on success → `active` member. |
| **Register for a Nexus event** | Inherit Nexus gates. If `gate_members_only`, require active membership (else prompt to join first). Email-domain/audience already satisfied by membership. |
| **Recurring expiry (Phase 3)** | On `expires_at` lapse → `status = expired`; loses members-only access until renewed. |

Enforcement must be **server-authoritative** (Supabase RLS / policies), not just UI — gates protect real access.

## 7. Functional requirements

- **FR-1** Owner can set `membership_type` and `membership_fee` on a Nexus.
- **FR-2** Owner can set an email-domain allow-list; join & event-registration enforce it.
- **FR-3** Owner can set an audience gate; enforced using self-declared, optional `profiles.gender`.
- **FR-4** Owner can toggle members-only; when on, event registration requires active membership.
- **FR-5** A non-member hitting a gate sees a clear reason and the path to resolve it (verify email / join / declare profile info).
- **FR-6** Gate checks are enforced server-side, not only client-side.
- **FR-7** Per-event publish/visibility remains available and independent of gates.

## 8. Data model changes

- `profiles` — add `gender text null` (values `woman`/`man`/`prefer_not_to_say`), optional. Possibly `verified_domains text[]` if email verification is added later.
- Nexus gate columns — defined in PRD-1 (`gate_email_domains`, `gate_audience`, `gate_members_only`).
- No new tables beyond PRD-1's `nexus_members`.

## 9. Reuse map

- Email-suffix enforcement → generalize the existing check in `EventDetails.tsx` (`email_suffix`) into a shared, testable gate function (repository-style, like `eventsRepository`), so both Nexus join and event registration call one implementation.
- Membership status checks belong in a **Nexus membership module** (mirrors the Registration/Payment seam noted in `CONTEXT.md`).

## 10. Open questions

1. **Email trust:** signup email vs separately verified school email for `.edu` gating?
2. **Gender data:** final value set, collection point, privacy/consent copy, and legal review.
3. Can gates be changed *after* members/attendees exist? Grandfather existing members, or re-check?
4. Members-only + a *free* event under a paid Nexus — allowed, or does members-only always imply the paywall?
5. Do we need an owner-approval ("pending") flow for join, or is passing the gates sufficient for instant membership? (Assumed instant unless paid.)
