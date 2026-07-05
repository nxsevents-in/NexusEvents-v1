/**
 * Netlify Serverless Function: google-wallet-pass
 */

const crypto = require('crypto');

if (process.env.NODE_ENV !== 'production') {
  require('dotenv').config();
}

// ---------------------------------------------------------------------------
// CORS helpers
// ---------------------------------------------------------------------------
function buildCorsHeaders(origin) {
  const allowedOrigins = [
    'https://nxsevents.in',
    'https://www.nxsevents.in',
    'https://dev.nxsevents.in',
    'https://nxsevents.netlify.app',
  ];

  const isDev = process.env.NODE_ENV === 'development';
  const isDevOrigin = isDev && origin && (origin.startsWith('http://localhost') || /^http:\/\/127\.|10\.|172\.|192\.168\./.test(origin));
  const isAllowedOrigin = allowedOrigins.includes(origin) || isDevOrigin;

  return {
    'Access-Control-Allow-Origin': isAllowedOrigin ? origin : allowedOrigins[0],
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Credentials': 'true',
  };
}

// ---------------------------------------------------------------------------
// JWT Utilities
// ---------------------------------------------------------------------------
function base64urlEncode(input) {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function signJwt(payload, privateKeyPem) {
  const header = { alg: 'RS256', typ: 'JWT' };
  const encodedHeader = base64urlEncode(JSON.stringify(header));
  const encodedPayload = base64urlEncode(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const sign = crypto.createSign('RSA-SHA256');
  sign.update(signingInput);
  sign.end();
  const signature = sign.sign(privateKeyPem);
  return `${signingInput}.${base64urlEncode(signature)}`;
}

// ---------------------------------------------------------------------------
// Build a Google Wallet GenericObject payload (Matching Pass Builder)
// ---------------------------------------------------------------------------
function buildWalletPayload({ issuerId, ticketId, attendee, event }) {
  const safeTicketId = String(ticketId || '').replace(/[^a-zA-Z0-9_\-\.]/g, '_');
  const objectId = `${issuerId}.ticket_${safeTicketId}_v10_ts${Date.now()}`;
  const logoUrl = 'https://mlcykgpvkqmqrfgbqcqd.supabase.co/storage/v1/object/public/site-assest/logo.png';

  const displayDate = new Date(event.start_date).toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric'
  });
  const displayTime = new Date(event.start_date).toLocaleTimeString('en-IN', {
    hour: '2-digit', minute: '2-digit', hour12: true
  });

  return {
    id: objectId,
    classId: `${issuerId}.nx_v10`,
    state: 'ACTIVE',
    
    // Core Branding
    logo: { 
      sourceUri: { uri: logoUrl },
      contentDescription: { defaultValue: { language: 'en-US', value: 'Nexus Events Logo' } }
    },
    cardTitle: { 
      defaultValue: { language: 'en-US', value: 'Nexus Events' } 
    },
    
    // Header Mapping
    subheader: { 
      defaultValue: { language: 'en-US', value: 'Attendee' } 
    },
    header: { 
      defaultValue: { language: 'en-US', value: attendee.name || attendee.email } 
    },
    
    // Visuals
    hexBackgroundColor: "#000000",
    heroImage: event.cover_image ? {
      sourceUri: { uri: event.cover_image },
      contentDescription: { defaultValue: { language: 'en-US', value: 'Event Banner' } }
    } : undefined,

    barcode: {
      type: 'QR_CODE',
      value: `${attendee.email}:${ticketId}`,
      alternateText: ticketId,
    },

    // Information Modules
    textModulesData: [
      { id: 'event_v10', header: 'EVENT', body: event.title },
      { id: 'location_v10', header: 'LOCATION', body: event.location || 'Venue' },
      { id: 'date_time', header: 'DATE & TIME', body: `${displayDate} | ${displayTime}` }
    ],

    // App Link Data
    appLinkData: {
      webAppLinkInfo: {
        appTarget: {
          targetUri: {
            uri: `https://nxsevents.in/event/${event.id}`,
            description: 'Nexus Events Booking link'
          }
        }
      },
      displayText: {
        defaultValue: {
          language: 'en-US',
          value: "Open Nexus Events"
        }
      }
    },

    linksModuleData: {
      uris: [
        {
          uri: `https://nxsevents.in/event/${event.id}`,
          description: 'Manage Booking',
          id: 'booking_link'
        }
      ]
    }
  };
}

/**
 * Ensures the Generic Class exists
 */
