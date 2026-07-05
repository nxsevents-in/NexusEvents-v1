const { createClient } = require('@supabase/supabase-js');

// Initialize Supabase client
const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

exports.handler = async function(event, context) {
  const allowedOriginsEnv = process.env.CORS_ALLOWED_ORIGINS || process.env.ALLOWED_ORIGINS;
  const allowedOrigins = allowedOriginsEnv
    ? allowedOriginsEnv.split(',').map(origin => origin.trim()).filter(Boolean)
    : [
        'https://nxsevents.in',
        'https://www.nxsevents.in',
        'https://dev.nxsevents.in',
        'https://nxsevents.netlify.app',
      ];
  const origin = event.headers.origin || event.headers.Origin || '';
  const isAllowedOrigin = allowedOrigins.includes(origin) ||
    (process.env.NODE_ENV === 'development' && origin.startsWith('http://localhost'));

  const headers = {
    'Access-Control-Allow-Origin': isAllowedOrigin ? origin : allowedOrigins[0],
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS'
  };

  // Handle preflight OPTIONS request
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 204,
      headers
    };
  }

  // Only allow POST requests
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: 'Method not allowed' })
    };
  }

  try {
    // Parse request body
    const data = JSON.parse(event.body);
    const { eventId, userId, fingerprint, referrer, userAgent } = data;

    if (!eventId) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'Event ID is required' })
      };
    }

    // Get client IP address
    const clientIp = event.headers['client-ip'] || 
                    event.headers['x-forwarded-for'] || 
                    event.headers['x-real-ip'] || 
                    '0.0.0.0';
    
    // Create a unique identifier for anonymous users
    const visitorId = userId || fingerprint || clientIp;
    
    // Check if visitor_id column exists
    let existingView = null;
    try {
      // Try to query with visitor_id
      const { data: viewWithVisitorId } = await supabase
        .from('analytics_event_views')
        .select('id, view_count, visitor_id')
        .eq('event_id', eventId)
        .eq('visitor_id', visitorId)
        .maybeSingle();
        
      if (viewWithVisitorId) {
        existingView = viewWithVisitorId;
      } else if (userId) {
        // Fallback to user_id if visitor_id doesn't match
        const { data: viewWithUserId } = await supabase
          .from('analytics_event_views')
          .select('id, view_count')
          .eq('event_id', eventId)
          .eq('user_id', userId)
          .maybeSingle();
          
        existingView = viewWithUserId;
      }
    } catch (error) {
      // If visitor_id column doesn't exist, fallback to user_id
      if (userId) {
        const { data: viewWithUserId } = await supabase
          .from('analytics_event_views')
          .select('id, view_count')
          .eq('event_id', eventId)
          .eq('user_id', userId)
          .maybeSingle();
          
        existingView = viewWithUserId;
      }
    }
    
    if (existingView) {
      // Update existing view count
      try {
        // Try to update with visitor_id
        await supabase
          .from('analytics_event_views')
          .update({
            view_count: (existingView.view_count || 0) + 1,
            last_viewed_at: new Date().toISOString(),
            user_agent: userAgent,
            user_id: userId || existingView.user_id, // Update user_id if now available
            visitor_id: visitorId, // Add visitor_id if it exists
            updated_at: new Date().toISOString()
          })
          .eq('id', existingView.id);
      } catch (error) {
        // If visitor_id column doesn't exist, update without it
        if (error.message && error.message.includes('visitor_id')) {
          await supabase
            .from('analytics_event_views')
            .update({
              view_count: (existingView.view_count || 0) + 1,
              last_viewed_at: new Date().toISOString(),
              user_agent: userAgent,
              user_id: userId || existingView.user_id, // Update user_id if now available
              updated_at: new Date().toISOString()
            })
            .eq('id', existingView.id);
        } else {
          throw error; // Re-throw if it's a different error
        }
      }
    } else {
      try {
        // Try to insert with visitor_id
        await supabase
          .from('analytics_event_views')
          .insert({
            event_id: eventId,
            user_id: userId,
            visitor_id: visitorId,
            view_count: 1,
            referrer: referrer || '',
            user_agent: userAgent || '',
            ip_address: clientIp,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          });
      } catch (error) {
        // If visitor_id column doesn't exist, insert without it
        if (error.message && error.message.includes('visitor_id')) {
          await supabase
            .from('analytics_event_views')
            .insert({
              event_id: eventId,
              user_id: userId,
              view_count: 1,
              referrer: referrer || '',
              user_agent: userAgent || '',
              ip_address: clientIp,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            });
        } else {
          throw error; // Re-throw if it's a different error
        }
      }
    }

    // Return success with debug info
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ 
        success: true,
        debug: {
          eventId,
          visitorId,
          userId,
          isNewView: !existingView,
          timestamp: new Date().toISOString()
        }
      })
    };
  } catch (error) {
    console.error('Error tracking event view:', error);
    
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'Failed to track event view' })
    };
  }
};
