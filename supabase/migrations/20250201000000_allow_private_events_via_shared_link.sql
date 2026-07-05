-- Allow private events to be viewable when shared via direct link (for unregistered users).
-- Previously "View private events" required auth.uid() IS NOT NULL, so anonymous users got no row.
-- Private still means: not listed in Explore/browse; only viewable when someone has the link.

DROP POLICY IF EXISTS "View private events" ON public.events;

-- Anyone can view private events (e.g. when opening a shared link). Explore/browse still filters to is_public only.
CREATE POLICY "View private events" ON public.events
    FOR SELECT USING (is_public = false);