async function ensureClassExists(issuerId, serviceAccountEmail, serviceAccountKey) {
  const iat = Math.floor(Date.now() / 1000);
  const jwt = signJwt({
    iss: serviceAccountEmail,
    scope: 'https://www.googleapis.com/auth/wallet_object.issuer',
    aud: 'https://oauth2.googleapis.com/token',
    iat, exp: iat + 3600
  }, serviceAccountKey);

  const authResp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${jwt}`
  });
  
  if (!authResp.ok) throw new Error('Auth failed');
  const { access_token } = await authResp.json();
  const classId = `${issuerId}.nx_v10`;

  const checkResp = await fetch(`https://walletobjects.googleapis.com/walletobjects/v1/genericClass/${classId}`, {
    headers: { Authorization: `Bearer ${access_token}` }
  });

  const classPayload = {
    id: classId,
    classTemplateInfo: {
      cardTemplateOverride: {
        cardRowTemplateInfos: [
          {
            oneItem: {
              item: { firstValue: { fields: [{ fieldPath: "object.textModulesData['event_v10']" }] } }
            }
          },
          {
            oneItem: {
              item: { firstValue: { fields: [{ fieldPath: "object.textModulesData['location_v10']" }] } }
            }
          }
        ]
      }
    }
  };

  const isExists = checkResp.status === 200;
  const url = isExists 
    ? `https://walletobjects.googleapis.com/walletobjects/v1/genericClass/${classId}`
    : 'https://walletobjects.googleapis.com/walletobjects/v1/genericClass';

  const resp = await fetch(url, {
    method: isExists ? 'PUT' : 'POST',
    headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(classPayload)
  });

  if (!resp.ok) {
    const errorText = await resp.text();
    throw new Error(`Google Wallet API error (${resp.status}): ${errorText}`);
  }
}

exports.handler = async (event) => {
  const origin = event.headers.origin || '';
  const headers = buildCorsHeaders(origin);

  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };

  const issuerId = process.env.GOOGLE_WALLET_ISSUER_ID;
  const serviceAccountEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const serviceAccountKey = (process.env.GOOGLE_SERVICE_ACCOUNT_KEY || '').replace(/\\n/g, '\n');

  try {
    let payloadData;

    // Handle GET for Email Redirect
    if (event.httpMethod === 'GET') {
      const { attendeeId, eventId } = event.queryStringParameters || {};
      if (!attendeeId || !eventId) throw new Error('Missing attendeeId or eventId');

      // Setup Supabase Client to fetch data
      const { createClient } = require('@supabase/supabase-js');
      const supabaseUrl = process.env.VITE_SUPABASE_URL;
      const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      const supabase = createClient(supabaseUrl, supabaseKey);

      const [attendeeResp, eventResp] = await Promise.all([
        supabase.from('event_attendees').select('*').eq('id', attendeeId).single(),
        supabase.from('events').select('*').eq('id', eventId).single()
      ]);

      if (!attendeeResp.data || !eventResp.data) throw new Error('Attendee or Event not found');

      payloadData = {
        ticketId: attendeeResp.data.ticket_id || attendeeResp.data.id,
        attendee: {
          name: attendeeResp.data.user_id, // We'll look up profile if needed, but for now use user_id
          email: 'Attendee', // Placeholder if not needed on pass
        },
        event: eventResp.data
      };

      // Try to fetch profile for better name
      const { data: profile } = await supabase.from('profiles').select('full_name, email').eq('id', attendeeResp.data.user_id).single();
      if (profile) {
        payloadData.attendee.name = profile.full_name;
        payloadData.attendee.email = profile.email;
      }
    } else {
      // POST handle
      payloadData = JSON.parse(event.body || '{}');
    }

    const { ticketId, attendee, event: eventData } = payloadData;
    console.log('--- GENERATING GOOGLE PASS V2 (MATCHED CURL) ---');
    await ensureClassExists(issuerId, serviceAccountEmail, serviceAccountKey);

    const passObject = buildWalletPayload({ issuerId, ticketId, attendee, event: eventData });

    const jwtPayload = {
      iss: serviceAccountEmail,
      aud: 'google',
      typ: 'savetowallet',
      iat: Math.floor(Date.now() / 1000),
      payload: { genericObjects: [passObject] },
      origins: ['https://nxsevents.in', 'https://www.nxsevents.in'],
    };

    const signedUrl = `https://pay.google.com/gp/v/save/${signJwt(jwtPayload, serviceAccountKey)}`;

    if (event.httpMethod === 'GET') {
      return {
        statusCode: 302,
        headers: { ...headers, Location: signedUrl },
        body: '',
      };
    }

    return {
      statusCode: 200,
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: signedUrl }),
    };
  } catch (err) {
    console.error('Hander Error:', err);
    return { statusCode: 500, headers, body: JSON.stringify({ error: err.message }) };
  }
};
