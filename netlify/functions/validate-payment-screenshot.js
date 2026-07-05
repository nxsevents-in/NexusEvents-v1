const { GoogleGenerativeAI } = require('@google/generative-ai');

exports.handler = async (event, context) => {
  // Enable CORS with proper origin restriction
  const allowedOrigins = process.env.ALLOWED_ORIGINS ?
    process.env.ALLOWED_ORIGINS.split(',') :
    [
      'https://nxsevents.in',
      'https://www.nxsevents.in',
      'https://dev.nxsevents.in',
      'https://nxsevents.netlify.app',
    ];

  const origin = event.headers.origin || '';
  const isAllowedOrigin = allowedOrigins.includes(origin) ||
    (process.env.NODE_ENV === 'development' && origin.startsWith('http://localhost'));

  const headers = {
    'Access-Control-Allow-Origin': isAllowedOrigin ? origin : allowedOrigins[0],
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Credentials': 'true',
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
    const { image, expectedAmount, expectedUPI } = JSON.parse(event.body);

    // Input validation
    if (!image) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'Image data is required' }),
      };
    }

    if (!expectedAmount || expectedAmount <= 0 || !Number.isFinite(expectedAmount)) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'Valid amount is required' }),
      };
    }

    // Validate base64 image data
    if (typeof image !== 'string' || !image.match(/^[A-Za-z0-9+/]*={0,2}$/)) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'Invalid image data format' }),
      };
    }

    // Check image size (rough estimate: base64 is ~4/3 of original size)
    const imageSizeInBytes = (image.length * 3) / 4;
    const maxSizeInBytes = 10 * 1024 * 1024; // 10MB

    if (imageSizeInBytes > maxSizeInBytes) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'Image size too large (max 10MB)' }),
      };
    }

    // Initialize Gemini API - check both GEMINI_API_KEY and VITE_GEMINI_API_KEY
    const apiKey = process.env.VITE_GEMINI_API_KEY;
    if (!apiKey) {
      console.error('Missing GEMINI_API_KEY or VITE_GEMINI_API_KEY environment variable');
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({
          error: 'Service configuration error',
          details: 'Validation service is not properly configured',
        }),
      };
    }

    const genAI = new GoogleGenerativeAI(apiKey);

    // Use Gemini 2.5 Flash Lite for optimal performance and availability
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash-lite' });

    // Create the prompt with enhanced security validation
    const prompt = `
    Analyze this image and determine if it's a valid UPI payment screenshot.
    
    CRITICAL TASK: Extract the 12-digit NUMERIC UPI Transaction ID / UTR.
    
    The User reported that the AI often fails to find the UTR. YOU MUST BE MORE AGGRESSIVE IN FINDING IT.
    
    LOOK FOR THESE LABELS:
    - "UPI transaction ID" (common in GPay)
    - "UTR"
    - "UPI Ref ID"
    - "Ref No"
    - "Reference Number"
    - "Txn ID"
    - "Order ID"
    - "Google transaction ID" (Use this ONLY if it is numeric. If it is alphanumeric like 'CICAg...', look for a separate 'UPI transaction ID' which is numeric).

    PRIORITY OF EXTRACTION:
    1. Look for a 12-digit NUMBER labeled "UPI transaction ID" or "UTR". This is the gold standard.
    2. Look for ANY 12-digit NUMBER in the screenshot that looks like a transaction ID.
    3. Ignore alphanumeric IDs (like 'CICAg...') unless NO numeric ID is found.
    
    PAYMENT DETAILS TO MATCH:
    - Expected Amount: ₹${expectedAmount}
    ${expectedUPI ? `- Expected UPI ID: ${expectedUPI}` : ''}

    STRICT VALIDATION RULES:
    1. ✅ MUST contain a visible 12-digit numeric ID. If clearly missing, set isValid to false.
    2. ✅ EXACT amount match: The main amount shown must be ₹${expectedAmount}.
    3. ✅ UPI ID match: If expected UPI ID is provided, the screenshot must show a payment TO that ID.
    4. ✅ Success Status: Must show "Success", "Paid", "Completed" or a Green Tick.

    UPI ID MASKING:
    - If UPI ID is masked (e.g. "user***@okicici"), verified match if visible parts align.

    response_format:
    {
      "isValid": boolean, 
      "confidence": number, // 0-100
      "reason": "Detailed explanation.",
      "detectedAmount": "Extracted amount",
      "detectedUPI": "Extracted UPI ID",
      "detectedTransactionId": "THE EXTRACTED 12-DIGIT NUMERIC ID. Return NULL only if absolutely no 12-digit number is visible."
    }`;

    // Generate content using Gemini
    const result = await model.generateContent([prompt, { inlineData: { data: image, mimeType: 'image/jpeg' } }]);
    const response = await result.response;
    const text = response.text();

    // Parse the JSON response
    let validationResult;
    try {
      // Extract JSON from the response (in case there's extra text)
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        validationResult = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('No JSON found in response');
      }
    } catch (parseError) {
      console.error('Error parsing Gemini response:', parseError);
      console.error('Raw response:', text);
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({
          error: 'Failed to parse AI validation response',
          details: 'The AI response was not in the expected format',
        }),
      };
    }

    // Validate the response structure
    if (typeof validationResult.isValid !== 'boolean' ||
      typeof validationResult.confidence !== 'number' ||
      typeof validationResult.reason !== 'string') {
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({
          error: 'Invalid AI validation response format',
          details: 'The AI response is missing required fields',
        }),
      };
    }

    // Ensure detectedTransactionId is present (can be null)
    if (!validationResult.hasOwnProperty('detectedTransactionId')) {
      validationResult.detectedTransactionId = null;
    }

    // Return the validation result
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(validationResult),
    };

  } catch (error) {
    console.error('Error in validate-payment-screenshot:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: 'Internal server error',
        details: error.message,
      }),
    };
  }
};
