const { csrfMiddleware } = require('./csrfUtils');

// Default: Ateeqq/nsfw-image-detection (Image input as {url: base64}). Override with NSFW_GRADIO_URL.
const DEFAULT_GRADIO_URL = 'https://ateeqq-nsfw-image-detection.hf.space';
const GRADIO_URL = process.env.NSFW_GRADIO_URL || DEFAULT_GRADIO_URL;


// Ateeqq API expects image as dict with url (base64 data URL). Also try raw string for other Spaces.
function buildImagePayload(imageData) {
  return [{ url: imageData }, imageData];
}

async function callGradioSync(url, imageData, reqHeaders, payloads) {
  for (const data of payloads) {
    const res = await fetch(`${url}/api/predict`, {
      method: 'POST',
      headers: reqHeaders,
      body: JSON.stringify({ data: [data] }),
    });
    if (!res.ok) continue;
    const json = await res.json();
    if (json.error || json.data == null) continue;
    if (Array.isArray(json.data) && json.data.length === 0) continue;
    return json.data;
  }
  return null;
}

async function callGradioAsync(url, imageData, reqHeaders, hfToken, basePath = '/gradio_api/call/predict', payloads) {
  for (const data of payloads) {
    const postRes = await fetch(`${url}${basePath}`, {
      method: 'POST',
      headers: reqHeaders,
      body: JSON.stringify({ data: [data] }),
    });
    if (!postRes.ok) continue;
    const postJson = await postRes.json();
    if (postJson.error && !postJson.event_id) continue;
    const event_id = postJson.event_id;
    if (!event_id) continue;
    const streamHeaders = { Accept: 'text/event-stream' };
    if (hfToken) streamHeaders.Authorization = `Bearer ${hfToken}`;
    const streamRes = await fetch(`${url}${basePath}/${event_id}`, { headers: streamHeaders });
    if (!streamRes.ok) continue;
    const text = await streamRes.text();
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].startsWith('event: complete')) {
        const next = lines[i + 1];
        if (next && next.startsWith('data: ')) {
          try {
            return JSON.parse(next.slice(6).trim());
          } catch (_) {
            return next.slice(6).trim();
          }
        }
      }
    }
  }
  return null;
}

function fail(headers, body) {
  return {
    statusCode: 200,
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...body,
      details: body.details ?? { porn: 0, sexy: 0, hentai: 0, drawing: 0, neutral: 0 },
    }),
  };
}

exports.handler = async (event) => {
  const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || [
    'https://nxsevents.in',
    'https://www.nxsevents.in',
    'https://dev.nxsevents.in',
    'https://nxsevents.netlify.app',
  ];
  const origin = event.headers.origin || '';
  const isDev = process.env.NODE_ENV === 'development';
  const isDevOrigin = isDev && origin && (
    origin.startsWith('http://localhost') ||
    /^http:\/\/(127\.|10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/.test(origin)
  );
  const isAllowed = allowedOrigins.includes(origin) || isDevOrigin;

  const headers = {
    'Access-Control-Allow-Origin': isAllowed ? origin : allowedOrigins[0],
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-CSRF-Token',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Credentials': 'true',
    'Content-Type': 'application/json',
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  const csrfResult = csrfMiddleware(event);
  if (!csrfResult.isValid) {
    return {
      statusCode: 403,
      headers,
      body: JSON.stringify({ error: 'CSRF validation failed' }),
    };
  }

  try {
    const { imageBase64 } = JSON.parse(event.body || '{}');
    if (!imageBase64) {
      return fail(headers, {
        error: 'imageBase64 required',
        isNSFW: false,
        confidence: 0,
        category: 'Missing Input',
      });
    }

    const imageData =
      imageBase64.startsWith('data:') ? imageBase64 : `data:image/jpeg;base64,${imageBase64}`;

    const reqHeaders = { 'Content-Type': 'application/json' };
    const hfToken = process.env.HF_TOKEN;
    if (hfToken) reqHeaders.Authorization = `Bearer ${hfToken}`;

    const payloads = buildImagePayload(imageData);

    // Ateeqq supports /api/predict with image as {url: base64}. Try sync first, then async.
    let outputData = await callGradioSync(GRADIO_URL, imageData, reqHeaders, payloads);
    if (outputData == null || (Array.isArray(outputData) && outputData.length === 0)) {
      outputData = await callGradioAsync(GRADIO_URL, imageData, reqHeaders, hfToken, '/gradio_api/call/predict', payloads);
    }
    if (outputData == null || (Array.isArray(outputData) && outputData.length === 0)) {
      outputData = await callGradioAsync(GRADIO_URL, imageData, reqHeaders, hfToken, '/call/predict', payloads);
    }
    if (outputData == null || (Array.isArray(outputData) && outputData.length === 0)) {
      throw new Error('No result from Gradio (Space may be loading or use NSFW_GRADIO_URL)');
    }

    const raw = Array.isArray(outputData) ? outputData[0] : outputData;
    let isNSFW = false;
    let confidence = 0;
    let category = 'Unknown';
    const details = { porn: 0, sexy: 0, hentai: 0, drawing: 0, neutral: 0 };

    const isSafeLabel = (l) => {
      const s = String(l).toLowerCase();
      return s === '' || s === 'neutral' || s === 'sfw' || s === 'normal' || s.includes('safe');
    };

    if (typeof raw === 'string') {
      category = raw;
      const lower = raw.toLowerCase();
      isNSFW = !isSafeLabel(raw);
      confidence = isNSFW ? 0.8 : 0.2;
      details.neutral = isNSFW ? 0 : 0.8;
      if (isNSFW) details.sexy = 0.8;
    } else if (raw && typeof raw === 'object') {
      category = raw.label ?? raw.category ?? 'Unknown';
      const label = String(category).toLowerCase();
      const confidences = raw.confidences || raw.scores;

      if (Array.isArray(confidences) && confidences.length > 0) {
        const top = confidences[0];
        confidence = Number(top.confidence ?? top.score ?? 0);
        for (const item of confidences) {
          const k = String(item.label ?? item.name ?? '').toLowerCase();
          const v = Number(item.confidence ?? item.score ?? 0);
          if (k.includes('porn')) details.porn = v;
          else if (k.includes('sexy')) details.sexy = v;
          else if (k.includes('hentai')) details.hentai = v;
          else if (k.includes('draw')) details.drawing = v;
          else if (k.includes('neutral') || k.includes('sfw') || k.includes('safe') || k === 'normal') details.neutral = v;
        }
      } else {
        confidence = Number(raw.confidence ?? raw.score ?? 0);
        if (label.includes('porn')) details.porn = confidence;
        else if (label.includes('sexy')) details.sexy = confidence;
        else if (label.includes('hentai')) details.hentai = confidence;
        else if (label.includes('draw')) details.drawing = confidence;
        else if (label.includes('neutral') || label.includes('sfw') || label.includes('safe') || label === 'normal') details.neutral = confidence;
      }

      if (typeof raw.is_nsfw === 'boolean') {
        isNSFW = raw.is_nsfw;
      } else {
        isNSFW = !isSafeLabel(category);
      }
    }

    const userCategory = isNSFW ? 'Inappropriate' : category;

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        isNSFW,
        confidence,
        category: userCategory,
        details: {
          porn: details.porn,
          sexy: details.sexy,
          hentai: details.hentai,
          drawing: details.drawing,
          neutral: details.neutral,
        },
      }),
    };
  } catch (err) {
    console.error('NSFW check error:', err);
    return fail(headers, {
      error: err.message,
      isNSFW: false,
      confidence: 0,
      category: 'Detection Failed',
    });
  }
};
