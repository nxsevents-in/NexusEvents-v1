const { S3Client, ListObjectsV2Command } = require('@aws-sdk/client-s3');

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
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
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

  if (event.httpMethod !== 'GET') {
    return {
      statusCode: 405,
      headers: baseHeaders,
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  try {
    const params = event.queryStringParameters || {};
    const eventId = params.eventId;

    if (!eventId) {
      return {
        statusCode: 400,
        headers: baseHeaders,
        body: JSON.stringify({ error: 'eventId is required' }),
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
    const prefix = `event-resources/${safeEventId}/`;

    const command = new ListObjectsV2Command({
      Bucket: bucket,
      Prefix: prefix,
    });

    const data = await s3.send(command);

    const contents = data.Contents || [];
    const publicBase = process.env.R2_PUBLIC_URL || '';

    const files = contents
      .filter((item) => item.Key && item.Key !== prefix)
      .sort((a, b) => {
        const aTime = a.LastModified ? new Date(a.LastModified).getTime() : 0;
        const bTime = b.LastModified ? new Date(b.LastModified).getTime() : 0;
        return bTime - aTime;
      })
      .map((file) => {
        const key = file.Key;
        const name = key.split('/').pop() || '';
        const url = publicBase ? `${publicBase.replace(/\/+$/, '')}/${key}` : key;
        return {
          name,
          url,
          key,
          size: file.Size || 0,
          lastModified: file.LastModified || null,
        };
      });

    return {
      statusCode: 200,
      headers: {
        ...baseHeaders,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(files),
    };
  } catch (error) {
    console.error('list-resources error:', error);
    return {
      statusCode: 500,
      headers: baseHeaders,
      body: JSON.stringify({ error: 'Failed to list resources' }),
    };
  }
};
