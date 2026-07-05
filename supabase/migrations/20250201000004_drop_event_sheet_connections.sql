-- Remove Google Sheets integration: drop event_sheet_connections table and its policy.
-- Run this if you previously applied 20250201000003_event_sheet_connections.

DROP POLICY IF EXISTS "Event creators and hosts can manage sheet connections" ON public.event_sheet_connections;
DROP TABLE IF EXISTS public.event_sheet_connections;
