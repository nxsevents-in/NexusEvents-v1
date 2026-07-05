// Function to refresh the Supabase schema cache
const { createClient } = require('@supabase/supabase-js');

exports.handler = async (event, context) => {
  try {
    // Initialize Supabase client
    const supabaseUrl = process.env.VITE_SUPABASE_URL;
    const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;
    
    console.log('Supabase URL available:', !!supabaseUrl);
    console.log('Supabase Key available:', !!supabaseKey);
    
    if (!supabaseUrl || !supabaseKey) {
      return {
        statusCode: 500,
        body: JSON.stringify({ error: 'Supabase credentials not available' })
      };
    }
    
    const supabase = createClient(supabaseUrl, supabaseKey);
    
    // Execute a query to refresh the schema cache
    const { data, error } = await supabase.rpc('refresh_schema_cache');
    
    if (error) {
      console.error('Error refreshing schema cache:', error);
      
      // Try an alternative approach
      try {
        const { data: notifyData, error: notifyError } = await supabase.rpc('notify_pgrst_reload');
        
        if (notifyError) {
          console.error('Error notifying PostgREST to reload:', notifyError);
          return {
            statusCode: 500,
            body: JSON.stringify({ error: 'Failed to refresh schema cache' })
          };
        }
        
        return {
          statusCode: 200,
          body: JSON.stringify({ success: true, method: 'notify', data: notifyData })
        };
      } catch (notifyError) {
        console.error('Exception notifying PostgREST to reload:', notifyError);
        return {
          statusCode: 500,
          body: JSON.stringify({ error: 'Failed to refresh schema cache' })
        };
      }
    }
    
    return {
      statusCode: 200,
      body: JSON.stringify({ success: true, data })
    };
  } catch (error) {
    console.error('Error in refresh schema cache function:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Internal server error' })
    };
  }
};
