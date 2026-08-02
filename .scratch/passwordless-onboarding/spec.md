# Spec: Passwordless Auth + Gated Onboarding

Status: phase-1 live (pending email template) · phase-2 built+deployed (pending Spotify secrets + redirect registration)
Owner: raaj
Created: 2026-08-02

## Phase 1 build status (2026-08-02)

Built & typechecked; production build passes. NOT yet runtime-verified end-to-end
(blocked on the three prerequisites below, which are user-side).

Files:
- supabase/migrations/20260802000000_add_passwordless_onboarding.sql (NOT applied)
- supabase/functions/record-consent/index.ts (NOT deployed)
- src/utils/onboarding.ts (new)
- src/components/OnboardingGate.tsx (new) + wired in src/App.tsx
- src/pages/Onboarding.tsx (new) + route /onboarding
- src/pages/Auth.tsx (rewritten: OTP-first + password fallback + Google)
- src/integrations/supabase/types.ts (added profiles.phone, profiles.onboarded_at)

Before it works at runtime:
1. Apply the migration: `supabase db push`. ✅ DONE (2026-08-02). Note: an orphaned
   remote-only migration 20260717060000 (not in git) was blocking push; resolved via
   `supabase migration repair --status reverted 20260717060000` (schema untouched).
2. Supabase Auth → Email templates → set the Magic Link template to include the
   6-digit token `{{ .Token }}` (not only a magic link). ⏳ PENDING (dashboard, user-side).
3. Deploy the edge function: `supabase functions deploy record-consent`. ✅ DONE (2026-08-02).

## Summary

Replace the current single-screen email+password+name signup with a passwordless,
multi-step onboarding flow behind a hard gate. New users authenticate via email→6-digit
OTP or Google OAuth, then complete a required wizard (name, phone, interests) ending in a
consent screen. No user is "onboarded" — and therefore allowed to use the platform — until
consent is recorded. Consent is stored in an append-only, versioned, auditable ledger.
Spotify listening data is collected for recommendation/model training, gated on an explicit
data-processing consent.

## Goals

- Simplify signup to email + OTP (or Google); drop password from the signup path.
- Collect structured onboarding data (name, phone, interests) and optional Spotify signal.
- Establish a defensible consent trail (legal shield) with per-purpose, timestamped,
  versioned records.
- Enforce a hard gate: logged-in-but-not-onboarded users cannot use the platform.

## Non-goals (this iteration)

- Auto re-prompt when a policy version changes (schema supports it; logic deferred).
- SMS phone verification.
- Additional OAuth providers beyond existing Google.

---

## Decisions (from grilling, 2026-08-02)

### Authentication
- **New users: passwordless.** Email → 6-digit OTP code on a dedicated verify screen
  ("stage 1: email verified"), OR Google OAuth. No password field in signup.
- **Returning users:** OTP-first sign-in ("email me a code", works for everyone) with a
  "sign in with password instead" fallback for legacy accounts. Google always available.
- OTP is a **6-digit code** — requires Supabase email template to send `{{ .Token }}`.
- Keep existing disposable-email check on the email step.

### Onboarding flow (post-verify)
1. **Name** — first + last, prefilled from Google, composed into existing `full_name`. Required.
2. **Phone** — format-validated with country code, stored only (no SMS verify). Required.
3. **Interests + Spotify** — reuse existing taxonomy + `saveUserInterests`, min 3.
   Interests required; Spotify optional.
4. **Consent** — always required to finish.

### Gate
- **Hard wall:** any logged-in, not-yet-onboarded user is redirected into onboarding on
  every route except the onboarding screens, `/terms`, `/privacy`, OAuth callback, sign-out.
  Logged-out visitors still browse `/explore` publicly.
- **State model:** single nullable `profiles.onboarded_at` is the only gate check; the
  resume step is derived from missing data (name / phone / ≥3 interests / consent rows).
  Retire the unused `interest_completed` bool.
- **Existing users:** treated identically — full flow (phone + interests + consent) on next login.

### Consent (legal shield)
- **Four checkboxes:** Terms (required), Privacy (required), Promotional emails (optional),
  Data-processing/model-training (optional).
- **Append-only `user_consents` ledger:** `user_id, consent_type, action (granted/withdrawn),
  policy_version, granted_at, ip_address, user_agent`. Current state = latest row per
  (user, type). One row per granted consent at submit; later changes append new rows.
- Store `policy_version` now; defer auto re-prompt on version change.
- **IP capture requires a Supabase edge function** for the consent write (browser can't
  self-report IP); `user_agent` captured client-side.

### Spotify data timing (compliance)
- Step 3 stores interests + does the Spotify OAuth handshake but fetches nothing.
- At step 4: data-processing granted → fetch & store Spotify top artists/genres/tracks;
  declined → discard the token, fetch nothing. Interests retained only for core recommendations.

### Sequencing
- **Phase 1 (compliance core, no external deps):** passwordless OTP + returning-user
  sign-in, 4-step wizard (name/phone/interests), hard gate, consent ledger + edge function,
  existing-user migration. Interests step ships with Spotify as an optional connect slot.
- **Phase 2:** full Spotify OAuth + fetch/store via edge function.

## Prerequisites (user-provided)
- **Phase 1:** flip Supabase Auth email template to send the OTP token (not a magic link).
- **Phase 2:** Spotify developer app — client ID + secret + redirect URI.

---

## Current-state notes (for the implementer)

- `src/pages/Auth.tsx` — single screen, signup collects email+first+last+password, sends a
  verification LINK via `supabase.auth.signUp`. OTP (`verifyOtp` type `email`) used only in
  password-reset. Google OAuth in `handleGoogleSignIn`. Terms/Privacy are passive links.
- `src/components/ProtectedRoute.tsx` — checks session only; no onboarding gate. `/explore`
  is public (no ProtectedRoute in `src/App.tsx`).
- `profiles`: has `full_name`, socials, unused `interest_completed` bool, `email`. No `phone`,
  no Spotify, no consent columns. DB trigger `handle_new_user` auto-creates the profile row.
- `user_interests`: `user_id`, `interest`/`interest_value`, `interest_type` ('preference'),
  `display_order`. `src/components/UserInterests.tsx` holds the category taxonomy +
  `saveUserInterests` (`src/utils/userInterests.ts`).

## Schema changes (Phase 1)

- `profiles.onboarded_at TIMESTAMPTZ NULL` (gate source of truth).
- `profiles.phone TEXT NULL`.
- New table `user_consents` (append-only): `id, user_id, consent_type, action,
  policy_version, granted_at, ip_address, user_agent`. RLS: users insert/select own rows;
  no update/delete.
- (Phase 2) storage for Spotify tokens + fetched signal (top artists/genres/tracks).

## Open implementation details (implementer's discretion)

- OTP resend cooldown / rate limiting on the verify screen.
- Country-code phone input approach + stored format (E.164 recommended).
- Where the onboarding wizard lives (`/onboarding` route) and how ProtectedRoute + a new
  onboarding gate compose.
- Edge function shape for the consent write (captures IP + user_agent from request headers).
