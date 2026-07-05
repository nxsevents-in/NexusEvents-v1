-- TEST: Try to query events table to see what happens
-- This will help us understand the exact error

-- Test 1: Simple count query
SELECT COUNT(*) as total_events FROM public.events;

-- Test 2: Try to get one event
SELECT id, title, is_public, creator_id FROM public.events LIMIT 1;

-- Test 3: Check if we can see public events
SELECT COUNT(*) as public_events FROM public.events WHERE is_public = true;

-- Test 4: Check if we can see private events  
SELECT COUNT(*) as private_events FROM public.events WHERE is_public = false;

-- Test 5: Check current user context
SELECT auth.uid() as current_user_id;

-- Test 6: Try a more complex query like the explore page does
SELECT 
    e.id,
    e.title,
    e.is_public,
    e.creator_id,
    COUNT(ea.id) as attendee_count
FROM public.events e
LEFT JOIN public.event_attendees ea ON e.id = ea.event_id
GROUP BY e.id, e.title, e.is_public, e.creator_id
LIMIT 5;













