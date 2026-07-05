const { S3Client, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { createClient } = require('@supabase/supabase-js');
const { csrfMiddleware } = require('./csrfUtils');

const s3 = new S3Client({
  region: 'auto',
  endpoint: process.env.R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY,
    secretAccessKey: process.env.R2_SECRET_KEY,
  },
});

function buildCorsHeaders(origin) {
  const allowedOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',')
    : [
        'https://nxsevents.in',
        'https://www.nxsevents.in',
        'https://dev.nxsevents.in',
        'https://nxsevents.netlify.app',
      ];

  const isDev = process.env.NODE_ENV === 'development';
  const isDevOrigin = isDev && origin && (
    origin.startsWith('http://localhost') ||
    /^http:\/\/(127\.|10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/.test(origin)
  );
  const isAllowedOrigin = allowedOrigins.includes(origin) || isDevOrigin;

  return {
    'Access-Control-Allow-Origin': isAllowedOrigin ? origin : allowedOrigins[0],
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-CSRF-Token',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Credentials': 'true',
  };
}

exports.handler = async (event) => {
  const origin = event.headers.origin || '';
  const baseHeaders = buildCorsHeaders(origin);

  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: baseHeaders,
      body: '',
    };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: baseHeaders,
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  const csrfResult = csrfMiddleware(event);
  if (!csrfResult.isValid) {
    console.warn('CSRF validation failed for delete-resource:', csrfResult.error);
    return {
      statusCode: 403,
      headers: baseHeaders,
      body: JSON.stringify({ error: 'CSRF validation failed' }),
    };
  }

  // Verify authenticated user via Supabase JWT
  const authHeader = event.headers.authorization || '';
  const authToken = authHeader.replace(/^Bearer\s+/i, '');
  if (!authToken) {
    return {
      statusCode: 401,
      headers: baseHeaders,
      body: JSON.stringify({ error: 'Authentication required' }),
    };
  }
  const sbUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (sbUrl && sbKey) {
    try {
      const sb = createClient(sbUrl, sbKey);
      const { data: { user: authUser }, error: authError } = await sb.auth.getUser(authToken);
      if (authError || !authUser) {
        return {
          statusCode: 401,
          headers: baseHeaders,
          body: JSON.stringify({ error: 'Invalid or expired token' }),
        };
      }
    } catch (authErr) {
      console.error('Auth verification error:', authErr);
      return {
        statusCode: 401,
        headers: baseHeaders,
        body: JSON.stringify({ error: 'Authentication failed' }),
      };
    }
  }

  try {
    let parsed;
    try {
      parsed = JSON.parse(event.body || '{}');
    } catch {
      return {
        statusCode: 400,
        headers: baseHeaders,
        body: JSON.stringify({ error: 'Invalid JSON body' }),
      };
    }
    const { key } = parsed;

    if (!key || typeof key !== 'string') {
      return {
        statusCode: 400,
        headers: baseHeaders,
        body: JSON.stringify({ error: 'Missing or invalid key' }),
      };
    }

    if (key.includes('..')) {
      return {
        statusCode: 400,
        headers: baseHeaders,
        body: JSON.stringify({ error: 'Invalid resource key' }),
      };
    }

    if (!key.startsWith('event-resources/')) {
      return {
        statusCode: 400,
        headers: baseHeaders,
        body: JSON.stringify({ error: 'Invalid resource key' }),
      };
    }

    const bucket = process.env.R2_BUCKET;
    if (!bucket || !process.env.R2_ENDPOINT || !process.env.R2_ACCESS_KEY || !process.env.R2_SECRET_KEY) {
      console.error('R2 configuration missing for delete');
      return {
        statusCode: 500,
        headers: baseHeaders,
        body: JSON.stringify({ error: 'Storage configuration error' }),
      };
    }

    const command = new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    });

    await s3.send(command);

    // Clean up metadata in Supabase
    try {
      const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
      const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
      if (supabaseUrl && supabaseKey) {
        const supabase = createClient(supabaseUrl, supabaseKey);
        await supabase
          .from('event_resource_meta')
          .delete()
          .eq('r2_key', key);
      }
    } catch (metaErr) {
      console.error('Failed to clean up resource metadata:', metaErr);
    }

    return {
      statusCode: 200,
      headers: {
        ...baseHeaders,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ success: true }),
    };
  } catch (error) {
    console.error('delete-resource error:', error);
    return {
      statusCode: 500,
      headers: baseHeaders,
      body: JSON.stringify({ error: 'Failed to delete resource' }),
    };
  }
};
