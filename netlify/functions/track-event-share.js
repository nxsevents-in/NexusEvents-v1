// Serverless function to track event shares
const { createClient } = require('@supabase/supabase-js');

exports.handler = async (event, context) => {
  console.log('Received share tracking request');
  
  // Only allow POST requests
  if (event.httpMethod !== 'POST') {
    console.log('Method not allowed:', event.httpMethod);
    return {
      statusCode: 405,
      body: JSON.stringify({ error: 'Method not allowed' })
    };
  }

  try {
    // Parse the request body
    const payload = JSON.parse(event.body);
    const { eventId, userId, visitorId, platform, shareUrl, userAgent } = payload;
    
    console.log('Share tracking payload:', { eventId, userId, visitorId, platform });

    // Validate required fields
    if (!eventId) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Event ID is required' })
      };
    }

    if (!platform) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Platform is required' })
      };
    }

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

    // Check if the analytics_event_shares table exists
    try {
      console.log('Checking if visitor_id column exists in analytics_event_shares table');
      
      // Check if the visitor_id column exists in the analytics_event_shares table
      const { data: columnExists, error: columnError } = await supabase.rpc('check_column_exists', {
        table_name: 'analytics_event_shares',
        column_name: 'visitor_id'
      });

      if (columnError) {
        console.error('Error checking column existence:', columnError);
      } else {
        console.log('Column exists check result:', columnExists);
      }

      // If the column doesn't exist, try to add it
      if (columnError || !columnExists) {
        console.log('Adding visitor_id column to analytics_event_shares table');
        const { data, error } = await supabase.rpc('add_visitor_id_column_to_shares');
        
        if (error) {
          console.error('Error adding visitor_id column:', error);
        } else {
          console.log('Column added successfully:', data);
        }
      }
    } catch (error) {
      // Continue even if this fails - the insert will work with or without visitor_id
      console.error('Error checking/adding visitor_id column:', error);
    }

    // Insert the share record
    const insertData = {
      event_id: eventId,
      user_id: userId,
      platform,
      share_url: shareUrl,
      user_agent: userAgent
    };

    // Don't add visitor_id initially to avoid schema cache issues
    // We'll try with visitor_id only if the first attempt fails with a specific error
    
    console.log('Inserting share record with data:', insertData);

    const { data, error } = await supabase
      .from('analytics_event_shares')
      .insert(insertData);

    if (error) {
      console.error('Error inserting share record:', error);
      
      // If the error is related to visitor_id not existing, try again without it
      if (error.message && error.message.includes('visitor_id')) {
        console.log('Retrying without visitor_id');
        delete insertData.visitor_id;
        
        const { data: retryData, error: retryError } = await supabase
          .from('analytics_event_shares')
          .insert(insertData);
          
        if (retryError) {
          console.error('Retry insert failed:', retryError);
          throw retryError;
        } else {
          console.log('Retry insert successful');
        }
      } else {
        throw error;
      }
    } else {
      console.log('Share record inserted successfully');
    }

    return {
      statusCode: 200,
      body: JSON.stringify({ success: true })
    };
  } catch (error) {
    console.error('Error tracking share:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Failed to track share: ' + error.message })
    };
  }
};
