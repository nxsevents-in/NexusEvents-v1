-- DIAGNOSTIC: Check current state of event_hosts table and policies
-- Run this first to see what's in the database

-- 1. Check if there are any event_hosts records for this event
SELECT 
    eh.*,
    p.full_name,
    p.email
FROM event_hosts eh
LEFT JOIN profiles p ON p.user_id = eh.user_id
WHERE eh.event_id = '40a68722-598c-417a-ba3f-b65c0300a015';

-- 2. Check current RLS policies on event_hosts
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies
WHERE tablename = 'event_hosts';

-- 3. Check if RLS is enabled
SELECT 
    schemaname,
    tablename,
    rowsecurity
FROM pg_tables
WHERE tablename = 'event_hosts';
