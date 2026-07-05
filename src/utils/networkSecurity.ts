/**
 * Network Security Utilities
 * Handles input validation, request sanitization, and security measures
 */

// Input validation patterns
const VALIDATION_PATTERNS = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  upiId: /^[a-zA-Z0-9._-]+@[a-zA-Z]{3,}$/,
  amount: /^\d+(\.\d{1,2})?$/,
  base64: /^[A-Za-z0-9+/]*={0,2}$/,
  url: /^https?:\/\/[^\s/$.?#].[^\s]*$/,
  phone: /^[+]?[\d\s\-\(\)]{10,}$/,
};

// Maximum limits for security
const SECURITY_LIMITS = {
  maxImageSize: 10 * 1024 * 1024, // 10MB
  maxTextLength: 10000,
  maxArrayLength: 1000,
  maxRequestSize: 50 * 1024 * 1024, // 50MB
  maxFileSize: 5 * 1024 * 1024, // 5MB
};

/**
 * Sanitize and validate input data
 */
export const sanitizeInput = (input: any, type: 'string' | 'email' | 'number' | 'array' | 'object'): any => {
  if (input === null || input === undefined) {
    return null;
  }

  switch (type) {
    case 'string':
      if (typeof input !== 'string') {
        throw new Error('Invalid string input');
      }
      // Remove potentially dangerous characters
      return input
        .trim()
        .replace(/[<>]/g, '') // Remove < and > to prevent XSS
        .substring(0, SECURITY_LIMITS.maxTextLength);

    case 'email':
      if (typeof input !== 'string' || !VALIDATION_PATTERNS.email.test(input)) {
        throw new Error('Invalid email format');
      }
      return input.trim().toLowerCase();

    case 'number':
      const num = Number(input);
      if (isNaN(num) || !Number.isFinite(num)) {
        throw new Error('Invalid number input');
      }
      return num;

    case 'array':
      if (!Array.isArray(input)) {
        throw new Error('Invalid array input');
      }
      if (input.length > SECURITY_LIMITS.maxArrayLength) {
        throw new Error('Array too large');
      }
      return input;

    case 'object':
      if (typeof input !== 'object' || Array.isArray(input)) {
        throw new Error('Invalid object input');
      }
      return input;

    default:
      throw new Error('Unknown input type');
  }
};

/**
 * Validate UPI ID format
 */
export const validateUPIId = (upiId: string): boolean => {
  if (!upiId || typeof upiId !== 'string') {
    return false;
  }
  return VALIDATION_PATTERNS.upiId.test(upiId.trim());
};

/**
 * Validate amount format
 */
export const validateAmount = (amount: number): boolean => {
  if (!amount || !Number.isFinite(amount) || amount <= 0) {
    return false;
  }
  return VALIDATION_PATTERNS.amount.test(amount.toString());
};

/**
 * Validate base64 image data
 */
export const validateBase64Image = (base64Data: string): boolean => {
  if (!base64Data || typeof base64Data !== 'string') {
    return false;
  }
  
  // Check base64 format
  if (!VALIDATION_PATTERNS.base64.test(base64Data)) {
    return false;
  }
  
  // Check size
  const sizeInBytes = Math.ceil((base64Data.length * 3) / 4);
  if (sizeInBytes > SECURITY_LIMITS.maxImageSize) {
    return false;
  }
  
  return true;
};

/**
 * Validate file upload
 */
export const validateFileUpload = (file: File): { isValid: boolean; error?: string } => {
  // Check file size
  if (file.size > SECURITY_LIMITS.maxFileSize) {
    return { isValid: false, error: 'File too large' };
  }
  
  // Check file type
  const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    return { isValid: false, error: 'Invalid file type' };
  }
  
  return { isValid: true };
};

/**
 * Sanitize URL
 */
