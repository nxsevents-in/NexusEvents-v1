// Supabase Edge Function: record-consent
// Appends rows to the append-only public.user_consents ledger during onboarding
// (and later, when a user changes a consent in settings).
//
// Why an edge function rather than a direct client insert: we capture a
// trustworthy ip_address from the request headers, which the browser cannot
// self-report. The current policy_version is also stamped SERVER-SIDE so a
// client cannot backdate or forge which version it agreed to. This function
// runs with the service role and is the ONLY writer of user_consents.
//
// POST body { consents: { terms, privacy, marketing, data_processing }, action? }
//   - each consent is a boolean; `action` defaults to "granted"
//   - Terms and Privacy are REQUIRED to be true when action === "granted"
//   - one row is written per consent whose boolean is true
// The caller's JWT (Authorization: Bearer <token>) identifies the user.

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.48.0";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const admin = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false },
});

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Current policy versions. Bump a value when that policy's text materially
// changes; the ledger then records the new version on subsequent consents.
// Keep in sync with src/utils/onboarding.ts (POLICY_VERSIONS).
const POLICY_VERSIONS: Record<ConsentType, string> = {
  terms: "terms-2026-08-01",
  privacy: "privacy-2026-08-01",
  marketing: "marketing-2026-08-01",
  data_processing: "data-processing-2026-08-01",
};

type ConsentType = "terms" | "privacy" | "marketing" | "data_processing";
const CONSENT_TYPES: ConsentType[] = ["terms", "privacy", "marketing", "data_processing"];
const REQUIRED: ConsentType[] = ["terms", "privacy"];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "content-type": "application/json" },
  });
}

// First public IP from x-forwarded-for (client, proxy1, ...). Returns null when
// unparseable so the insert stores NULL rather than failing the inet cast.
function clientIp(req: Request): string | null {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip");
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { status: 200, headers: CORS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  // ── Authenticate the caller ──
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Not authenticated" }, 401);
  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData?.user) return json({ error: "Not authenticated" }, 401);
  const user = userData.user;

  let body: { consents?: Partial<Record<ConsentType, unknown>>; action?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request body" }, 400);
  }

  const action = body.action === "withdrawn" ? "withdrawn" : "granted";
  const consents = body.consents ?? {};

  // Normalize to the set of consent types being acted on (boolean true).
  const acting = CONSENT_TYPES.filter((t) => consents[t] === true);

  // Required consents must be present when granting during onboarding.
  if (action === "granted") {
    const missing = REQUIRED.filter((t) => !acting.includes(t));
    if (missing.length > 0) {
      return json({ error: `Missing required consent: ${missing.join(", ")}` }, 400);
    }
  }

  if (acting.length === 0) {
    return json({ error: "No consents provided." }, 400);
  }

  const ip = clientIp(req);
  const userAgent = req.headers.get("user-agent");
  const grantedAt = new Date().toISOString();

  const rows = acting.map((t) => ({
    user_id: user.id,
    consent_type: t,
    action,
    policy_version: POLICY_VERSIONS[t],
    ip_address: ip,
    user_agent: userAgent,
    granted_at: grantedAt,
  }));

  const { error: insErr } = await admin.from("user_consents").insert(rows);
  if (insErr) {
    console.error("record-consent insert failed", insErr);
    return json({ error: "Could not record consent. Try again." }, 500);
  }

  return json({ ok: true, recorded: acting });
});
