# Implementation Plan — PRD-1 Nexus & Communities (Phase 1)

**Source:** [PRD-1](../prd/1-nexus-communities.md) · **Date:** 2026-07-17 · **Status:** Ready to build

## Scope of this plan

Phase-1 slice of PRD-1 **only**:

- `nexuses` + `nexus_members` tables; `events.nexus_id`.
- Roles **owner + organiser** (admin → Phase 2).
- Create a Nexus, manage it, host events under it, aggregate attendees.
- Basic Nexus page at `/nexus/:slug`.

**Explicitly deferred (other PRDs):** gate *enforcement* (PRD-2 — columns are added here but not enforced), payments/paid membership (PRD-3 — join works for `free`; paid join stubs to "coming soon"), notice board & page builder (PRD-4 — the page is static Phase 1).

## Architectural conventions (follow existing grain)

- **Data access:** build a **Nexus repository** exactly like the new `src/utils/eventsRepository.ts` — pure, tested core + thin hooks in `src/hooks/`. No inline `supabase.from('nexuses')` in pages.
- **Slugs:** mirror `src/utils/eventSlug.ts` (`normalizeSlug`, `validateSlug`, resolve-by-slug-or-id).
- **Routing:** react-router v6 `<Route>` in `App.tsx`, wrap authed pages in `ProtectedRoute`.
- **Auth:** `supabase.auth.getUser()` (no AuthContext today).
- **Migrations:** timestamped SQL in `supabase/migrations/` (format `YYYYMMDDHHMMSS_name.sql`).
- **Access control is server-authoritative:** RLS policies enforce role permissions; UI mirrors them.
- **Tests:** Vitest is now wired (`bun test`); unit-test the repository's pure logic.

---

## Slice 1 — Schema & RLS

**Deliverable:** migration creating the container tables and role model.

**Files:** `supabase/migrations/<ts>_add_nexus.sql`

**Tables**
- `nexuses` — per PRD-1 §6 (id, slug unique, name, description, avatar/banner, owner_id, membership_type default `free`, membership_fee, membership_period, gate_email_domains `text[]`, gate_audience default `all`, gate_members_only default false, status default `active`, created_at). Gate columns exist now; enforcement is PRD-2.
  - `status` is `active | hidden` — **no hard delete.** "Delete" = set `hidden` (hides Nexus + its events from the public world, data preserved, owner-restorable).
- `nexus_members` — id, nexus_id, user_id, role (`owner|admin|organiser|member`), status (`active|pending|expired` default `active`), joined_at, expires_at null, payment_id null. Unique `(nexus_id, user_id)`.
- `events` — `ALTER TABLE events ADD COLUMN nexus_id uuid null REFERENCES nexuses(id) ON DELETE RESTRICT`. (FK never cascades — a Nexus is never deleted, only hidden. `RESTRICT` is a belt-and-braces guard.)

