-- Check event structure and add debugging functions

-- Function to check event structure
CREATE OR REPLACE FUNCTION public.check_event_structure(p_event_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_result JSONB;
    v_event_data JSONB;
    v_columns JSONB;
BEGIN
    -- Get event data
    SELECT to_jsonb(e.*) INTO v_event_data
    FROM public.events e
    WHERE e.id = p_event_id;
    
    -- Get column information
    SELECT jsonb_agg(column_name) INTO v_columns
    FROM information_schema.columns 
    WHERE table_name = 'events' 
    AND table_schema = 'public';
    
    v_result := jsonb_build_object(
        'event_exists', v_event_data IS NOT NULL,
        'event_data', v_event_data,
        'columns', v_columns
    );
    
    RETURN v_result;
END;
$$;

-- Function to manually pause an event (for testing)
CREATE OR REPLACE FUNCTION public.manual_pause_event(p_event_id UUID, p_reason TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_result JSONB;
    v_old_status TEXT;
    v_new_status TEXT;
BEGIN
    -- Get current status
    SELECT status INTO v_old_status
    FROM public.events
    WHERE id = p_event_id;
    
    -- Update status
    UPDATE public.events
    SET 
        status = 'paused',
        pause_reason = p_reason,
        paused_at = NOW(),
        updated_at = NOW()
    WHERE id = p_event_id;
    
    -- Get new status
    SELECT status INTO v_new_status
    FROM public.events
    WHERE id = p_event_id;
    
    v_result := jsonb_build_object(
        'success', v_new_status = 'paused',
        'old_status', v_old_status,
        'new_status', v_new_status,
        'event_id', p_event_id,
        'reason', p_reason
    );
    
    RETURN v_result;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.check_event_structure(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.manual_pause_event(UUID, TEXT) TO authenticated;

