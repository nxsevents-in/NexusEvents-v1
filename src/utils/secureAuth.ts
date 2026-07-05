/**
 * Secure Authentication Service
 * Uses rate-limited server endpoints for authentication operations
 */

export interface AuthResult {
  success: boolean;
  message: string;
  error?: string;
  retryAfter?: number;
}

/**
 * Securely login with email and password
 */
export const secureLogin = async (
  email: string,
  password: string
): Promise<AuthResult> => {
  try {
    // Input validation
    if (!email || !password) {
      return {
        success: false,
        message: 'Email and password are required',
        error: 'VALIDATION_ERROR'
      };
    }

    // Use secure authentication endpoint
    const functionUrl = import.meta.env.DEV 
      ? 'http://localhost:8888/.netlify/functions/auth-security'
      : '/.netlify/functions/auth-security';

    const response = await fetch(functionUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: 'login',
        email,
        password
      })
    });

    // Handle rate limiting
    if (response.status === 429) {
      const data = await response.json();
      return {
        success: false,
        message: data.error || 'Too many attempts. Please try again later.',
        error: 'RATE_LIMITED',
        retryAfter: data.retryAfter || 1800 // Default 30 minutes
      };
    }

    if (!response.ok) {
      const data = await response.json();
      return {
        success: false,
        message: data.error || 'Authentication failed',
        error: 'AUTH_ERROR'
      };
    }

    const result = await response.json();
    return {
      success: true,
      message: result.message || 'Login successful'
    };

  } catch (error) {
    console.error('Secure login error:', error);
    return {
      success: false,
      message: 'An unexpected error occurred during login',
      error: 'SYSTEM_ERROR'
    };
  }
};

/**
 * Securely sign up with email and password
 */
export const secureSignUp = async (
  email: string,
  password: string,
  userData?: Record<string, string>
): Promise<AuthResult> => {
  try {
    // Input validation
    if (!email || !password) {
      return {
        success: false,
        message: 'Email and password are required',
        error: 'VALIDATION_ERROR'
      };
    }

    // Use secure authentication endpoint
    const functionUrl = import.meta.env.DEV 
      ? 'http://localhost:8888/.netlify/functions/auth-security'
      : '/.netlify/functions/auth-security';

    const response = await fetch(functionUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: 'signup',
        email,
        password,
        userData
      })
    });

    // Handle rate limiting
    if (response.status === 429) {
      const data = await response.json();
      return {
        success: false,
        message: data.error || 'Too many attempts. Please try again later.',
        error: 'RATE_LIMITED',
        retryAfter: data.retryAfter || 1800 // Default 30 minutes
      };
    }

    if (!response.ok) {
      const data = await response.json();
      return {
        success: false,
        message: data.error || 'Registration failed',
        error: 'AUTH_ERROR'
      };
    }

    const result = await response.json();
    return {
      success: true,
      message: result.message || 'Registration successful'
    };

  } catch (error) {
    console.error('Secure signup error:', error);
    return {
      success: false,
      message: 'An unexpected error occurred during registration',
      error: 'SYSTEM_ERROR'
    };
  }
};

/**
 * Securely request password reset
 */
export const secureResetPassword = async (
  email: string
): Promise<AuthResult> => {
  try {
    // Input validation
    if (!email) {
      return {
        success: false,
        message: 'Email is required',
        error: 'VALIDATION_ERROR'
      };
    }

    // Use secure authentication endpoint
    const functionUrl = import.meta.env.DEV 
      ? 'http://localhost:8888/.netlify/functions/auth-security'
      : '/.netlify/functions/auth-security';

    const response = await fetch(functionUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: 'resetPassword',
        email
      })
    });

    // Handle rate limiting
    if (response.status === 429) {
      const data = await response.json();
      return {
        success: false,
        message: data.error || 'Too many attempts. Please try again later.',
        error: 'RATE_LIMITED',
        retryAfter: data.retryAfter || 1800 // Default 30 minutes
      };
    }

    // For security reasons, always return success even if email doesn't exist
    return {
      success: true,
      message: 'If your email exists in our system, you will receive a reset link.'
    };

  } catch (error) {
    console.error('Secure password reset error:', error);
    // For security reasons, don't reveal errors
    return {
      success: true,
      message: 'If your email exists in our system, you will receive a reset link.'
    };
  }
};
