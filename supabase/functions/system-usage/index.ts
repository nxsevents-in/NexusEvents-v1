// Supabase Edge Function: system-usage
// Returns usage-style metrics for external services used by Nexus Events:
// - Netlify build minutes (approx, based on recent builds)
// - Resend email usage (from API quota headers)
// - Supabase storage usage (sum of object metadata sizes)
//
// This function is designed so you can wire in real provider
// tokens via environment variables without exposing them to the client.

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.48.0";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const resendApiKey = Deno.env.get("RESEND_API_KEY");
const netlifyAccessToken = Deno.env.get("NETLIFY_ACCESS_TOKEN");
const netlifySiteId = Deno.env.get("NETLIFY_SITE_ID");

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { persistSession: false },
});

type UsageResponse = {
  netlify: {
    buildMinutesUsed: number | null;
    sampleBuildCount: number | null;
    configured: boolean;
    error: string | null;
  };
  resend: {
    dailyUsed: number | null;
    monthlyUsed: number | null;
    configured: boolean;
    error: string | null;
  };
  supabase: {
    storageBytesUsed: number | null;
    configured: boolean;
    error: string | null;
  };
};

async function getResendUsage() {
  if (!resendApiKey) {
    return {
      dailyUsed: null,
      monthlyUsed: null,
      configured: false,
      error: "RESEND_API_KEY missing",
    };
  }

  try {
    // Count emails from a rolling 30‑day window: from "one month ago" up to now.
    const now = new Date();
    const windowStart = new Date(now);
    windowStart.setMonth(windowStart.getMonth() - 1);
    const windowEnd = now;
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    let monthlyCount = 0;
    let dailyCount = 0;
    let cursor: string | null = null;
    const maxPages = 10;
    let pages = 0;

    while (pages < maxPages) {
      const url = new URL("https://api.resend.com/emails");
      url.searchParams.set("limit", "100");
      if (cursor) {
        url.searchParams.set("cursor", cursor);
      }

      const res = await fetch(url.toString(), {
        method: "GET",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
        },
      });

      if (!res.ok) {
        const body = await res.text();
        console.error("system-usage: Resend API error", res.status, body);
        return {
          dailyUsed: null,
          monthlyUsed: null,
          configured: true,
          error: `Resend API ${res.status}`,
        };
      }

      const payload: any = await res.json();
      const items: any[] = Array.isArray(payload?.data) ? payload.data : [];

      if (!items.length) {
        break;
      }

      for (const email of items) {
        const createdAtRaw = (email as any)?.created_at ?? (email as any)?.createdAt;
        const createdAt = createdAtRaw ? new Date(createdAtRaw) : null;
        if (!createdAt) continue;

        if (createdAt >= windowStart && createdAt <= windowEnd) {
          monthlyCount += 1;
          if (createdAt >= todayStart) {
            dailyCount += 1;
          }
        }

        // If we've gone before the start of the window, we can stop early
        if (createdAt < windowStart) {
          pages = maxPages;
          break;
        }
      }

      const hasMore = Boolean(payload?.has_more);
      cursor =
        hasMore && typeof payload?.last_id === "string"
          ? String(payload.last_id)
          : null;

      pages += 1;
      if (!hasMore || !cursor) {
        break;
      }
    }

    return {
      dailyUsed: dailyCount,
      monthlyUsed: monthlyCount,
      configured: true,
      error: null,
    };
  } catch (error) {
    console.error("system-usage: Resend usage error", error);
    return {
      dailyUsed: null,
      monthlyUsed: null,
      configured: true,
      error: "Resend request failed",
    };
  }
}

