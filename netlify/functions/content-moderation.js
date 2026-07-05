const { GoogleGenerativeAI } = require('@google/generative-ai');
const { csrfMiddleware } = require('./csrfUtils');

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
  
  // Validate CSRF token for POST requests
  if (event.httpMethod === 'POST') {
    const csrfResult = csrfMiddleware(event);
    if (!csrfResult.isValid) {
      console.warn('CSRF validation failed:', csrfResult.error);
      return {
        statusCode: 403,
        headers,
        body: JSON.stringify({ error: 'CSRF validation failed' }),
      };
    }
  }

  try {
    const { type, content, options } = JSON.parse(event.body);

    // Input validation
    if (!type || !content) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'Type and content are required' }),
      };
    }

    switch (type) {
      case 'text':
        return await handleTextModeration(content, options, headers);
      
      case 'image':
        return await handleImageModeration(content, options, headers);
      
      case 'url':
        return await handleURLModeration(content, options, headers);
      
      default:
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ error: 'Invalid content type' }),
        };
    }

  } catch (error) {
    console.error('Content moderation error:', error);
    
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: 'Failed to process content moderation',
        details: error.message,
      }),
    };
  }
};

// Moderate text content
async function handleTextModeration(content, options, headers) {
  try {
    // Initialize Gemini API - check both GEMINI_API_KEY and VITE_GEMINI_API_KEY
    const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
    if (!apiKey) {
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({
          error: 'Content moderation service not configured',
        }),
      };
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash-lite' });

    const prompt = `
    Analyze this text content for inappropriate or harmful content. Check for:

    1. **Hate speech or discrimination**
    2. **Violence or threats**
    3. **Sexual content or explicit material**
    4. **Spam or malicious links**
    5. **Personal information exposure**
    6. **Harassment or bullying**
    7. **Illegal activities**
    8. **Inappropriate language**

    Text to analyze: "${content}"

    Respond with a JSON object:
    {
      "isAppropriate": boolean,
      "confidence": number (0-100),
      "categories": ["category1", "category2"],
      "riskLevel": "LOW" | "MEDIUM" | "HIGH" | "CRITICAL",
      "reason": "detailed explanation",
      "recommendations": ["recommendation1", "recommendation2"]
    }

    Categories can include: hate_speech, violence, sexual_content, spam, harassment, illegal, inappropriate_language, personal_info
    `;

    const result = await model.generateContent(prompt, {
      generationConfig: {
        temperature: 0.1,
        topK: 32,
        topP: 1,
        maxOutputTokens: 1024,
      },
    });

    const response = await result.response;
    const text = response.text();

    // Parse JSON response
    let moderationResult;
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        moderationResult = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('No JSON found in response');
      }
    } catch (parseError) {
      console.error('Failed to parse moderation response:', parseError);
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          isAppropriate: true, // Fail safe
          confidence: 50,
          categories: [],
          riskLevel: 'LOW',
          reason: 'Content moderation service temporarily unavailable',
          recommendations: []
        }),
      };
    }

    // Additional security checks
    const securityChecks = performSecurityChecks(content);
    if (securityChecks.suspicious) {
      moderationResult.isAppropriate = false;
      moderationResult.categories.push('security_risk');
      moderationResult.riskLevel = 'HIGH';
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(moderationResult),
    };

  } catch (error) {
    console.error('Text moderation error:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'Failed to moderate text content' }),
    };
  }
}

