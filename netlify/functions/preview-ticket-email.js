const { createClient } = require('@supabase/supabase-js');

exports.handler = async (event) => {
  const dummyData = {
    fn: "Swastik",
    t: "Design Arena",
    isPaid: true,
    regAt: "08 Apr 2026 | 07:30 am",
    qrImageUrl: "https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=example%40email.com%3ADES2026-5W6TW",
    bid: "DES2026-5W6TW",
    st: "09 Apr 2026 | 10:30 am",
    v: "Nexus Hub | Bengaluru, India",
    eventLink: "#",
    logoUrl: "https://mlcykgpvkqmqrfgbqcqd.supabase.co/storage/v1/object/public/profile-image/profile-c8210c7f-bbd5-448f-a1d8-a400719a2578-1757858943589.png",
    siteName: "Nexus Events",
    siteUrl: "https://nxsevents.in",
    supportEmail: "team@nxsevents.in",
    googleWalletLink: "#"
  };

  const walletButtons = `<tr><td align="center" style="padding-top:20px;padding-bottom:10px"><table cellpadding="0" cellspacing="0" border="0"><tr><td style="padding-right:10px"><a href="#" style="display:inline-block"><img src="https://mlcykgpvkqmqrfgbqcqd.supabase.co/storage/v1/object/public/site-assest/google_wallet.svg" alt="Add to Google Wallet" height="40" style="display:block;border:none"/></a></td><td><a href="#" style="display:inline-block"><img src="https://mlcykgpvkqmqrfgbqcqd.supabase.co/storage/v1/object/public/site-assest/Apple_wallet.svg" alt="Add to Apple Wallet" height="40" style="display:block;border:none"/></a></td></tr></table></td></tr>`;

  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head><body style="margin:0;padding:0;background:#fafafa;color:#131316;font-family:Arial,sans-serif;-webkit-text-size-adjust:100%"><table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:725px;margin:0 auto"><tr><td><table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:725px;border-radius:16px;border:1px solid #eaeaeb;background:#fafafa"><tr><td style="background:#000;color:#fff;border-radius:16px 16px 0 0;padding:16px"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td><table cellpadding="0" cellspacing="0" border="0"><tr><td style="padding-right:10px;vertical-align:middle"><img src="${dummyData.logoUrl}" alt="Nexus Events" width="24" height="24" style="border-radius:8px;display:block"/></td><td style="font-size:18px;font-weight:700;color:#fff;vertical-align:middle">Nexus Events</td></tr></table></td><td align="right"></td></tr></table></td></tr><tr><td style="padding:16px"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="color:#131316;font-size:20px;font-weight:600">Hi ${dummyData.fn},</td></tr><tr><td style="color:#77777e;font-size:14px;padding-top:4px">here are the details.</td></tr><tr><td style="padding-top:16px"><table width="100%" cellpadding="16" cellspacing="0" border="0" style="border-radius:16px;border:1px solid #eaeaeb;background:#fff"><tr><td><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="color:#131316;font-size:18px;font-weight:700">${dummyData.t}</td></tr><tr><td style="color:#77777e;font-size:12px;padding-top:4px">${dummyData.isPaid ? "Paid" : "Free"} ticket</td></tr><tr><td style="color:#77777e;font-size:12px;padding-top:4px">Registered on ${dummyData.regAt}</td></tr></table></td></tr></table></td></tr><tr><td style="padding-top:20px"><table width="100%" cellpadding="16" cellspacing="0" border="0" style="border-radius:16px;border:1px solid #eaeaeb;background:#fff;box-sizing:border-box"><tr><td align="center" style="padding-bottom:8px"><div style="color:#77777e;font-size:12px">Scan this QR code at venue</div></td></tr><tr><td align="center" style="padding-bottom:20px"><table align="center" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:14px;border-radius:24px;background:#fff;border:2px solid #eaeaeb"><img src="${dummyData.qrImageUrl}" alt="QR" width="120" height="120" style="display:block;border-radius:0;border:none"/></td></tr></table></td></tr><tr><td><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td width="50%" valign="top" style="padding-bottom:16px"><div style="color:#77777e;font-size:12px">Booking ID</div><div style="color:#131316;font-size:14px;font-weight:700;margin-top:4px">${dummyData.bid}</div></td><td width="50%" valign="top" style="padding-bottom:16px"><div style="color:#77777e;font-size:12px">Date &amp; Time</div><div style="color:#131316;font-size:14px;font-weight:700;margin-top:4px">${dummyData.st}</div></td></tr><tr><td colspan="2" style="border-top:1px solid #eaeaeb;padding-top:16px;padding-bottom:16px"><div style="color:#77777e;font-size:12px">Venue</div><div style="color:#131316;font-size:14px;font-weight:700;margin-top:4px;white-space:pre-line">${dummyData.v}</div></td></tr></table></td></tr></table></td></tr>${walletButtons}<tr><td style="padding-top:20px"><a href="${dummyData.eventLink}" style="padding:11px 16px;border-radius:12px;border:1px solid #cfcfd3;background:#fff;color:#131316;font-size:14px;font-weight:700;text-decoration:none">View Event</a></td></tr><tr><td style="padding-top:24px;border-top:1px solid #eaeaeb;margin-top:24px"><table width="100%" cellpadding="0" cellspacing="0" border="0" style="color:#77777e;font-size:12px"><tr><td>${dummyData.siteName}</td></tr><tr><td style="padding-top:4px"><a href="${dummyData.siteUrl}" style="color:#6444e4;text-decoration:none">${dummyData.siteUrl.replace(/^https?:\/\//, "")}</a></td></tr><tr><td style="padding-top:4px">Support: <a href="mailto:${dummyData.supportEmail}" style="color:#6444e4;text-decoration:none">${dummyData.supportEmail}</a></td></tr></table></td></tr></table></td></tr></table></td></tr></table></body></html>`;

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'text/html' },
    body: html
  };
};
