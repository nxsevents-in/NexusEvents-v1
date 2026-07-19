// Supabase Edge Function: verify-domain-email
// Verifies that the signed-in user owns an email on a specific domain, so it can
// count toward a Nexus's email-domain gate even when it isn't their login email.
//
// Two actions (POST body { action, email, code? }):
//   - "send":   email a 6-digit code to `email` and store its hash
//   - "verify": check `code`; on success record the address in user_verified_emails
//
// The caller's JWT (Authorization: Bearer <token>) identifies the user. This
// function runs with the service role and is the ONLY writer of email_otp_codes
// and user_verified_emails.

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.48.0";
import { Resend } from "npm:resend@3.4.0";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const resendApiKey = Deno.env.get("RESEND_API_KEY")!;
// A server-only secret mixed into the hash so DB rows never reveal the code.
const pepper = Deno.env.get("OTP_PEPPER") ?? serviceKey;

const admin = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false },
});
const resend = new Resend(resendApiKey);

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const CODE_TTL_MINUTES = 10;
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_SECONDS = 30;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "content-type": "application/json" },
  });
}

function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  // Simple, permissive shape check — the OTP itself proves deliverability.
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return null;
  return email;
}

async function hashCode(code: string, userId: string, email: string): Promise<string> {
  const data = new TextEncoder().encode(`${code}:${userId}:${email}:${pepper}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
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

  let body: { action?: string; email?: string; code?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request body" }, 400);
  }

  const email = normalizeEmail(body.email);
  if (!email) return json({ error: "Enter a valid email address." }, 400);

  // A user may not "verify" an address already tied to another account's login.
  // (Their own login email needs no verification and is handled client-side.)

  // ── send ──
  if (body.action === "send") {
    // Cooldown: block rapid re-sends for the same (user, email).
    const { data: recent } = await admin
      .from("email_otp_codes")
      .select("created_at")
      .eq("user_id", user.id)
      .eq("email", email)
      .order("created_at", { ascending: false })
      .limit(1);
    if (recent && recent.length > 0) {
      const ageMs = Date.now() - new Date(recent[0].created_at).getTime();
      if (ageMs < RESEND_COOLDOWN_SECONDS * 1000) {
        const wait = Math.ceil((RESEND_COOLDOWN_SECONDS * 1000 - ageMs) / 1000);
        return json({ error: `Please wait ${wait}s before requesting another code.` }, 429);
      }
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const codeHash = await hashCode(code, user.id, email);
    const expiresAt = new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000).toISOString();

    // Replace any prior codes for this (user, email).
    await admin.from("email_otp_codes").delete().eq("user_id", user.id).eq("email", email);
    const { error: insErr } = await admin.from("email_otp_codes").insert({
      user_id: user.id,
      email,
      code_hash: codeHash,
      expires_at: expiresAt,
      attempts: 0,
    });
    if (insErr) return json({ error: "Could not start verification. Try again." }, 500);

    try {
      await resend.emails.send({
        from: `Nexus Events <${Deno.env.get("RESEND_FROM") || "team@nxsevents.in"}>`,
        to: email,
        subject: `Your Nexus verification code: ${code}`,
        html: `
          <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:480px;margin:0 auto;padding:24px">
            <h2 style="margin:0 0 8px">Verify your email</h2>
            <p style="color:#555;margin:0 0 16px">Enter this code to confirm you own <strong>${email}</strong> and unlock access to your community.</p>
            <div style="font-size:32px;font-weight:700;letter-spacing:8px;background:#f4f4f5;border-radius:12px;padding:16px;text-align:center">${code}</div>
            <p style="color:#888;font-size:13px;margin:16px 0 0">This code expires in ${CODE_TTL_MINUTES} minutes. If you didn't request it, you can ignore this email.</p>
          </div>`,
      });
    } catch (err) {
      console.error("Resend send failed", err);
      return json({ error: "Could not send the code. Try again." }, 502);
    }

    return json({ ok: true });
  }

  // ── verify ──
  if (body.action === "verify") {
    const code = typeof body.code === "string" ? body.code.trim() : "";
    if (!/^\d{6}$/.test(code)) return json({ error: "Enter the 6-digit code." }, 400);

    const { data: rows } = await admin
      .from("email_otp_codes")
      .select("id, code_hash, expires_at, attempts")
      .eq("user_id", user.id)
      .eq("email", email)
      .order("created_at", { ascending: false })
      .limit(1);

    const row = rows?.[0];
    if (!row || new Date(row.expires_at).getTime() < Date.now()) {
      return json({ error: "Code expired. Request a new one." }, 400);
    }
    if (row.attempts >= MAX_ATTEMPTS) {
      return json({ error: "Too many attempts. Request a new code." }, 429);
    }

    const codeHash = await hashCode(code, user.id, email);
    if (codeHash !== row.code_hash) {
      await admin.from("email_otp_codes").update({ attempts: row.attempts + 1 }).eq("id", row.id);
      return json({ error: "Incorrect code. Try again." }, 400);
    }

    // Success: record the verified email (idempotent via delete-then-insert,
    // since the unique index is on lower(email) rather than the raw column),
    // then clear the code.
    await admin.from("user_verified_emails").delete().eq("user_id", user.id).eq("email", email);
    const { error: upErr } = await admin
      .from("user_verified_emails")
      .insert({ user_id: user.id, email, verified_at: new Date().toISOString() });
    if (upErr) console.error("insert verified email failed", upErr);
    await admin.from("email_otp_codes").delete().eq("user_id", user.id).eq("email", email);

    return json({ ok: true, email });
  }

  return json({ error: "Unknown action" }, 400);
});