async function getNetlifyUsage() {
  if (!netlifyAccessToken || !netlifySiteId) {
    return {
      buildMinutesUsed: null,
      sampleBuildCount: null,
      configured: false,
      error: "NETLIFY_ACCESS_TOKEN or NETLIFY_SITE_ID missing",
    };
  }

  try {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    let page = 1;
    const perPage = 30; // Netlify max per_page
    let totalSeconds = 0;
    let inMonthCount = 0;

    // Page through all deploys in the current month
    while (true) {
      const res = await fetch(
        `https://api.netlify.com/api/v1/sites/${netlifySiteId}/deploys?per_page=${perPage}&page=${page}`,
        {
          headers: {
            Authorization: `Bearer ${netlifyAccessToken}`,
          },
        },
      );

      if (!res.ok) {
        console.error("system-usage: Netlify deploys error", await res.text());
        return {
          buildMinutesUsed: null,
          sampleBuildCount: null,
          configured: true,
          error: `Netlify API ${res.status}`,
        };
      }

      const deploys: Array<{ deploy_time?: number | null; created_at?: string }> =
        await res.json();

      if (!deploys.length) {
        break;
      }

      for (const d of deploys) {
        const createdAt = d.created_at ? new Date(d.created_at) : null;
        if (!createdAt || createdAt < monthStart || createdAt >= monthEnd) {
          continue;
        }

        inMonthCount += 1;
        if (typeof d.deploy_time === "number") {
          totalSeconds += d.deploy_time;
        }
      }

      // If the oldest deploy on this page is before the month, we can stop
      const oldest = deploys[deploys.length - 1]?.created_at
        ? new Date(deploys[deploys.length - 1].created_at as string)
        : null;
      if (!oldest || oldest < monthStart) {
        break;
      }

      page += 1;
    }

    return {
      buildMinutesUsed: totalSeconds / 60,
      sampleBuildCount: inMonthCount,
      configured: true,
      error: null,
    };
  } catch (error) {
    console.error("system-usage: Netlify usage error", error);
    return {
      buildMinutesUsed: null,
      sampleBuildCount: null,
      configured: true,
      error: "Netlify request failed",
    };
  }
}

async function getSupabaseStorageUsage() {
  try {
    // Approximate total storage usage by listing objects via the Storage API.
    // This is supported on hosted Supabase projects, unlike querying storage.objects directly.
    const { data: buckets, error: bucketError } = await supabase.storage.listBuckets();

    if (bucketError) {
      console.error("system-usage: Supabase listBuckets error", bucketError);
      return {
        storageBytesUsed: null,
        configured: true,
        error: "Supabase listBuckets failed",
      };
    }

    let totalBytes = 0;

    for (const bucket of buckets ?? []) {
      // For each bucket, list up to 1000 objects (light-weight approximation).
      const { data: objects, error: listError } = await supabase.storage
        .from(bucket.id)
        .list("", { limit: 1000, offset: 0 });

      if (listError) {
        console.error(
          `system-usage: Supabase list objects error for bucket ${bucket.id}`,
          listError,
        );
        continue;
      }

      for (const obj of objects ?? []) {
        const size = (obj as any).metadata?.size ?? (obj as any).size;
        const n = typeof size === "number" ? size : Number(size ?? 0);
        if (Number.isFinite(n)) {
          totalBytes += n;
        }
      }
    }

    return { storageBytesUsed: totalBytes, configured: true, error: null };
  } catch (error) {
    console.error("system-usage: Supabase storage unexpected error", error);
    return {
      storageBytesUsed: null,
      configured: true,
      error: "Supabase storage request failed",
    };
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      status: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers":
          "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  if (req.method !== "GET") {
    return new Response("Method not allowed", {
      status: 405,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers":
          "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  try {
    const [resend, netlify, supabaseUsage] = await Promise.all([
      getResendUsage(),
      getNetlifyUsage(),
      getSupabaseStorageUsage(),
    ]);

    const payload: UsageResponse = {
      netlify,
      resend,
      supabase: supabaseUsage,
    };

    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers":
          "authorization, x-client-info, apikey, content-type",
      },
    });
  } catch (error) {
    console.error("system-usage: unexpected error", error);

    return new Response(
      JSON.stringify({
        error: "Failed to load system usage",
      }),
      {
        status: 500,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, OPTIONS",
          "Access-Control-Allow-Headers":
            "authorization, x-client-info, apikey, content-type",
        },
      },
    );
  }
});

