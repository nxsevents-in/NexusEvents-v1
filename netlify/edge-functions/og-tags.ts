import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

export default async (request, context) => {
    const url = new URL(request.url);
    const pathParts = url.pathname.split("/");

    // pathParts will be ["", "event", "UUID-or-slug"]
    let slugOrId = pathParts[2];

    // If no event identifier, proceed as normal
    if (!slugOrId) {
        return context.next();
    }

    // Decode URI component to handle encoded slugs (e.g. from sharing)
    try {
        slugOrId = decodeURIComponent(slugOrId);
    } catch (e) {
        // Fallback to original if decoding fails
    }

    // Get the response from the origin (the static HTML)
    const response = await context.next();
    const page = await response.text();

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || Deno.env.get("VITE_SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("VITE_SUPABASE_ANON_KEY");
    // Use Service Role Key if available to bypass RLS for private event metadata
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const finalKey = supabaseServiceKey || supabaseAnonKey;

    if (!supabaseUrl || !finalKey) {
        return new Response(page, response);
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slugOrId);

    try {
        const supabase = createClient(supabaseUrl, finalKey);

        // Fetch event details by ID (UUID) or by slug
        let queryBuilder = supabase
            .from("events")
            .select("title, description, image_url");

        if (isUuid) {
            queryBuilder = queryBuilder.eq("id", slugOrId);
        } else {
            queryBuilder = queryBuilder.eq("slug", slugOrId.toLowerCase());
        }

        const { data: event, error } = await queryBuilder.single();

        if (error || !event) {
            return new Response(page, response);
        }

        // Prepare image URL
        let imageUrl = event.image_url;
        if (imageUrl && !imageUrl.startsWith("http")) {
            const { data } = supabase.storage.from("event-images").getPublicUrl(imageUrl);
            imageUrl = data.publicUrl;
        }

        // Fallback image if none exists
        if (!imageUrl) {
            imageUrl = "https://nxsevents.in/assets/images/branding/og-image.jpg";
        }

        // Compress image via free wsrv.nl proxy to stay under WhatsApp's ~600KB limit
        // Resizes to 1200x630 (standard OG size) and compresses to WebP at 75% quality
        if (imageUrl.startsWith("http")) {
            imageUrl = `https://wsrv.nl/?url=${encodeURIComponent(imageUrl)}&w=1200&h=630&fit=cover&output=webp&q=75`;
        }

        // Escape HTML special characters to prevent XSS in meta tags
        const escapeHtml = (unsafe) => {
            return (unsafe || "")
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(/"/g, "&quot;")
                .replace(/'/g, "&#039;");
        };

        const title = escapeHtml(event.title || "Nexus Events");
        const description = "View this event on Nexus Events - Where Every Event Comes Together.";
        const safeImageUrl = escapeHtml(imageUrl);
        const eventUrl = escapeHtml(request.url);

        // STEP 1: Normalize multi-line meta tags into single lines.
        // In index.html, og:description and twitter:description span 2 lines like:
        //   <meta property="og:description"
        //     content="...long text..." />
        // We collapse these so the simple regex can find property + content on ONE line.
        let updatedPage = page.replace(/<meta\s+([\s\S]*?)\/?\s*>/gi, (match) => {
            // Collapse internal whitespace/newlines into single spaces
            return match.replace(/\s+/g, ' ');
        });

        // STEP 2: Now all <meta ... /> tags are single-line. Do simple replacements.
        updatedPage = updatedPage
            .replace(
                /<meta property="og:title" content="[^"]*"\s*\/?>/i,
                `<meta property="og:title" content="${title}" />`
            )
            .replace(
                /<meta property="og:description" content="[^"]*"\s*\/?>/i,
                `<meta property="og:description" content="${description}" />`
            )
            .replace(
                /<meta property="og:image" content="[^"]*"\s*\/?>/i,
                `<meta property="og:image" content="${safeImageUrl}" />`
            )
            .replace(
                /<meta property="og:url" content="[^"]*"\s*\/?>/i,
                `<meta property="og:url" content="${eventUrl}" />`
            )
            .replace(
                /<meta name="twitter:title" content="[^"]*"\s*\/?>/i,
                `<meta name="twitter:title" content="${title}" />`
            )
            .replace(
                /<meta name="twitter:description" content="[^"]*"\s*\/?>/i,
                `<meta name="twitter:description" content="${description}" />`
            )
            .replace(
                /<meta name="twitter:image" content="[^"]*"\s*\/?>/i,
                `<meta name="twitter:image" content="${safeImageUrl}" />`
            );

        // Update the <title> tag
        updatedPage = updatedPage.replace(
            /<title>[^<]*<\/title>/i,
            `<title>${title} | Nexus Events</title>`
        );

        return new Response(updatedPage, response);

    } catch (err) {
        // If anything fails, return original page
        return new Response(page, response);
    }
};

export const config = {
    path: "/event/*",
};