// Moderate image content
async function handleImageModeration(content, options, headers) {
  try {
    // Initialize Gemini API - check both GEMINI_API_KEY and VITE_GEMINI_API_KEY
    const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
    if (!apiKey) {
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({
          error: 'Content moderation service not configured',
        }),
      };
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash-lite' });

    const prompt = `
    Analyze this image for inappropriate or harmful content. Check for:

    1. **NSFW (Not Safe For Work) content**
    2. **Violence or graphic content**
    3. **Hate symbols or offensive imagery**
    4. **Personal information (ID cards, documents)**
    5. **Malicious content or code**
    6. **Inappropriate gestures or behavior**

    Respond with a JSON object:
    {
      "isAppropriate": boolean,
      "confidence": number (0-100),
      "categories": ["category1", "category2"],
      "riskLevel": "LOW" | "MEDIUM" | "HIGH" | "CRITICAL",
      "reason": "detailed explanation",
      "recommendations": ["recommendation1", "recommendation2"]
    }

    Categories can include: nsfw, violence, hate_symbols, personal_info, malicious_content, inappropriate_behavior
    `;

    const imagePart = {
      inlineData: {
        data: content,
        mimeType: 'image/jpeg',
      },
    };

    const textPart = {
      text: prompt,
    };

    const result = await model.generateContent([textPart, imagePart], {
      generationConfig: {
        temperature: 0.1,
        topK: 32,
        topP: 1,
        maxOutputTokens: 1024,
      },
    });

    const response = await result.response;
    const text = response.text();

    // Parse JSON response
    let moderationResult;
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        moderationResult = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('No JSON found in response');
      }
    } catch (parseError) {
      console.error('Failed to parse image moderation response:', parseError);
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          isAppropriate: true, // Fail safe
          confidence: 50,
          categories: [],
          riskLevel: 'LOW',
          reason: 'Image moderation service temporarily unavailable',
          recommendations: []
        }),
      };
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(moderationResult),
    };

  } catch (error) {
    console.error('Image moderation error:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'Failed to moderate image content' }),
    };
  }
}

// Moderate URL content
async function handleURLModeration(content, options, headers) {
  try {
    // Basic URL validation
    if (!isValidURL(content)) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          isAppropriate: false,
          confidence: 100,
          categories: ['invalid_url'],
          riskLevel: 'HIGH',
          reason: 'Invalid URL format',
          recommendations: ['Provide a valid URL']
        }),
      };
    }

    // Check for suspicious URL patterns
    const suspiciousPatterns = [
      /javascript:/i,
      /data:text\/html/i,
      /vbscript:/i,
      /onload/i,
      /onerror/i,
      /<script/i,
      /<iframe/i
    ];

    for (const pattern of suspiciousPatterns) {
      if (pattern.test(content)) {
        return {
          statusCode: 200,
          headers,
          body: JSON.stringify({
            isAppropriate: false,
            confidence: 100,
            categories: ['malicious_url'],
            riskLevel: 'CRITICAL',
            reason: 'URL contains potentially malicious content',
            recommendations: ['Do not use URLs with script or data protocols']
          }),
        };
      }
    }

    // Check for known malicious domains (simplified)
    const maliciousDomains = [
      'malware.example.com',
      'phishing.example.com',
      'scam.example.com'
    ];

    const urlDomain = new URL(content).hostname;
    if (maliciousDomains.includes(urlDomain)) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          isAppropriate: false,
          confidence: 90,
          categories: ['malicious_domain'],
          riskLevel: 'HIGH',
          reason: 'URL points to a known malicious domain',
          recommendations: ['Avoid using this domain']
        }),
      };
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        isAppropriate: true,
        confidence: 80,
        categories: [],
        riskLevel: 'LOW',
        reason: 'URL appears to be safe',
        recommendations: []
      }),
    };

  } catch (error) {
    console.error('URL moderation error:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'Failed to moderate URL content' }),
    };
  }
}

// Perform additional security checks
function performSecurityChecks(content) {
  const checks = {
    suspicious: false,
    patterns: []
  };

  // Check for SQL injection patterns
  const sqlPatterns = [
    /(\b(union|select|insert|update|delete|drop|create|alter)\b)/i,
    /(--|\/\*|\*\/|;)/,
    /(\b(exec|execute|script|javascript|vbscript|onload|onerror)\b)/i,
  ];

  // Check for XSS patterns
  const xssPatterns = [
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    /javascript:/gi,
    /on\w+\s*=/gi,
    /<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi,
  ];

  // Check for personal information
  const personalInfoPatterns = [
    /\b\d{3}-\d{2}-\d{4}\b/, // SSN
    /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/, // Credit card
    /\b\d{10}\b/, // Phone number
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/, // Email
  ];

  // Run all checks
  for (const pattern of sqlPatterns) {
    if (pattern.test(content)) {
      checks.suspicious = true;
      checks.patterns.push('sql_injection');
    }
  }

  for (const pattern of xssPatterns) {
    if (pattern.test(content)) {
      checks.suspicious = true;
      checks.patterns.push('xss');
    }
  }

  for (const pattern of personalInfoPatterns) {
    if (pattern.test(content)) {
      checks.suspicious = true;
      checks.patterns.push('personal_info');
    }
  }

  return checks;
}

// Validate URL format
function isValidURL(string) {
  try {
    new URL(string);
    return true;
  } catch (_) {
    return false;
  }
}
