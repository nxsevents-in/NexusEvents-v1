# PRD-3 — Payments (Razorpay)

**Status:** Draft · **Date:** 2026-07-16 · **Depends on:** PRD-1, PRD-2

## 1. Summary

Introduces **Razorpay as the single payment gateway for the entire product** — Nexus membership fees, Nexus event tickets, **and** standalone event tickets. The existing manual **UPI-screenshot + human-verification** flow is **retired and migrated** to Razorpay. New Nexus payments start on Razorpay (Phase 1); the standalone/UPI flow is cut over and decommissioned in Phase 2, so the migration is deliberate rather than big-bang.

> **Updated 2026-07-17:** scope changed from "Razorpay for Nexus only, keep UPI" to "Razorpay everywhere, retire UPI."

## 2. Problem

Current payments are manual and high-friction: a user pays via UPI out-of-band, uploads a screenshot, and a host/admin verifies it by hand (`UPIPaymentModal.tsx`, `PaymentVerificationTab.tsx`, Gemini screenshot validation). That cannot support self-serve community membership. Nexus needs real, automated, verifiable online payments.

## 3. Goals

- Collect **one-time membership fees** via Razorpay (Phase 1).
- Collect **Nexus event ticket** payments via Razorpay (Phase 1).
- **Migrate standalone event tickets** onto Razorpay and **retire the manual UPI-screenshot + verification system** (Phase 2).
- **Recurring membership** via Razorpay Subscriptions (Phase 3).
- Server-side payment verification (signature) — no manual screenshot step anywhere.
- Clean records reconciling every Razorpay payment to a membership/registration.

## 4. Non-goals

- Payouts/settlement reporting beyond what the Razorpay dashboard provides.
- Multi-currency (assume INR).
- Preserving the UPI-screenshot flow long-term — it is being decommissioned, not maintained.

## 5. Payment scope — Razorpay everywhere

| Payment | Gateway | Phase |
|---------|---------|-------|
| Nexus membership fee (`one_time`) | **Razorpay** | 1 |
| Ticket for a Nexus-owned event | **Razorpay** | 1 |
| Ticket for a standalone event | **Razorpay** (migrated from UPI) | 2 |
| Nexus membership fee (`recurring`) | **Razorpay Subscriptions** | 3 |

There is no routing rule after migration completes — **all** paid flows go through Razorpay. During Phase 1→2 transition only, standalone events may briefly still use UPI until cutover; new Nexus flows are Razorpay from day one.

## 6. Architecture

Razorpay requires a **server-side secret** (order creation + signature verification). The app already runs **Netlify Functions** (`netlify/functions`, `dev:functions` script) — the natural home for Razorpay server calls. The browser must never hold the Razorpay key secret.

```
Client                 Netlify Function            Razorpay        Supabase
  │  create order  ──────────▶ create order ─────────▶            │
  │  ◀───────────── order_id ◀──────────────────────             │
  │  Razorpay Checkout (client)  ───────────────────▶ pay        │
  │  ◀───────────── payment_id, signature                        │
  │  verify ─────────────────▶ verify signature                  │
  │                            └── on valid ─────────────────────▶ record membership / registration
  │  ◀──────────── success ────┘
```

Also handle the **Razorpay webhook** (server → us) as the source of truth for payment capture, so a dropped client callback doesn't lose a paid membership.

## 7. Data model

Reuse/extend the existing payment tables rather than inventing parallel ones where sensible.

- **`payments`** (exists) — add columns to record gateway payments: `provider` (`razorpay`|`upi`), `razorpay_order_id`, `razorpay_payment_id`, `razorpay_signature`, `amount`, `currency`, `status` (`created`|`captured`|`failed`|`refunded`), `purpose` (`membership`|`ticket`), `nexus_id?`, `event_id?`, `user_id`.
- **`nexus_members.payment_id`** → links an active membership to its capture (PRD-1).
- **`event_attendees`** — existing payment-status fields represent Razorpay capture for Nexus events (instead of screenshot verification).
- Razorpay **subscription** fields (Phase 3): `razorpay_subscription_id`, `current_period_end` on the member record.

