# Migrate Nexus: Vite SPA → Next.js (App Router), deploy on Vercel

Status: **planned** · Owner: TBD · Target platform: **Vercel**

## Why

Drivers (confirmed): (1) SEO + rich link previews on public pages, (2) faster
first load / SSR, (3) App Router / RSC conventions. The app currently has **no
meta-tag handling at all** (no `react-helmet`, no per-route `<title>`), so every
shared link — `/event/:id`, `/nexus/:slug`, `/explore` — renders a blank SPA
shell to crawlers and unfurlers. That's the concrete payoff.

## Current state (facts on the ground)

- **Pure client-side SPA.** `BrowserRouter` (react-router-dom), ~40 routes, 39
  page components in `src/pages`. Guards: `ProtectedRoute`, `AdminRoute`.
- **Client-side Supabase auth** — session lives in the browser.
- **Env:** `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`,
  `VITE_GOOGLE_MAPS_API_KEY`, `VITE_WALLET_WALLET_API_KEY`,
  `VITE_DISABLE_NSFW_SCAN`.
- **Backend:** ~20 **Netlify Functions** under `netlify/functions/`
  (apple/google wallet passes, content-moderation, uploads, event-assistant,
  track-event-view/share, payment validation, …).
- **SSR-hostile deps** (must stay client-only): `@react-three/fiber` + three,
  `@shadergradient/react`, `@silk-hq/components`, tiptap, `@dnd-kit/*`,
  `@vis.gl/react-google-maps`, `@lottiefiles/dotlottie-react`, camera-controls.
- **63 files** reference `window`/`document`/`localStorage`/router hooks directly.
- Redesign in flight: Apple-fluid + Phosphor (`@/lib/icons`, `@/lib/motion`,
  `MobileTabBar`, motion-primitives). All of it is framework-agnostic React and
  carries over unchanged — Tailwind, shadcn, and `restyle-tokens.css` too.

## Strategy

**Big-bang on a `feat/nextjs` branch, built in verifiable phases.** React Router
and Next routing can't cleanly co-own the same tree, so `main` stays shippable
while the branch progresses. Each phase ends green (typecheck at/under the
pre-existing ~413 baseline, build passes).

The load-bearing risk is **auth on SSR rails** (Phase 1). Everything else is
mechanical and largely scriptable.

---

## Phase 0 — Scaffold & config

- Add Next (App Router, TS). `next.config.mjs`; keep `@/` alias
  (`tsconfig` paths + Next default).
- Port Tailwind/PostCSS config verbatim; import `restyle-tokens.css` and globals
  in `app/globals.css`. shadcn components need no change.
- Env: `VITE_*` → `NEXT_PUBLIC_*` for client-exposed values
  (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `GOOGLE_MAPS_API_KEY`,
  `DISABLE_NSFW_SCAN`). Server-only secrets (`WALLET_WALLET_API_KEY`) become
  plain `process.env` in route handlers, **not** `NEXT_PUBLIC_`. One central
  `src/lib/env.ts` so it's a single edit site.
- `app/layout.tsx` = a **client** shell reproducing `App.tsx` providers:
  React Query, Tooltip, Toaster/Sonner, `OnboardingGate`, `MobileTabBar` +
  `MobileTabSpacer`.
- **Exit check:** `next dev` boots, layout + one placeholder page render.

## Phase 1 — Auth on SSR rails (highest risk — do early)

- Replace client-only Supabase with `@supabase/ssr`: browser client for
  components, server client (cookie-based) for RSC/route handlers, and
  `middleware.ts` to refresh sessions.
- Convert `ProtectedRoute` / `AdminRoute` into:
  - `middleware.ts` redirects for whole protected segments, **and/or**
  - server checks in segment `layout.tsx` (`redirect('/auth')` when no session;
    role check for `/admin`).
- Keep `OAuthCallback`, `SpotifyCallback`, `reset-password`, onboarding flows
  working with the new cookie session.
- **Exit check:** sign in, hit a protected route SSR-guarded, sign out — all via
  cookies; one public event page server-rendered end-to-end.