export const sanitizeUrl = (url: string): string | null => {
  if (!url || typeof url !== 'string') {
    return null;
  }
  
  const trimmedUrl = url.trim();
  
  // Ensure HTTPS
  if (!trimmedUrl.startsWith('https://')) {
    return null;
  }
  
  // Validate URL format
  if (!VALIDATION_PATTERNS.url.test(trimmedUrl)) {
    return null;
  }
  
  return trimmedUrl;
};

/**
 * Rate limiting helper with automatic cleanup
 */
export class RateLimiter {
  private requests: Map<string, number[]> = new Map();
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor(maxRequests: number = 10, windowMs: number = 60000, cleanupIntervalMs: number = 300000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    
    // Set up automatic cleanup to prevent memory leaks
    this.cleanupInterval = setInterval(() => this.cleanup(), cleanupIntervalMs);
  }

  isAllowed(identifier: string): boolean {
    const now = Date.now();
    const windowStart = now - this.windowMs;
    
    if (!this.requests.has(identifier)) {
      this.requests.set(identifier, [now]);
      return true;
    }
    
    const requests = this.requests.get(identifier)!;
    const recentRequests = requests.filter(time => time > windowStart);
    
    if (recentRequests.length >= this.maxRequests) {
      return false;
    }
    
    recentRequests.push(now);
    this.requests.set(identifier, recentRequests);
    return true;
  }

  /**
   * Clean up expired entries to prevent memory leaks
   */
  cleanup(): void {
    const now = Date.now();
    const windowStart = now - this.windowMs;
    
    // For each identifier, remove expired timestamps
    for (const [identifier, timestamps] of this.requests.entries()) {
      const validTimestamps = timestamps.filter(time => time > windowStart);
      
      if (validTimestamps.length === 0) {
        // If no valid timestamps remain, remove the entire entry
        this.requests.delete(identifier);
      } else if (validTimestamps.length !== timestamps.length) {
        // If some timestamps were removed, update the entry
        this.requests.set(identifier, validTimestamps);
      }
    }
  }

  /**
   * Clear all rate limiting data
   */
  clear(): void {
    this.requests.clear();
  }

  /**
   * Dispose of the rate limiter and clean up resources
   */
  dispose(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.requests.clear();
  }
}

/**
 * CSRF token generation and validation
 */
export const generateCSRFToken = (): string => {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
};

/**
 * Validate CSRF token
 */
export const validateCSRFToken = (token: string, storedToken: string): boolean => {
  if (!token || !storedToken) {
    return false;
  }
  
  // Use timing-safe comparison
  if (token.length !== storedToken.length) {
    return false;
  }
  
  let result = 0;
  for (let i = 0; i < token.length; i++) {
    result |= token.charCodeAt(i) ^ storedToken.charCodeAt(i);
  }
  
  return result === 0;
};

/**
 * Secure request headers
 */
export const getSecureHeaders = (): Record<string, string> => {
  return {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-XSS-Protection': '1; mode=block',
  };
};

/**
 * Log security events
 */
export const logSecurityEvent = (event: string, details: any): void => {
  // In production, this should send to a security monitoring service
};

/**
 * Check for suspicious patterns
 */
export const detectSuspiciousPatterns = (input: string): string[] => {
  const patterns: string[] = [];
  
  // SQL injection patterns
  const sqlPatterns = [
    /(\b(union|select|insert|update|delete|drop|create|alter)\b)/i,
    /(--|\/\*|\*\/|;)/,
    /(\b(exec|execute|script|javascript|vbscript|onload|onerror)\b)/i,
  ];
  
  // XSS patterns
  const xssPatterns = [
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    /javascript:/gi,
    /on\w+\s*=/gi,
    /<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi,
  ];
  
  // Check for patterns
  sqlPatterns.forEach((pattern, index) => {
    if (pattern.test(input)) {
      patterns.push(`SQL injection pattern ${index + 1} detected`);
    }
  });
  
  xssPatterns.forEach((pattern, index) => {
    if (pattern.test(input)) {
      patterns.push(`XSS pattern ${index + 1} detected`);
    }
  });
  
  return patterns;
};