*(Exact column reconciliation with the current `payments`/`transactions`/`payment_history` schema is an implementation task — this PRD specifies intent.)*

## 8. Flows

### 8.1 Paid membership (one-time)
1. Visitor passes gates (PRD-2) → "Join for ₹X".
2. Netlify Function creates a Razorpay **order** (amount = `membership_fee`, `purpose=membership`, `nexus_id`).
3. Client opens Razorpay Checkout → user pays.
4. Client sends `payment_id`+`signature` → Function **verifies signature** → writes `payments` (captured) + `nexus_members` (active).
5. Webhook independently confirms capture (idempotent upsert).

### 8.2 Paid Nexus event ticket
Same as above with `purpose=ticket`, `event_id`; on success writes/updates `event_attendees` payment status. Coupons (existing `coupons` table) may apply — reuse discount logic, compute final amount server-side.

### 8.3 Recurring membership (Phase 3)
Create a Razorpay **Plan** + **Subscription**; store `subscription_id`; renewals/expiry driven by webhooks; `nexus_members.expires_at` maintained; expiry → `status=expired`.

## 9. Functional requirements

- **FR-1** Amounts are computed/validated **server-side** (never trust client-sent price).
- **FR-2** Payment signature is verified server-side before granting membership/registration.
- **FR-3** A Razorpay webhook reconciles captures idempotently (no double-grant, no lost grant).
- **FR-4** A failed/abandoned payment leaves no active membership/registration.
- **FR-5** Razorpay keys' secret lives only in Netlify Function env; client uses the public key + order id.
- **FR-6** After migration, all paid flows (membership, Nexus tickets, standalone tickets) use Razorpay; the UPI-screenshot flow and manual verification are removed.
- **FR-7** Every grant traces to a `payments` row (auditable), regardless of purpose.
- **FR-8** Migration preserves historical payment records — old UPI/`payment_history` rows remain readable/auditable after the flow is retired.

## 9a. Retiring the UPI-screenshot flow (Phase 2)

The current manual system is large and load-bearing — retiring it is a real project, not a delete:

**Components/flows to decommission after cutover:**
- `UPIPaymentModal.tsx` (~80 KB), `PaymentChoiceModal.tsx`, `OfflinePaymentModal.tsx`
- Manual verification: `PaymentVerificationModal.tsx`, `PaymentVerificationTab.tsx`, `TransactionVerificationModal.tsx`
- Gemini screenshot validation and duplicate-transaction checks
- Host-facing "verify payment" queues in `EventManage.tsx` / `AdminDashboard.tsx`

**Migration steps:**
1. Ship Razorpay ticket payment for standalone events behind a flag.
2. Dual-run: new registrations use Razorpay; in-flight UPI verifications drain.
3. Once no pending UPI verifications remain, flip all standalone events to Razorpay.
4. Remove the UPI UI + verification code; **keep historical `payment_history`/screenshot records** read-only for audit.

**Risks:** the UPI flow encodes real edge cases (offline payment, coupon interplay, crash-recovery). Cutover must not strand a mid-payment user or lose an unverified-but-paid registration. This is why it's a deliberate Phase 2, not bundled into Phase 1.

## 10. Reuse map

- Server calls → `netlify/functions` (pattern already in repo; `netlify dev`).
- Coupons/discounts → existing `coupons` + discount logic in `UPIPaymentModal.tsx`/`CouponManagement.tsx` (extract the calc so both flows share it).
- Payment history UI → `PaymentHistoryTab.tsx` can gain a Razorpay source.
- Build payment access as a module (repository-style) — do not scatter Razorpay calls across pages.

## 11. Open questions

1. **Refunds/chargebacks** — in MVP scope? Manual via Razorpay dashboard, or in-app?
2. Razorpay account & KYC — who owns the merchant account; single account for all Nexuses or per-owner (Razorpay Route/marketplace)? **Big decision** — per-owner payouts imply Razorpay Route.
3. Platform fee / commission on membership & tickets — does the platform take a cut?
4. Tax/GST invoicing requirements for paid memberships?
5. Failure UX: retry, and how long a `created` order stays claimable.