## Phase 2 — Route the tree

Map all routes into `app/`:

| React Router | App Router |
|---|---|
| `/` | `app/page.tsx` |
| `/event/:eventId` | `app/event/[eventId]/page.tsx` |
| `/event/:eventId/manage[/…]` | `app/event/[eventId]/manage/…` |
| `/nexus/:slug`, `/nexus/:slug/manage` | `app/nexus/[slug]/…` |
| `/category/:category` | `app/category/[category]/page.tsx` |
| `/ticket/:eventId/:attendeeId?` | `app/ticket/[eventId]/[[...attendeeId]]/page.tsx` |
| `/help/article/:slug` | `app/help/article/[slug]/page.tsx` |
| `/admin/*` | `app/admin/…` (role-guarded layout) |
| `*` | `app/not-found.tsx` |

- Codemod imports: `useNavigate`→`useRouter().push`, `useLocation`→
  `usePathname`/`useSearchParams`, `useParams` (react-router)→ Next `useParams`,
  `<Link to>`→`next/link` `<Link href>`, `<Navigate>`→`redirect`. Scriptable
  across the 63 files; spot-check the tricky ones.
- Remove `react-router-dom`.
- **Exit check:** every route reachable; guards intact.

## Phase 3 — Isolate SSR-hostile libs

- `"use client"` on every interactive page/component.
- Wrap three/`@react-three/fiber`, `@shadergradient/react`, `@silk-hq`, tiptap,
  maps, lottie in `dynamic(() => import(...), { ssr: false })`.
- Audit the 63 `window`/`document`/`localStorage` sites — gate any that run
  during render behind `useEffect`/`typeof window` (most already live in effects
  or event handlers).
- **Exit check:** production build passes with no "window is not defined".

## Phase 4 — Server-render the public pages (the payoff)

- `app/event/[eventId]/page.tsx`, `app/explore/page.tsx`,
  `app/nexus/[slug]/page.tsx` become **server components** fetching via the
  Supabase server client; export `generateMetadata` → real title/description +
  OpenGraph/Twitter tags. Interactive bits split into child `"use client"`
  components.
- Optional: dynamic OG images via `next/og` (`opengraph-image.tsx`) per event.
- Consider ISR/revalidation for event pages.
- **Exit check:** `curl` a public event URL → full HTML with correct meta;
  validate unfurl in a link-preview debugger.

## Phase 5 — Backend & deploy (Vercel)

- Port Netlify Functions → Next route handlers under `app/api/*` (or serverless
  functions). ~20 functions; several call external wallet/moderation APIs — keep
  secrets server-side. `csrfUtils.js` and shared helpers move to `src/server/`.
- Delete `vite.config.ts`, Vite deps, `netlify.toml`/`netlify dev` scripts once
  parity is confirmed.
- Vercel project: set env vars (public + secret), configure ISR, wire
  preview/prod deploys. Vercel has first-class Next support — SSR/ISR and
  `next/og` are zero-config.
- **Exit check:** preview deploy green; public pages SSR'd; auth works over
  cookies in the deployed env.

---

## Risks / watch-items

- **Auth cookie migration** is the make-or-break. Budget the most time here.
- **~20 Netlify Functions** are real backend surface, not a formality — parity
  testing needed (wallet passes, payment validation, moderation).
- Some deps (`@silk-hq`, `@shadergradient`) are aggressively client-only; verify
  each behaves under `dynamic(ssr:false)`.
- Redesign work continues on `main` during migration → periodic rebase of
  `feat/nextjs`, or freeze redesign until merge.

## Effort

Days-to-weeks depending on how much of Phase 5 (function port) and Phase 4
(per-page SSR polish) is in scope. Phases 0–1 are the spike that de-risks the
rest.

## Cheaper alternative (rejected, recorded for the file)

If *only* SEO/previews were wanted, selective SSR on Vite (Vike) or Netlify
prerendering would be far cheaper. Rejected because the user also wants SSR
first-load and App Router/RSC conventions across the app — which justify the
full migration.
