// Supabase Edge Function: send-ticket-email
// Sends a simple HTML ticket email via Resend when a user registers for an event.
// - For free events: called immediately after RSVP succeeds
// - For paid events: called after payment is verified

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.48.0";
import { Resend } from "npm:resend@3.4.0";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const resendApiKey = Deno.env.get("RESEND_API_KEY")!;

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false },
});

const resend = new Resend(resendApiKey);

type RequestBody = {
  eventId: string;
  attendeeId: string;
  type: "free" | "paid-confirmed" | "payment-rejected";
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      status: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers":
          "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  if (req.method !== "POST") {
    return new Response("Method not allowed", {
      status: 405,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers":
          "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  try {
    const body = (await req.json()) as Partial<RequestBody>;
    const { eventId, attendeeId, type } = body;

    if (!eventId || !attendeeId || typeof eventId !== "string" || typeof attendeeId !== "string") {
      return new Response("Missing eventId or attendeeId", {
        status: 400,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers":
            "authorization, x-client-info, apikey, content-type",
        },
      });
    }

    // Load attendee
    const { data: attendee, error: attendeeError } = await supabase
      .from("event_attendees")
      .select("id, user_id, ticket_id, created_at, payment_status, ai_validation_reason")
      .eq("id", attendeeId)
      .single();

    if (attendeeError || !attendee) {
      console.error("send-ticket-email: attendee error", attendeeError);
      return new Response("Attendee not found", {
        status: 404,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers":
            "authorization, x-client-info, apikey, content-type",
        },
      });
    }

    // Load profile (for name & email)
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("full_name, email")
      // profiles.user_id exists in migrations; fall back to id if needed
      .or(`user_id.eq.${attendee.user_id},id.eq.${attendee.user_id}`)
      .maybeSingle();

    const email = profile?.email;
    const name = profile?.full_name || "Guest";
    const firstName = name.split(" ")[0] || "there";

    if (!email) {
      console.warn("send-ticket-email: attendee has no email", attendeeId);
      return new Response("Attendee has no email", {
        status: 400,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers":
            "authorization, x-client-info, apikey, content-type",
        },
      });
    }

    // Load event
    const { data: event, error: eventError } = await supabase
      .from("events")
      .select("id, title, start_date, location, slug, is_virtual, ticket_price")
      .eq("id", eventId)
      .single();

    if (eventError || !event) {
      console.error("send-ticket-email: event error", eventError);
      return new Response("Event not found", {
        status: 404,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers":
            "authorization, x-client-info, apikey, content-type",
        },
      });
    }

    const formatDateTime = (value?: string | null) =>
      value
        ? new Date(value).toLocaleString("en-IN", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "Asia/Kolkata",
          })
        : "";

    const start = event.start_date ? formatDateTime(event.start_date) : "TBA";
    const registeredAt = attendee.created_at ? formatDateTime(attendee.created_at) : "";

    const baseUrl =
      Deno.env.get("PUBLIC_SITE_URL") ?? "https://nxsevents.in";
    const eventLink = `${baseUrl}/event/${event.id}`;

    const isPaid =
      event.ticket_price !== null &&
      typeof event.ticket_price !== "undefined" &&
      Number(event.ticket_price) > 0;

    let subject = "Registration successful";
    if (type === "payment-rejected") {
      subject = `Payment Update: Action Required for ${event.title}`;
    }

    const esc = (s: string) =>
      String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    const venue = event.location || (event.is_virtual ? "Online event" : "TBA");
    const bookingId = attendee.ticket_id ?? attendee.id;
    const t = esc(event.title ?? "");
    const fn = esc(firstName);
    const v = esc(venue);
    const bid = esc(String(bookingId));
    const st = esc(start);
    const regAt = esc(registeredAt || "-");

    const siteUrl = baseUrl.replace(/\/$/, "");
    const googleWalletLink = `${siteUrl}/.netlify/functions/google-wallet-pass?attendeeId=${attendeeId}&eventId=${eventId}`;
    const appleWalletLink = `${siteUrl}/.netlify/functions/apple-wallet-pass?attendeeId=${attendeeId}&eventId=${eventId}`;
    const walletButtons = `<tr><td align="center" style="padding-top:20px;padding-bottom:10px"><table cellpadding="0" cellspacing="0" border="0"><tr><td style="padding-right:10px"><a href="${googleWalletLink}" style="display:inline-block"><img src="https://mlcykgpvkqmqrfgbqcqd.supabase.co/storage/v1/object/public/site-assest/google_wallet.svg" alt="Add to Google Wallet" height="40" style="display:block;border:none"/></a></td><td><a href="${appleWalletLink}" style="display:inline-block"><img src="https://mlcykgpvkqmqrfgbqcqd.supabase.co/storage/v1/object/public/site-assest/Apple_wallet.svg" alt="Add to Apple Wallet" height="40" style="display:block;border:none"/></a></td></tr></table></td></tr>`;

    const siteName = "Nexus Events";
    const supportEmail = "team@nxsevents.in";
    const logoUrl =
      "https://mlcykgpvkqmqrfgbqcqd.supabase.co/storage/v1/object/public/profile-image/profile-c8210c7f-bbd5-448f-a1d8-a400719a2578-1757858943589.png";
    const defaultAddressLocality =
      Deno.env.get("DEFAULT_EVENT_ADDRESS_LOCALITY") || "Online";
    const defaultAddressRegion =
      Deno.env.get("DEFAULT_EVENT_ADDRESS_REGION") || "Online";
    const defaultAddressCountry =
      Deno.env.get("DEFAULT_EVENT_ADDRESS_COUNTRY") || "IN";
    const defaultPostalCode =
      Deno.env.get("DEFAULT_EVENT_POSTAL_CODE") || "000000";

    const findPostalCode = (value: string) => {
      const match = value.match(/\b\d{5,6}\b/);
      return match ? match[0] : "";
    };

    const buildLocationSchema = () => {
      if (event.is_virtual) {
        return {
          "@type": "Place",
          name: "Online event",
          address: {
            "@type": "PostalAddress",
            streetAddress: "Online event",
            addressLocality: defaultAddressLocality,
            addressRegion: defaultAddressRegion,
            postalCode: defaultPostalCode,
            addressCountry: defaultAddressCountry,
          },
        };
      }

      const raw = String(event.location ?? "").trim();
      const [venueName, venueAddress] = raw.includes(" | ")
        ? raw.split(" | ").map((part) => part.trim())
        : ["", raw];
      const locationText = venueAddress || raw;
      const parts = locationText.split(",").map((part) => part.trim()).filter(Boolean);
      const postalCode = findPostalCode(locationText) || defaultPostalCode;
      const normalizeRegion = (value: string) =>
        value.replace(postalCode, "").trim() || defaultAddressRegion;
      const normalizeCountry = (value: string) =>
        value.replace(postalCode, "").trim() || defaultAddressCountry;

      const addressCountry =
        parts.length >= 1
          ? normalizeCountry(parts[parts.length - 1])
          : defaultAddressCountry;
      const addressRegion =
        parts.length >= 2
          ? normalizeRegion(parts[parts.length - 2])
          : defaultAddressRegion;
      const addressLocality =
        parts.length >= 3 ? parts[parts.length - 3] : defaultAddressLocality;
      const streetAddress =
        parts.length >= 4 ? parts.slice(0, -3).join(", ") : (parts[0] ?? "TBA");

      return {
        "@type": "Place",
        name: venueName || raw || "TBA",
        address: {
          "@type": "PostalAddress",
          streetAddress,
          addressLocality,
          addressRegion,
          postalCode,
          addressCountry,
        },
      };
    };

    let html = "";

    if (type === "payment-rejected") {
      // Rejection Email Template
      const fullReason = attendee.ai_validation_reason || "Please check with the host for details.";
      let hostNotes = "";
      let aiAnalysis = "";

      if (fullReason.includes(" | Host Notes: ")) {
        const parts = fullReason.split(" | Host Notes: ");
        aiAnalysis = parts[0];
        hostNotes = parts[1];
      } else {
        hostNotes = fullReason;
      }

      html = `<!DOCTYPE html><html><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head><body style="margin:0;padding:0;background:#fafafa;color:#131316;font-family:Arial,sans-serif;-webkit-text-size-adjust:100%"><table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:725px;margin:0 auto"><tr><td><table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:725px;border-radius:16px;border:1px solid #eaeaeb;background:#fafafa"><tr><td style="background:#000;color:#fff;border-radius:16px 16px 0 0;padding:16px"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td><table cellpadding="0" cellspacing="0" border="0"><tr><td style="padding-right:10px;vertical-align:middle"><img src="${logoUrl}" alt="Nexus Events" width="24" height="24" style="border-radius:8px;display:block"/></td><td style="font-size:18px;font-weight:700;color:#fff;vertical-align:middle">Nexus Events</td></tr></table></td><td align="right"></td></tr></table></td></tr><tr><td style="padding:16px"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="color:#131316;font-size:20px;font-weight:600">Hi ${fn},</td></tr><tr><td style="color:#77777e;font-size:14px;padding-top:4px">Regarding your payment for <strong>${t}</strong>.</td></tr><tr><td style="padding-top:20px"><table width="100%" cellpadding="16" cellspacing="0" border="0" style="border-radius:16px;border:1px solid #fee2e2;background:#fef2f2"><tr><td><div style="color:#991b1b;font-size:16px;font-weight:700;margin-bottom:8px">Payment Verification Failed</div><div style="color:#b91c1c;font-size:14px;line-height:1.5">Unfortunately, your payment verification was not successful. As a result, your registration is not yet confirmed.</div></td></tr></table></td></tr><tr><td style="padding-top:16px"><div style="color:#77777e;font-size:11px;font-weight:700;text-transform:uppercase;margin-bottom:4px">Reason provided by host</div><div style="color:#131316;font-size:14px;background:#fff;border:1px solid #eaeaeb;padding:12px;border-radius:10px;font-style:italic">"${esc(hostNotes)}"</div></td></tr>${aiAnalysis ? `<tr><td style="padding-top:16px"><div style="color:#77777e;font-size:11px;font-weight:700;text-transform:uppercase;margin-bottom:4px">AI Analysis Snippet</div><div style="color:#77777e;font-size:12px;background:#f9fafb;border:1px solid #eaeaeb;padding:10px;border-radius:8px">${esc(aiAnalysis)}</div></td></tr>` : ""}<tr><td style="padding-top:24px"><div style="color:#131316;font-size:15px;font-weight:600">What should you do?</div><div style="color:#77777e;font-size:14px;padding-top:4px;line-height:1.5">1. Open the app and go to the event page.<br/>2. Cancel your current registration.<br/>3. Re-register and upload a valid payment screenshot.</div></td></tr><tr><td style="padding-top:24px"><table cellpadding="0" cellspacing="0" border="0"><tr><td><a href="${eventLink}" style="padding:12px 24px;border-radius:12px;background:#131316;color:#fff;font-size:14px;font-weight:700;text-decoration:none;display:inline-block">Go to Event Page</a></td></tr></table></td></tr><tr><td style="padding-top:24px;border-top:1px solid #eaeaeb;margin-top:24px"><table width="100%" cellpadding="0" cellspacing="0" border="0" style="color:#77777e;font-size:12px"><tr><td>${siteName}</td></tr><tr><td style="padding-top:4px"><a href="${siteUrl}" style="color:#6444e4;text-decoration:none">${siteUrl.replace(/^https?:\/\//, "")}</a></td></tr><tr><td style="padding-top:4px">Support: <a href="mailto:${supportEmail}" style="color:#6444e4;text-decoration:none">${supportEmail}</a></td></tr></table></td></tr></table></td></tr></table></td></tr></table></body></html>`;
    } else {
      // Standard Ticket Template
      const qrPayload = `${email}:${attendee.ticket_id ?? attendee.id}`;
      const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(qrPayload)}`;

      const reservationSchema = {
        "@context": "http://schema.org",
        "@type": "EventReservation",
        reservationNumber: String(bookingId),
        reservationStatus: "http://schema.org/Confirmed",
        underName: {
          "@type": "Person",
          name,
          email,
        },
        reservationFor: {
          "@type": "Event",
          name: event.title ?? "Event",
          startDate: event.start_date ?? undefined,
          location: buildLocationSchema(),
          url: eventLink,
        },
        bookingTime: attendee.created_at ?? undefined,
        ticketToken: `qrCode:${qrPayload}`,
        ticketNumber: String(bookingId),
        numSeats: 1,
      };

      const emailMessageSchema = {
        "@context": "http://schema.org",
        "@type": "EmailMessage",
        url: eventLink,
        potentialAction: {
          "@type": "ViewAction",
          target: {
            "@type": "EntryPoint",
            url: eventLink,
          },
          name: "View Event",
        },
        description: `View details for ${event.title ?? "your event"}`,
      };

      const structuredData = `<script type="application/ld+json">${JSON.stringify(
        reservationSchema,
      )}</script><script type="application/ld+json">${JSON.stringify(
        emailMessageSchema,
      )}</script>`;

      html = `<!DOCTYPE html><html><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head><body style="margin:0;padding:0;background:#fafafa;color:#131316;font-family:Arial,sans-serif;-webkit-text-size-adjust:100%">${structuredData}<table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:725px;margin:0 auto"><tr><td><table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:725px;border-radius:16px;border:1px solid #eaeaeb;background:#fafafa"><tr><td style="background:#000;color:#fff;border-radius:16px 16px 0 0;padding:16px"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td><table cellpadding="0" cellspacing="0" border="0"><tr><td style="padding-right:10px;vertical-align:middle"><img src="${logoUrl}" alt="Nexus Events" width="24" height="24" style="border-radius:8px;display:block"/></td><td style="font-size:18px;font-weight:700;color:#fff;vertical-align:middle">Nexus Events</td></tr></table></td><td align="right"></td></tr></table></td></tr><tr><td style="padding:16px"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="color:#131316;font-size:20px;font-weight:600">Hi ${fn},</td></tr><tr><td style="color:#77777e;font-size:14px;padding-top:4px">here are the details.</td></tr><tr><td style="padding-top:16px"><table width="100%" cellpadding="16" cellspacing="0" border="0" style="border-radius:16px;border:1px solid #eaeaeb;background:#fff"><tr><td><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="color:#131316;font-size:18px;font-weight:700">${t}</td></tr><tr><td style="color:#77777e;font-size:12px;padding-top:4px">${isPaid ? "Paid" : "Free"} ticket</td></tr><tr><td style="color:#77777e;font-size:12px;padding-top:4px">Registered on ${regAt}</td></tr></table></td></tr></table></td></tr><tr><td style="padding-top:20px"><table width="100%" cellpadding="16" cellspacing="0" border="0" style="border-radius:16px;border:1px solid #eaeaeb;background:#fff;box-sizing:border-box"><tr><td align="center" style="padding-bottom:8px"><div style="color:#77777e;font-size:12px">Scan this QR code at venue</div></td></tr><tr><td align="center" style="padding-bottom:20px"><table align="center" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:14px;border-radius:24px;background:#fff;border:2px solid #eaeaeb"><img src="${qrImageUrl}" alt="QR" width="120" height="120" style="display:block;border-radius:0;border:none"/></td></tr></table></td></tr><tr><td><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td width="50%" valign="top" style="padding-bottom:16px"><div style="color:#77777e;font-size:12px">Booking ID</div><div style="color:#131316;font-size:14px;font-weight:700;margin-top:4px">${bid}</div></td><td width="50%" valign="top" style="padding-bottom:16px"><div style="color:#77777e;font-size:12px">Date &amp; Time</div><div style="color:#131316;font-size:14px;font-weight:700;margin-top:4px">${st}</div></td></tr><tr><td colspan="2" style="border-top:1px solid #eaeaeb;padding-top:16px;padding-bottom:16px"><div style="color:#77777e;font-size:12px">Venue</div><div style="color:#131316;font-size:14px;font-weight:700;margin-top:4px;white-space:pre-line">${v}</div></td></tr></table></td></tr></table></td></tr>${walletButtons}<tr><td style="padding-top:20px"><a href="${eventLink}" style="padding:11px 16px;border-radius:12px;border:1px solid #cfcfd3;background:#fff;color:#131316;font-size:14px;font-weight:700;text-decoration:none">View Event</a></td></tr><tr><td style="padding-top:24px;border-top:1px solid #eaeaeb;margin-top:24px"><table width="100%" cellpadding="0" cellspacing="0" border="0" style="color:#77777e;font-size:12px"><tr><td>${siteName}</td></tr><tr><td style="padding-top:4px"><a href="${siteUrl}" style="color:#6444e4;text-decoration:none">${siteUrl.replace(/^https?:\/\//, "")}</a></td></tr><tr><td style="padding-top:4px">Support: <a href="mailto:${supportEmail}" style="color:#6444e4;text-decoration:none">${supportEmail}</a></td></tr></table></td></tr></table></td></tr></table></td></tr></table></body></html>`;
    }

    await resend.emails.send({
      from: `Nexus Events <${Deno.env.get("RESEND_FROM") || "team@nxsevents.in"}>`,
      to: email,
      subject,
      html,
    });

    return new Response("ok", {
      status: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers":
          "authorization, x-client-info, apikey, content-type",
      },
    });
  } catch (error) {
    console.error("send-ticket-email: unexpected error", error);
    return new Response("Internal error", {
      status: 500,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers":
          "authorization, x-client-info, apikey, content-type",
      },
    });
  }
});
