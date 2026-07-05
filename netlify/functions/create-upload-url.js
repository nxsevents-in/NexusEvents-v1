const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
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
  const isDevOrigin =
    isDev &&
    origin &&
    (origin.startsWith('http://localhost') ||
      /^http:\/\/(127\.|10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/.test(origin));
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
    console.warn('CSRF validation failed for create-upload-url:', csrfResult.error);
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
  const sbKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY;

  let authUser = null;
  if (sbUrl && sbKey) {
    try {
      const sb = createClient(sbUrl, sbKey);
      const {
        data: { user },
        error: authError,
      } = await sb.auth.getUser(authToken);
      if (authError || !user) {
        return {
          statusCode: 401,
          headers: baseHeaders,
          body: JSON.stringify({ error: 'Invalid or expired token' }),
        };
      }
      authUser = user;
    } catch (authErr) {
      console.error('Auth verification error (create-upload-url):', authErr);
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

    const { fileName, mimeType, eventId, size } = parsed;

    if (!fileName || !mimeType || !eventId) {
      return {
        statusCode: 400,
        headers: baseHeaders,
        body: JSON.stringify({ error: 'Missing required fields' }),
      };
    }

    // Optional: enforce a maximum size at this layer too (e.g. 200MB)
    const maxSizeBytes = 200 * 1024 * 1024;
    if (typeof size === 'number' && size > maxSizeBytes) {
      return {
        statusCode: 400,
        headers: baseHeaders,
        body: JSON.stringify({ error: 'File too large (max 200MB)' }),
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
      console.error('R2 configuration missing (create-upload-url)');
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

    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: mimeType,
      // Optionally, you can restrict content length via conditions in a presigned POST,
      // but for simplicity we're using a PUT URL here.
    });

    // Short-lived URL; clients must upload within this window
    const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 60 * 10 }); // 10 minutes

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
        uploadUrl,
        key,
        url,
        name: sanitizedName,
        maxBytes: maxSizeBytes,
        userId: authUser?.id ?? null,
      }),
    };
  } catch (error) {
    console.error('create-upload-url error:', error);
    return {
      statusCode: 500,
      headers: baseHeaders,
      body: JSON.stringify({ error: 'Failed to create upload URL' }),
    };
  }
};

