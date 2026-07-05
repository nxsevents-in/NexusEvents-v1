/**
 * CSRF Protection Utility
 * Implements Double Submit Cookie pattern for CSRF protection
 */

// Generate a cryptographically secure random token
export const generateCSRFToken = (): string => {
  const array = new Uint8Array(32);
  const cryptoObj = typeof window !== 'undefined' ? (window.crypto || (window as any).msCrypto) : (globalThis.crypto);
  
  if (cryptoObj && cryptoObj.getRandomValues) {
    cryptoObj.getRandomValues(array);
  } else {
    // Fallback for insecure contexts or older browsers
    for (let i = 0; i < array.length; i++) {
      array[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
};


// Set CSRF token in cookie and return token for form submission
export const setupCSRFProtection = (): string => {
  const csrfToken = generateCSRFToken();
  
  const isSecure = window.location.protocol === 'https:';
  document.cookie = `csrf_token=${csrfToken}; path=/; SameSite=${isSecure ? 'Strict' : 'Lax'}${isSecure ? '; secure' : ''}`;
  
  return csrfToken;
};

// Get CSRF token from cookie
export const getCSRFTokenFromCookie = (): string | null => {
  const cookies = document.cookie.split(';');
  for (const cookie of cookies) {
    const [name, value] = cookie.trim().split('=');
    if (name === 'csrf_token') {
      return value;
    }
  }
  return null;
};

// Add CSRF token to request headers
export const addCSRFTokenToHeaders = (headers: Record<string, string> = {}): Record<string, string> => {
  const csrfToken = getCSRFTokenFromCookie();
  
  if (csrfToken) {
    return {
      ...headers,
      'X-CSRF-Token': csrfToken
    };
  }
  
  return headers;
};

// Create a fetch wrapper with CSRF protection
export const fetchWithCSRF = async (
  url: string, 
  options: RequestInit = {}
): Promise<Response> => {
  // Only add CSRF protection for mutating requests
  const method = options.method?.toUpperCase() || 'GET';
  
  if (method !== 'GET' && method !== 'HEAD') {
    // For mutating requests, ensure we have CSRF protection
    const csrfToken = getCSRFTokenFromCookie() || setupCSRFProtection();
    
    // Add CSRF token to headers
    const headers = new Headers(options.headers || {});
    headers.append('X-CSRF-Token', csrfToken);
    
    // Return fetch with CSRF headers
    return fetch(url, {
      ...options,
      headers
    });
  }
  
  // For non-mutating requests, proceed normally
  return fetch(url, options);
};

// Validate CSRF token on the server side (for Netlify functions)
export const validateCSRFToken = (
  token: string | undefined | null, 
  cookieHeader: string | undefined | null
): boolean => {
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

// CSRF middleware for Netlify functions
export const csrfMiddleware = (event: any): { isValid: boolean; error?: string } => {
  // Only check CSRF for mutating methods
  const method = event.httpMethod.toUpperCase();
  
  if (method !== 'GET' && method !== 'HEAD') {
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
