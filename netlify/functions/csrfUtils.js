// CSRF protection utilities for Netlify functions

/**
 * Validate CSRF token on the server side
 */
const validateCSRFToken = (token, cookieHeader) => {
  if (!token || !cookieHeader) {
    return false;
  }
  
  // Extract CSRF token from cookie header
  const csrfCookieMatch = cookieHeader.match(/csrf_token=([^;]+)/);
  if (!csrfCookieMatch) {
    return false;
  }
  
  const cookieToken = csrfCookieMatch[1];
  
  // Use timing-safe comparison to prevent timing attacks
  if (token.length !== cookieToken.length) {
    return false;
  }
  
  let result = 0;
  for (let i = 0; i < token.length; i++) {
    result |= token.charCodeAt(i) ^ cookieToken.charCodeAt(i);
  }
  
  return result === 0;
};

/**
 * CSRF middleware for Netlify functions
 */
const csrfMiddleware = (event) => {
  // Only check CSRF for mutating methods
  const method = event.httpMethod.toUpperCase();
  
  if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
    const csrfToken = event.headers['x-csrf-token'];
    const cookieHeader = event.headers.cookie;
    
    if (!validateCSRFToken(csrfToken, cookieHeader)) {
      return {
        isValid: false,
        error: 'CSRF token validation failed'
      };
    }
  }
  
  return { isValid: true };
};

module.exports = {
  validateCSRFToken,
  csrfMiddleware
};
