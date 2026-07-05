/**
 * Secure Logging Utility
 * Handles masking of sensitive data in logs
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface SecureLogOptions {
  level?: LogLevel;
  tags?: string[];
  maskSensitiveData?: boolean;
}

// Default options
const defaultOptions: SecureLogOptions = {
  level: 'info',
  tags: [],
  maskSensitiveData: true
};

// Patterns to identify sensitive data
const sensitivePatterns = [
  // Email addresses
  { pattern: /([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+)/g, replacement: '***@***.com' },
  
  // Phone numbers (various formats)
  { pattern: /(\+\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g, replacement: '***-***-****' },
  
  // Credit card numbers
  { pattern: /\b(?:\d{4}[\s-]?){3}\d{4}\b/g, replacement: '****-****-****-****' },
  
  // UPI IDs
  { pattern: /([a-zA-Z0-9._-]+@[a-zA-Z0-9]{3,})/g, replacement: '***@upi' },
  
  // Authentication tokens (JWT, Bearer)
  { pattern: /(Bearer\s+)[a-zA-Z0-9\-_=]+\.[a-zA-Z0-9\-_=]+\.?[a-zA-Z0-9\-_.+/=]*/gi, replacement: '$1[REDACTED]' },
  { pattern: /eyJ[a-zA-Z0-9\-_=]+\.[a-zA-Z0-9\-_=]+\.?[a-zA-Z0-9\-_.+/=]*/g, replacement: '[REDACTED_TOKEN]' },
  
  // API keys (common formats)
  { pattern: /api[_-]?key[=:]\s*['"]?\w+['"]?/gi, replacement: 'api_key=[REDACTED]' },
  { pattern: /sk_live_[0-9a-zA-Z]{24}/g, replacement: 'sk_live_[REDACTED]' },
  { pattern: /pk_live_[0-9a-zA-Z]{24}/g, replacement: 'pk_live_[REDACTED]' },
  
  // Passwords in URLs or parameters
  { pattern: /(password|passwd|pwd)[=:]\s*['"]?[^'"&\s]+['"]?/gi, replacement: '$1=[REDACTED]' },
  
  // IP addresses
  { pattern: /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g, replacement: '[REDACTED_IP]' },
  
  // Social security numbers
  { pattern: /\b\d{3}[-]?\d{2}[-]?\d{4}\b/g, replacement: '***-**-****' }
];

/**
 * Mask sensitive data in a string
 */
export const maskSensitiveData = (input: string): string => {
  if (!input) return input;
  
  let masked = input;
  sensitivePatterns.forEach(({ pattern, replacement }) => {
    masked = masked.replace(pattern, replacement);
  });
  
  return masked;
};

/**
 * Mask sensitive data in an object
 */
export const maskSensitiveObject = (obj: any): any => {
  if (!obj) return obj;
  if (typeof obj !== 'object') return obj;
  
  const sensitiveKeys = [
    'password', 'passwd', 'pwd', 'secret', 'token', 'apiKey', 'api_key', 
    'accessToken', 'access_token', 'refreshToken', 'refresh_token',
    'ssn', 'socialSecurity', 'creditCard', 'cardNumber', 'cvv', 'pin',
    'privateKey', 'private_key', 'secret_key', 'secretKey'
  ];
  
  const result = Array.isArray(obj) ? [...obj] : { ...obj };
  
  Object.keys(result).forEach(key => {
    // Check if this is a sensitive key
    if (sensitiveKeys.some(sk => key.toLowerCase().includes(sk.toLowerCase()))) {
      result[key] = '[REDACTED]';
    } 
    // Recursively mask nested objects
    else if (typeof result[key] === 'object' && result[key] !== null) {
      result[key] = maskSensitiveObject(result[key]);
    }
    // Check if string value contains sensitive data
    else if (typeof result[key] === 'string') {
      result[key] = maskSensitiveData(result[key]);
    }
  });
  
  return result;
};

/**
 * Secure logger function
 */
export const secureLog = (
  message: string,
  data?: any,
  options: SecureLogOptions = {}
): void => {
  const mergedOptions = { ...defaultOptions, ...options };
  const { level, tags, maskSensitiveData: shouldMask } = mergedOptions;
  
  // Format tags
  const tagString = tags && tags.length > 0 ? `[${tags.join(', ')}] ` : '';
  
  // Mask sensitive data if enabled
  const secureMessage = shouldMask ? maskSensitiveData(message) : message;
  const secureData = shouldMask && data ? maskSensitiveObject(data) : data;
  
  // Create timestamp
  const timestamp = new Date().toISOString();
  
  // Log with appropriate level
  switch (level) {
    case 'debug':
      console.debug(`${timestamp} ${tagString}${secureMessage}`, secureData);
      break;
    case 'warn':
      console.warn(`${timestamp} ${tagString}${secureMessage}`, secureData);
      break;
    case 'error':
      console.error(`${timestamp} ${tagString}${secureMessage}`, secureData);
      break;
    case 'info':
    default:
      console.info(`${timestamp} ${tagString}${secureMessage}`, secureData);
      break;
  }
  
  // In production, you would also send logs to a secure logging service
  if (import.meta.env.PROD) {
    // sendToSecureLoggingService(level, secureMessage, secureData);
  }
};

// Convenience methods
export const logDebug = (message: string, data?: any, tags?: string[]): void => 
  secureLog(message, data, { level: 'debug', tags });

export const logInfo = (message: string, data?: any, tags?: string[]): void => 
  secureLog(message, data, { level: 'info', tags });

export const logWarn = (message: string, data?: any, tags?: string[]): void => 
  secureLog(message, data, { level: 'warn', tags });

export const logError = (message: string, data?: any, tags?: string[]): void => 
  secureLog(message, data, { level: 'error', tags });

// Replace console.log globally (optional)
export const installGlobalSecureLogging = (): void => {
  const originalConsoleLog = console.log;
  const originalConsoleInfo = console.info;
  const originalConsoleWarn = console.warn;
  const originalConsoleError = console.error;
  const originalConsoleDebug = console.debug;
  
  console.log = (...args: any[]) => {
    const message = args[0] || '';
    const data = args.length > 1 ? args.slice(1) : undefined;
    secureLog(message, data, { level: 'info' });
    originalConsoleLog.apply(console, args);
  };
  
  console.info = (...args: any[]) => {
    const message = args[0] || '';
    const data = args.length > 1 ? args.slice(1) : undefined;
    secureLog(message, data, { level: 'info' });
    originalConsoleInfo.apply(console, args);
  };
  
  console.warn = (...args: any[]) => {
    const message = args[0] || '';
    const data = args.length > 1 ? args.slice(1) : undefined;
    secureLog(message, data, { level: 'warn' });
    originalConsoleWarn.apply(console, args);
  };
  
  console.error = (...args: any[]) => {
    const message = args[0] || '';
    const data = args.length > 1 ? args.slice(1) : undefined;
    secureLog(message, data, { level: 'error' });
    originalConsoleError.apply(console, args);
  };
  
  console.debug = (...args: any[]) => {
    const message = args[0] || '';
    const data = args.length > 1 ? args.slice(1) : undefined;
    secureLog(message, data, { level: 'debug' });
    originalConsoleDebug.apply(console, args);
  };
};
