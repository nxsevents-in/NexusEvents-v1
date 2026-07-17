# PRD-1 — Nexus & Communities

**Status:** Draft · **Date:** 2026-07-16 · **Depends on:** — · **Enables:** PRD-2, 3, 4

## 1. Summary

The foundational container. This PRD defines what a **Nexus** is, how an organizer creates and manages one, who the roles are, how events attach to it, and how attendees are tracked at the community level.

## 2. Problem

Organizers running something recurring have no persistent home in the product. A Nexus gives a community an identity, an owner, a roster, and a place its events live.

## 3. Goals

- A user can create and own a Nexus with a unique, shareable URL (`/nexus/:slug`).
- An owner can configure the Nexus (identity, branding, membership & gates — gates detailed in PRD-2).
- Events can be created **under** a Nexus; the Nexus is their container.
- The owner can see and manage the Nexus's **members** and **attendees across all its events** in one place.
- Roles: **owner**, **admin** (delegated management), **member**.

## 4. Non-goals

- Membership payment mechanics (PRD-3) and gate enforcement logic (PRD-2) — referenced, not defined here.
- Notice board / custom page (PRD-4).
- Public directory of Nexuses (later phase).

## 5. Users & roles

Four roles, most to least privileged. Roles are additive — an owner can do everything an admin can, an admin everything an organiser can.

| Capability | Owner | Admin | Organiser | Member |
|------------|:-----:|:-----:|:---------:|:------:|
| Edit Nexus identity/branding | ✅ | ✅ | — | — |
| Set membership type & fee (billing) | ✅ | — | — | — |
| Set access gates | ✅ | — | — | — |
| Manage members (add/remove) | ✅ | ✅ | — | — |
| Assign roles (admin/organiser) | ✅ | ✅¹ | — | — |
| Post/edit notices, edit page | ✅ | ✅ | — | — |
| **Create & edit the Nexus's events** | ✅ | ✅ | ✅ | — |
| **Run events: check-in, attendee mgmt, exports** | ✅ | ✅ | ✅ | — |
| Register for events / read notices | ✅ | ✅ | ✅ | ✅ |
| Hide / restore the Nexus (no hard delete) | ✅ | — | — | — |

¹ Admins may assign/revoke **organiser** but not **admin** (only the owner grants admin).

**Role distinction (assumption — confirm):**
- **Admin** = *community* management (members, settings, notices, page). The owner's deputy for running the Nexus itself.
- **Organiser** = *event* operations. Can create and run the Nexus's events and manage their attendees, but has no community-admin powers (no member/settings/billing access). This is the community-level analog of today's per-event co-host (`event_hosts`).

An organiser is effectively "a host, scoped to the whole Nexus." Reuses the existing host concept: today `event_hosts` gives per-event co-hosts; an organiser gets that across all the Nexus's events.

**Phasing:** owner + organiser ship in Phase 1 (needed to host events). Admin ships in Phase 2.

## 6. Data model

### `nexuses` (new)
| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid PK | |
| `slug` | text unique | shareable URL; reuse the slug approach in `utils/eventSlug.ts` |
| `name` | text | |
| `description` | text | |
| `avatar_url`, `banner_url` | text | branding (reuse `event-images` storage bucket pattern) |
| `owner_id` | uuid → profiles.user_id | |
| `membership_type` | text | `free` \| `one_time` \| `recurring` (PRD-2/3) |
| `membership_fee` | numeric | if paid |
| `membership_period` | text | if recurring (Phase 3) |
| `gate_email_domains` | text[] | e.g. `['edu']` or `['iitb.ac.in']` (PRD-2) |
| `gate_audience` | text | `all` \| `women` \| `men` (PRD-2) |
| `gate_members_only` | boolean | events require active membership (PRD-2) |
| `status` | text | `active` \| `hidden` — **no hard delete.** `hidden` removes the Nexus and all its events from the public world but preserves all data; owner can restore. |
| `created_at` | timestamptz | |

