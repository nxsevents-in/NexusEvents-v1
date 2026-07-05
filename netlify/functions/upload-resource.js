const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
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
    : ['https://nxsevents.in', 'https://www.nxsevents.in', 'https://dev.nxsevents.in', 'https://nxsevents.netlify.app'];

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

function sanitizeFileName(name) {
  return name.replace(/[^a-zA-Z0-9.\-_]/g, '_');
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
    console.warn('CSRF validation failed for upload-resource:', csrfResult.error);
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
    const { fileData, fileName, mimeType, eventId } = parsed;

    if (!fileData || !fileName || !mimeType || !eventId) {
      return {
        statusCode: 400,
        headers: baseHeaders,
        body: JSON.stringify({ error: 'Missing required fields' }),
      };
    }

    const maxSizeBytes = 50 * 1024 * 1024; // 50MB
    const estimatedSizeBytes = Math.ceil((fileData.length * 3) / 4);
    if (estimatedSizeBytes > maxSizeBytes) {
      return {
        statusCode: 400,
        headers: baseHeaders,
        body: JSON.stringify({ error: 'File too large (max 50MB)' }),
      };
    }

    const allowedMimePrefixes = [
      'application/pdf',
      'image/',
      'text/',
      'video/',
      'application/vnd.openxmlformats-officedocument',
      'application/vnd.ms-excel',
      'application/vnd.ms-powerpoint',
      'application/zip',
      'application/octet-stream',
    ];

    if (!allowedMimePrefixes.some((prefix) => mimeType.startsWith(prefix))) {
      return {
        statusCode: 400,
        headers: baseHeaders,
        body: JSON.stringify({ error: 'Unsupported file type' }),
      };
    }

    const bucket = process.env.R2_BUCKET;
    if (!bucket || !process.env.R2_ENDPOINT || !process.env.R2_ACCESS_KEY || !process.env.R2_SECRET_KEY) {
      console.error('R2 configuration missing');
      return {
        statusCode: 500,
        headers: baseHeaders,
        body: JSON.stringify({ error: 'Storage configuration error' }),
      };
    }

    const safeEventId = String(eventId).trim();
    if (!safeEventId || safeEventId.includes('..') || safeEventId.includes('/')) {
      return {
        statusCode: 400,
        headers: baseHeaders,
        body: JSON.stringify({ error: 'Invalid eventId' }),
      };
    }
    const sanitizedName = sanitizeFileName(fileName);
    if (!sanitizedName || sanitizedName.length > 200) {
      return {
        statusCode: 400,
        headers: baseHeaders,
        body: JSON.stringify({ error: 'Invalid file name' }),
      };
    }
    const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const key = `event-resources/${safeEventId}/${uniqueSuffix}_${sanitizedName}`;

    const buffer = Buffer.from(fileData, 'base64');

    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: mimeType,
    });

    await s3.send(command);

    const publicBase = process.env.R2_PUBLIC_URL || '';
    const url = publicBase ? `${publicBase.replace(/\/+$/, '')}/${key}` : key;

    return {
      statusCode: 200,
      headers: {
        ...baseHeaders,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        success: true,
        url,
        key,
        name: sanitizedName,
        size: estimatedSizeBytes,
      }),
    };
  } catch (error) {
    console.error('upload-resource error:', error);
    return {
      statusCode: 500,
      headers: baseHeaders,
      body: JSON.stringify({ error: 'Failed to upload resource' }),
    };
  }
};

