// Function to check if analytics tables exist and have the right structure
const { createClient } = require('@supabase/supabase-js');

exports.handler = async (event, context) => {
  try {
    // Initialize Supabase client
    const supabaseUrl = process.env.VITE_SUPABASE_URL;
    const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;
    
    if (!supabaseUrl || !supabaseKey) {
      return {
        statusCode: 500,
        body: JSON.stringify({ error: 'Supabase credentials not available' })
      };
    }
    
    const supabase = createClient(supabaseUrl, supabaseKey);
    
    // Check if the analytics_event_shares table exists
    const { data: sharesTableExists, error: sharesTableError } = await supabase.rpc('check_table_exists', {
      table_name: 'analytics_event_shares'
    });
    
    // Check if the visitor_id column exists
    const { data: visitorIdExists, error: visitorIdError } = await supabase.rpc('check_column_exists', {
      table_name: 'analytics_event_shares',
      column_name: 'visitor_id'
    });
    
    // Check RLS policies
    const { data: policies, error: policiesError } = await supabase
      .from('pg_policies')
      .select('*')
      .ilike('tablename', 'analytics_event_shares');
    
    // Try to create a test record
    let insertResult = null;
    let insertError = null;
    
    try {
      const { data, error } = await supabase
        .from('analytics_event_shares')
        .insert({
          event_id: '00000000-0000-0000-0000-000000000000',
          platform: 'test',
          visitor_id: 'test-visitor',
          share_url: 'https://test.com'
        })
        .select();
        
      insertResult = data;
      insertError = error;
    } catch (e) {
      insertError = e;
    }
    
    // Get record count
    const { count, error: countError } = await supabase
      .from('analytics_event_shares')
      .select('*', { count: 'exact', head: true });
    
    return {
      statusCode: 200,
      body: JSON.stringify({
        sharesTableExists,
        sharesTableError: sharesTableError?.message,
        visitorIdExists,
        visitorIdError: visitorIdError?.message,
        policies: policies || [],
        policiesError: policiesError?.message,
        insertResult,
        insertError: insertError?.message,
        recordCount: count,
        countError: countError?.message
      })
    };
  } catch (error) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: error.message })
    };
  }
};