**RLS policies**
- `nexuses`: `active` Nexuses readable by anyone (public identity); `hidden` Nexuses readable only by their owner/admin/organiser. Insert by authed user (sets self as owner). Update only by owner (incl. flipping `status` to/from `hidden`). **No delete policy** — hiding replaces deletion. Public event listing must filter out events whose Nexus is `hidden`.
- `nexus_members`: a user can read their own membership + members of a Nexus they belong to; owner/admin can insert/delete rows (assign roles); a user can insert their own `member` row when joining a `free` Nexus.
- `events`: extend existing policies so create/edit of an event with `nexus_id = X` is allowed for users who are owner/admin/**organiser** of X (via a `has_nexus_role(user, nexus, roles[])` SQL helper).

**Helper:** SQL function `has_nexus_role(uid, nexus_id, roles text[]) returns boolean` — used across policies. (Mirrors existing `add_event_host`-style functions already in migrations.)

**Verify:** apply migration locally (`supabase db reset` or push); insert a nexus + member by hand; confirm RLS blocks a non-owner update.

**Acceptance:** tables + FK + unique constraint + policies exist; a non-member cannot mutate a Nexus.

---

## Slice 2 — Nexus repository (pure core + tests)

**Deliverable:** typed domain module for Nexus data, tested where logic is real.

**Files:** `src/utils/nexusRepository.ts`, `src/utils/nexusRepository.test.ts`, `src/utils/nexusSlug.ts` (or extend `eventSlug.ts`)

**Types**
```ts
export interface Nexus { id; slug; name; description; avatarUrl; bannerUrl;
  ownerId; membershipType: 'free'|'one_time'|'recurring'; membershipFee;
  gateEmailDomains: string[]; gateAudience: 'all'|'women'|'men';
  gateMembersOnly: boolean; status; }
export type NexusRole = 'owner'|'admin'|'organiser'|'member';
export interface NexusMember { userId; role: NexusRole; status; joinedAt; }
```

**Pure, tested functions** (the deep, testable logic):
- `normalizeNexus(row): Nexus` — snake→camel + defaults. **Test.**
- `canManageEvents(role): boolean` — owner/admin/organiser true, member false. **Test** (the role/permission logic).
- `canManageCommunity(role): boolean` — owner/admin true. **Test.**
- `resolveNexusSlug(input)` — reuse `normalizeSlug`/`validateSlug`. **Test** the validation.

**Thin client functions** (not unit-tested; injectable client like `eventsRepository`):
- `fetchNexusBySlug(slug)`, `fetchMyNexuses(userId)`, `createNexus(input, userId)`, `fetchNexusMembers(nexusId)`, `joinFreeNexus(nexusId, userId)`, `assignRole(nexusId, userId, role)`, `removeMember(nexusId, userId)`.

**Verify:** `bun test` green; new tests cover `normalizeNexus`, the two `can*` permission predicates, slug validation.

**Acceptance:** repository compiles, tests pass, no inline Supabase in future pages.

---

## Slice 3 — Hooks

**Deliverable:** thin React wrappers, same shape as `useEvents.ts`.

**Files:** `src/hooks/useNexus.ts`

- `useNexus(slug)` → `{ nexus, loading, error }`
- `useMyNexuses(userId)` → nexuses the user owns/belongs to
- `useNexusMembers(nexusId)` → roster
- `useMyNexusRole(nexusId, userId)` → the caller's `NexusRole | null` (drives UI gating)

**Verify:** consumed by Slice 4/5 pages and render.

---

## Slice 4 — Create + Manage Nexus pages

**Deliverable:** the owner console and creation flow.

**Files:** `src/pages/CreateNexus.tsx`, `src/pages/NexusManage.tsx`; routes in `App.tsx`

**Routes**
```
/nexus/create           ProtectedRoute → CreateNexus
/nexus/:slug            NexusPage        (Slice 6, public)
/nexus/:slug/manage     ProtectedRoute → NexusManage  (owner/admin/organiser only)
```

**CreateNexus:** name → auto-suggest slug (uniqueness check like events) → description + branding upload (reuse `event-images` bucket) → membership type (`free`/`one_time`; `one_time` shows "payments in PRD-3" note) → gate config UI (stored, not yet enforced). On submit → `createNexus` → redirect to manage.

**NexusManage tabs:** Overview · Events · Members · Attendees · Settings. Tab visibility by `useMyNexusRole`:
- Organiser sees **Events**, **Attendees** only.
- Owner/admin also see **Members**, **Settings**.
Non-role users are redirected out (mirror `ProtectedRoute`/`AdminRoute`).

**Verify:** create a Nexus end-to-end; confirm slug uniqueness; confirm an organiser account sees only event tabs.

**Acceptance:** FR-1, FR-2 (manage side), FR-4 (member list), role-scoped tabs.

---

## Slice 5 — Events under a Nexus

**Deliverable:** hosting events in the container.

**Files:** `src/pages/CreateEvent.tsx` (add nexus context), `src/pages/NexusManage.tsx` (Events tab)

- From NexusManage → "New event" navigates to `CreateEvent` with `nexus_id` (querystring or route state).
- `CreateEvent` persists `nexus_id`; when set, **hides the per-event gate/visibility-gate UI** (gates come from the Nexus) but keeps the publish toggle.
- Events tab lists the Nexus's events via a repository call (`fetchEventsByNexus(nexusId)` — add to `eventsRepository`, same pattern as the other intent fetchers) and links to existing `EventManage`.

**Verify:** create an event from a Nexus; confirm `events.nexus_id` set; confirm it appears in the Events tab and on the public page (Slice 6).

**Acceptance:** FR-3.

---

## Slice 6 — Public Nexus page + attendee aggregation

**Deliverable:** the front door + cross-event roster.

**Files:** `src/pages/NexusPage.tsx`; `fetchNexusAttendees(nexusId)` in repository

- **NexusPage (`/nexus/:slug`):** identity (name/description/banner), upcoming public events (reuse `EventCard`), and a Join CTA. `free` → `joinFreeNexus`; `one_time` → disabled "coming soon" (PRD-3). Static content only (page builder is PRD-4).
- **Attendees view (in NexusManage):** aggregate `event_attendees` across all `events where nexus_id = X`; reuse the attendee table + CSV/XLSX export from `EventManage.tsx`.

**Verify:** visit `/nexus/:slug` as a logged-out visitor (public identity shows); join a free Nexus; see attendees aggregated across two events.

**Acceptance:** FR-2 (public side), FR-5 (attendee aggregation), FR-6 (standalone events unaffected).

---

## Sequencing & dependencies

```
Slice 1 (schema/RLS) ─┬─▶ Slice 2 (repository+tests) ─▶ Slice 3 (hooks) ─┬─▶ Slice 4 (create/manage)
                      │                                                   ├─▶ Slice 5 (events under nexus)
                      └───────────────────────────────────────────────── └─▶ Slice 6 (public page + attendees)
```

Build 1→2→3 first (foundation), then 4/5/6 can proceed in parallel. Each slice is independently verifiable.

## Definition of done (Phase 1)

- A user creates a Nexus, gets `/nexus/:slug`, and hosts events under it.
- Owner assigns an **organiser**; that organiser can create/run the Nexus's events but not touch members/settings.
- Owner sees attendees aggregated across the Nexus's events.
- Free membership join works end-to-end; paid membership is visibly stubbed for PRD-3.
- Owner can **hide** a Nexus (Settings) → it + its events vanish from the public world but remain visible to the owner and restorable; nothing is hard-deleted.
- Gate columns persist (enforcement lands in PRD-2). Standalone events fully unaffected.
- Repository logic is unit-tested; access control enforced by RLS.

## Risks / watch-items

- **RLS correctness** is the crux — the `has_nexus_role` helper is used everywhere; get it tested against each role before building UI on top.
- **Slug collisions** with event slugs share no namespace (`/event/*` vs `/nexus/*`) — fine, but keep the util separate.
- **`CreateEvent` is 127 KB** — adding `nexus_id` context should be a minimal, surgical change; resist refactoring it here.
- Don't let paid-membership/gate scope creep in from PRD-2/3 — this slice deliberately stops at the container.

## Resolved before Slice 1

1. **Nexus deletion (PRD-1 OQ1):** ✅ Resolved — no hard delete. "Delete" = `status: hidden`, hiding the Nexus and its events from the public world while preserving data (owner-restorable). FK is `ON DELETE RESTRICT`; there is no delete RLS policy.
2. **Organiser scope (PRD-1 OQ5):** ✅ Resolved — organiser runs **all** the Nexus's events (one simple policy).

No blockers remain for Slice 1.
