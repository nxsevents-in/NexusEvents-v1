-- Add functions to refresh the schema cache

-- Function to refresh the schema cache
CREATE OR REPLACE FUNCTION refresh_schema_cache()
RETURNS boolean AS $$
BEGIN
  NOTIFY pgrst, 'reload schema';
  RETURN true;
END;
$$ LANGUAGE plpgsql;

-- Function to notify PostgREST to reload the schema
CREATE OR REPLACE FUNCTION notify_pgrst_reload()
RETURNS boolean AS $$
BEGIN
  NOTIFY pgrst, 'reload schema';
  RETURN true;
END;
$$ LANGUAGE plpgsql;
