const { createClient } = require('@supabase/supabase-js');

// In-memory rate limiting store (would use Redis in production)
const ipAttempts = new Map();
const emailAttempts = new Map();

// Rate limiting configuration
const MAX_IP_ATTEMPTS = 10; // Max attempts per IP in the time window
const MAX_EMAIL_ATTEMPTS = 5; // Max attempts per email in the time window
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const LOCKOUT_MS = 30 * 60 * 1000; // 30 minutes lockout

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
    const { action, email, password } = JSON.parse(event.body);
    const clientIp = event.headers['client-ip'] || event.headers['x-forwarded-for'] || 'unknown';

    // Input validation
    if (!action || !email) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'Missing required fields' }),
      };
    }

    // Check IP-based rate limiting
    if (isRateLimited(clientIp, ipAttempts)) {
      console.warn(`Rate limit exceeded for IP: ${clientIp}`);
      return {
        statusCode: 429,
        headers: {
          ...headers,
          'Retry-After': Math.ceil(LOCKOUT_MS / 1000).toString(),
        },
        body: JSON.stringify({ 
          error: 'Too many authentication attempts',
          retryAfter: Math.ceil(LOCKOUT_MS / 1000)
        }),
      };
    }

    // Check email-based rate limiting for login/reset actions
    if ((action === 'login' || action === 'resetPassword') && isRateLimited(email, emailAttempts)) {
      console.warn(`Rate limit exceeded for email: ${email}`);
      return {
        statusCode: 429,
        headers: {
          ...headers,
          'Retry-After': Math.ceil(LOCKOUT_MS / 1000).toString(),
        },
        body: JSON.stringify({ 
          error: 'Too many authentication attempts for this account',
          retryAfter: Math.ceil(LOCKOUT_MS / 1000)
        }),
      };
    }

    // Initialize Supabase client
    const supabaseUrl = process.env.VITE_SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    
    if (!supabaseUrl || !supabaseServiceKey) {
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({ error: 'Server configuration error' }),
      };
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    let result;
    let success = false;

    switch (action) {
      case 'login':
        if (!password) {
          return {
            statusCode: 400,
            headers,
            body: JSON.stringify({ error: 'Password is required' }),
          };
        }

        result = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (result.error) {
          // Record failed attempt
          recordAttempt(clientIp, ipAttempts);
          recordAttempt(email, emailAttempts);
          
          return {
            statusCode: 401,
            headers,
            body: JSON.stringify({ error: 'Invalid credentials' }),
          };
        }

        // Clear attempts on successful login
        success = true;
        break;

      case 'resetPassword':
        result = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${origin}/reset-password`,
        });

        if (result.error) {
          // Record failed attempt
          recordAttempt(clientIp, ipAttempts);
          recordAttempt(email, emailAttempts);
          
          return {
            statusCode: 400,
            headers,
            body: JSON.stringify({ error: 'Failed to send password reset email' }),
          };
        }

        success = true;
        break;

      case 'signup':
        if (!password) {
          return {
            statusCode: 400,
            headers,
            body: JSON.stringify({ error: 'Password is required' }),
          };
        }

        // Check for existing user to prevent enumeration
        const { data: existingUsers } = await supabase
          .from('profiles')
          .select('email')
          .eq('email', email)
          .limit(1);

        if (existingUsers && existingUsers.length > 0) {
          // Don't reveal that the email exists, but don't create a new account
          return {
            statusCode: 200,
            headers,
            body: JSON.stringify({ 
              message: 'If your email exists in our system, you will receive a confirmation email.' 
            }),
          };
        }

        result = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${origin}/auth?verified=true`,
          },
        });

        if (result.error) {
          // Record failed attempt
          recordAttempt(clientIp, ipAttempts);
          
          return {
            statusCode: 400,
            headers,
            body: JSON.stringify({ error: 'Failed to create account' }),
          };
        }

        success = true;
        break;
      
      default:
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ error: 'Invalid action' }),
        };
    }

    // If successful, return appropriate response
    if (success) {
      // For security, don't include full auth data in response
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        success: true,
          message: action === 'login' ? 'Login successful' : 'Request processed successfully'
        }),
      };
    }

    // Fallback error
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'Authentication operation failed' }),
    };

  } catch (error) {
    console.error('Auth security error:', error);
    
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

// Check if a key (IP or email) is rate limited
function isRateLimited(key, attemptsMap) {
  const now = Date.now();
  const attempts = attemptsMap.get(key) || [];
  
  // Filter attempts within the time window
  const recentAttempts = attempts.filter(timestamp => (now - timestamp) < WINDOW_MS);
  
  // Check if max attempts exceeded
  const maxAttempts = attemptsMap === ipAttempts ? MAX_IP_ATTEMPTS : MAX_EMAIL_ATTEMPTS;
  return recentAttempts.length >= maxAttempts;
}

// Record an attempt for rate limiting
function recordAttempt(key, attemptsMap) {
  const now = Date.now();
  const attempts = attemptsMap.get(key) || [];
  
  // Filter attempts within the time window and add new attempt
  const recentAttempts = attempts
    .filter(timestamp => (now - timestamp) < WINDOW_MS)
    .concat([now]);
  
  attemptsMap.set(key, recentAttempts);
}

// Set up global cleanup to prevent memory leaks
// In a production environment, this would be handled by a Redis cache with TTL
setInterval(() => {
  const now = Date.now();
  
  // Clean up IP attempts
  for (const [key, timestamps] of ipAttempts.entries()) {
    const validAttempts = timestamps.filter(timestamp => (now - timestamp) < WINDOW_MS);
    
    if (validAttempts.length === 0) {
      ipAttempts.delete(key);
    } else {
      ipAttempts.set(key, validAttempts);
    }
  }
  
  // Clean up email attempts
  for (const [key, timestamps] of emailAttempts.entries()) {
    const validAttempts = timestamps.filter(timestamp => (now - timestamp) < WINDOW_MS);
    
    if (validAttempts.length === 0) {
      emailAttempts.delete(key);
    } else {
      emailAttempts.set(key, validAttempts);
    }
  }
}, WINDOW_MS);
