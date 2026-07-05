function buildCorsHeaders(origin) {
  const allowedOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((value) => value.trim()).filter(Boolean)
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
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Credentials': 'true',
  };
}

function sanitizeFileName(name) {
  return String(name || 'apple-wallet-pass').replace(/[^a-zA-Z0-9.\-_]/g, '_');
}

exports.handler = async (event) => {
  const origin = event.headers.origin || '';
  const headers = buildCorsHeaders(origin);

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  const apiKey = process.env.WALLET_WALLET_API_KEY || process.env.VITE_WALLET_WALLET_API_KEY;
  if (!apiKey || apiKey === 'ww_live_your_key_here') {
    return { statusCode: 500, headers, body: JSON.stringify({ error: 'WalletWallet API key is not configured' }) };
  }

  let payload;
  try {
    if (event.httpMethod === 'GET') {
      const { attendeeId, eventId } = event.queryStringParameters || {};
      if (!attendeeId || !eventId) throw new Error('Missing attendeeId or eventId');

      // Setup Supabase Client
      const { createClient } = require('@supabase/supabase-js');
      const supabaseUrl = process.env.VITE_SUPABASE_URL;
      const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      const supabase = createClient(supabaseUrl, supabaseKey);

      const [attendeeResp, eventResp] = await Promise.all([
        supabase.from('event_attendees').select('*').eq('id', attendeeId).single(),
        supabase.from('events').select('*').eq('id', eventId).single()
      ]);

      if (!attendeeResp.data || !eventResp.data) throw new Error('Attendee or Event not found');

      const attendee = attendeeResp.data;
      const eventData = eventResp.data;

      // Fetch profile for name
      const { data: profile } = await supabase.from('profiles').select('full_name').eq('id', attendee.user_id).single();
      const name = profile?.full_name || 'Attendee';

      const startDate = new Date(eventData.start_date);
      const displayDate = startDate.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });

      const regDate = new Date(attendee.created_at);
      const regAt = regDate.toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        hour12: true
      });

      payload = {
        barcodeValue: `${attendee.user_id}:${attendee.ticket_id || attendee.id}`,
        barcodeFormat: "QR",
        logoText: "Nexus Events",
        colorPreset: "dark",
        primaryFields: [
          {
            label: "Attendee",
            value: name
          }
        ],
        secondaryFields: [
          {
            label: "Event",
            value: eventData.title
          },
          {
            label: "Ticket Type",
            value: eventData.price > 0 ? "Paid" : "Free"
          }
        ],
        headerFields: [
          {
            label: "Date",
            value: displayDate
          }
        ],
        backFields: [
          {
            label: "Location",
            value: eventData.location || "Online"
          },
          {
            label: "Register On",
            value: regAt
          }
        ]
      };
      console.log('--- GENERATING APPLE PASS V2 (MATCHED CURL) ---');
      console.log('Generating Apple Wallet Pass for:', name, '-', eventData.title);
    } else {
      payload = JSON.parse(event.body || '{}');
    }
  } catch (err) {
    console.error('Apple Pass Payload Error:', err);
    return { statusCode: 400, headers, body: JSON.stringify({ error: err.message }) };
  }

  try {
    const upstream = await fetch('https://api.walletwallet.dev/api/pkpass', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      body: JSON.stringify(payload),
    });

    if (!upstream.ok) {
      let errorMessage = `API Error: ${upstream.status} ${upstream.statusText}`;
      try {
        const errorText = await upstream.text();
        if (errorText) {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.error || errorData.message || errorText;
        }
      } catch { }
      return { statusCode: upstream.status, headers, body: JSON.stringify({ error: errorMessage }) };
    }

    const fileBuffer = Buffer.from(await upstream.arrayBuffer());
    const fileName = `${sanitizeFileName(payload.title || 'apple_wallet_pass')}.pkpass`;

    return {
      statusCode: 200,
      headers: {
        ...headers,
        'Content-Type': 'application/vnd.apple.pkpass',
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'Cache-Control': 'no-store',
      },
      isBase64Encoded: true,
      body: fileBuffer.toString('base64'),
    };
  } catch (error) {
    console.error('apple-wallet-pass error:', error);
    return { statusCode: 500, headers, body: JSON.stringify({ error: 'Failed to generate Apple Wallet pass' }) };
  }
};