# PRD-4 — Notice Board & Custom Nexus Page

**Status:** Draft · **Date:** 2026-07-16 · **Depends on:** PRD-1 · **Related:** PRD-2 (audience)

## 1. Summary

Two ways a Nexus represents itself and reaches its people:

- **Notice board** — a stream of community updates/blasts the owner posts; members read them (and optionally get notified).
- **Custom Nexus page** — the public/member-facing `/nexus/:slug` page the owner composes to present the community (identity, events, notices, custom content).

## 2. Problem

A community needs a voice between events (announcements, changes, "doors open at 7") and a front door that looks like *them*, not a generic event list.

## 3. Goals

- Owner/admin can post **notices** to the Nexus; members see them on the Nexus page and (optionally) via notifications.
- Notices can be **pinned** and optionally **audience-scoped** (PRD-2).
- Owner can compose a **custom page** for the Nexus from simple content blocks.
- The page respects gates (PRD-2): public identity always shown; gated sections require membership.

## 4. Non-goals

- Full CMS / arbitrary HTML/JS injection (security risk). Use a constrained block model.
- Threaded comments/reactions on notices (later; MVP is broadcast-only).
- Email/SMS delivery of notices in MVP (in-app notification only first).

## 5. Notice board

### Data — `nexus_notices` (new)
| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid PK | |
| `nexus_id` | uuid → nexuses | |
| `author_id` | uuid → profiles | owner/admin |
| `title` | text | |
| `body` | text | rich text (reuse `RichTextEditor.tsx`) |
| `pinned` | boolean | pinned to top |
| `audience` | text | `all` \| members \| audience-scoped (PRD-2) |
| `published_at` | timestamptz | |
| `created_at` | timestamptz | |

### Flows
1. Owner/admin → Nexus manage → **Notices** → compose (title + rich body) → publish.
2. Notice appears on the Nexus page notice section (pinned first, then recent).
3. **Notification (Phase 2):** publishing fans out to members via the existing notifications system (`useNotifications.ts`, `notifications` table, `NotificationPanel.tsx`).

### Requirements
- **FR-1** Owner/admin can create, edit, pin, and delete notices.
- **FR-2** Members see notices ordered pinned-first then newest.
- **FR-3** Audience-scoped notices only render to matching members (PRD-2).
- **FR-4** Non-members see only `audience=all`/public notices (or a teaser), per gates.

## 6. Custom Nexus page

### Data — `nexus_pages` (new)
| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid PK | |
| `nexus_id` | uuid → nexuses | one page per Nexus (MVP) |
| `blocks` | jsonb | ordered content blocks |
| `updated_at` | timestamptz | |

### Block model (constrained)
A small set of safe, composable blocks — e.g.:
- **Hero** (banner + name + join CTA)
- **Rich text** (about the community)
- **Events** (auto-list of this Nexus's upcoming events)
- **Notices** (latest notices)
- **Members count / featured members** (respecting gates)
- **Custom CTA** (button + link)

No raw HTML/script — blocks are typed and rendered by the app (prevents XSS and keeps pages on-brand).

### Flows
1. Owner → Nexus manage → **Page** → add/reorder/edit blocks (drag-and-drop; `@dnd-kit` is already a dependency).
2. Publish → live at `/nexus/:slug`.
3. Visitors see the composed page; gated blocks/events follow PRD-2.

### Requirements
- **FR-5** Owner can compose a page from the supported block types and reorder them.
- **FR-6** The page renders at `/nexus/:slug` for visitors; gated content is hidden/teased for non-members.
- **FR-7** The Events block auto-reflects the Nexus's events (no manual sync).
- **FR-8** Only typed blocks are allowed — no arbitrary HTML/JS.

## 7. Reuse map

- Rich text → `RichTextEditor.tsx`, `TypewriterMarkdown.tsx`.
- Notifications fan-out → `useNotifications.ts`, `notifications` table, `NotificationPanel.tsx`.
- Drag-and-drop page builder → `@dnd-kit/*` (already installed; used in `CustomFieldsManager.tsx`).
- Event list block → the new **Events repository** (`useEventsByNexus`-style hook, added the same way as the existing intent hooks).

## 8. Open questions

1. Notice delivery beyond in-app (email/push) — which phase?
2. Page: single page per Nexus, or multiple sub-pages/tabs?
3. Do members get a personalized feed of notices across all Nexuses they belong to, or only per-Nexus?
4. Moderation/reporting for notices (reuse `ReportEventModal.tsx` pattern)?
5. Draft vs published state for both notices and the page?