### `nexus_members` (new)
| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid PK | |
| `nexus_id` | uuid → nexuses | |
| `user_id` | uuid → profiles | |
| `role` | text | `owner` \| `admin` \| `organiser` \| `member` |
| `status` | text | `active` \| `pending` \| `expired` |
| `joined_at` | timestamptz | |
| `expires_at` | timestamptz null | recurring only (Phase 3) |
| `payment_id` | uuid null | → payment record (PRD-3) |

Unique `(nexus_id, user_id)`.

### `events` (changed)
- Add `nexus_id uuid null` FK → `nexuses`. **Set** ⇒ Nexus-owned (inherits gates, Razorpay, appears on Nexus page). **Null** ⇒ standalone (unchanged).
- `creator_id` stays (the human who authored it, within or outside a Nexus).

## 7. Flows

### 7.1 Create a Nexus
1. Authenticated user → "Create Nexus".
2. Enters name → slug auto-suggested (editable, uniqueness-checked like event slugs).
3. Sets description + branding.
4. Chooses membership type & fee (PRD-2/3) and gates (PRD-2).
5. Nexus created; creator becomes `owner` in `nexus_members`. Redirect to Nexus manage view.

### 7.2 Host an event under a Nexus
1. From the Nexus manage view → "New event" → existing `CreateEvent` flow with `nexus_id` pre-set.
2. On save, event carries `nexus_id`. Access gates come from the Nexus (PRD-2) — the per-event gate UI is hidden for Nexus events.
3. Event appears on the Nexus page and in the owner's cross-event attendee view.

### 7.3 Manage members & attendees
1. Nexus manage view has a **Members** tab (roster from `nexus_members`) and an **Attendees** view aggregating `event_attendees` across all `events` where `nexus_id = this`.
2. Owner can assign **organiser** (Phase 1) or **admin** (Phase 2) to a member, remove a member, and export the roster (reuse the CSV/XLSX export in `EventManage.tsx`).

## 8. Functional requirements

- **FR-1** A user can create a Nexus with a unique slug; collisions are rejected with a suggestion.
- **FR-2** The Nexus page is reachable at `/nexus/:slug` and renders identity + public events + (Phase 2) notices.
- **FR-3** Events created under a Nexus persist `nexus_id`; the create/edit flow reflects Nexus ownership.
- **FR-4** Owner can list members with role and status; can remove a member.
- **FR-5** Owner can view attendees aggregated across all the Nexus's events.
- **FR-6** Standalone event creation (no Nexus) is unchanged.
- **FR-7** A Nexus is never hard-deleted. "Delete" sets `status = hidden`: the Nexus page and all its events disappear from the public world (unlisted, not publicly accessible) but all data is preserved and the owner can restore to `active`. Events keep their `nexus_id`.

## 9. UX surfaces (new)

- `/nexus/:slug` — public Nexus page (PRD-4 fills in content).
- `/nexus/:slug/manage` — owner/admin console: Overview, Events, Members, Attendees, Notices (PRD-4), Settings (membership/gates/branding).
- Entry points: a "Nexus" section in the header/profile; "Create Nexus" CTA.

## 10. Reuse map (existing code)

- Slugs → `src/utils/eventSlug.ts`.
- Branding upload → `event-images` bucket + image handling in `CreateEvent.tsx`.
- Roster export, attendee tables → `EventManage.tsx`.
- Event creation → `CreateEvent.tsx` (add `nexus_id` context).
- Data access → build Nexus queries as a repository module in the style just established by the **Events repository** (`src/utils/eventsRepository.ts`), not inline in pages.

## 11. Open questions

1. ~~When a Nexus is deleted, what happens to its events?~~ **Resolved (2026-07-17):** a Nexus is never deleted — "delete" = `status: hidden`, which hides the Nexus and its events from the public world while preserving all data. Events keep their `nexus_id`. See FR-7.
2. One owner, many Nexuses — assumed yes. Cap?
3. Can a standalone event be moved *into* a Nexus later (set `nexus_id` retroactively)? Gate implications if attendees already registered.
4. Role split: is the admin (community) vs organiser (events) distinction right, or should they be one "manager" role? (Assumed distinct; owner + organiser in Phase 1, admin in Phase 2.)
5. ~~Can an organiser be scoped to specific events?~~ **Resolved (2026-07-17):** organiser runs **all** of the Nexus's events.
