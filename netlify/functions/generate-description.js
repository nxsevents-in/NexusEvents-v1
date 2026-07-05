const { GoogleGenerativeAI } = require('@google/generative-ai');

exports.handler = async (event, context) => {
  // Enable CORS with proper origin restriction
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
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };

  // Handle preflight requests
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers,
      body: '',
    };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  try {
    const { prompt } = JSON.parse(event.body);

    if (!prompt) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'Prompt is required' }),
      };
    }

    // Initialize Gemini API
    const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
    if (!apiKey) {
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({
          error: 'Gemini API key not configured',
          details: 'Please set GEMINI_API_KEY environment variable',
        }),
      };
    }
    
    const genAI = new GoogleGenerativeAI(apiKey);
    
    // Use Gemini 2.5 Flash Lite for text generation
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash-lite' });

    // Generate content with optimized configuration
    const result = await model.generateContent(prompt, {
      generationConfig: {
        temperature: 0.7,
        topK: 40,
        topP: 0.95,
        maxOutputTokens: 800,
      },
    });

    const response = await result.response;
    const generatedText = response.text();

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        generatedText,
        success: true,
      }),
    };

  } catch (error) {
    console.error('Error generating description:', error);
    
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: 'Failed to generate description',
        details: error.message,
      }),
    };
  }
};
