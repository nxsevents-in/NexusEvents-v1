// Auth configuration utilities
export const getAuthRedirectUrl = () => {
  if (import.meta.env.PROD) {
    return "https://nxsevents.in/oauth-callback";
  }
  return `${window.location.origin}/oauth-callback`;
};

export const getSupabaseUrl = () => {
  return import.meta.env.VITE_SUPABASE_URL || "https://mlcykgpvkqmqrfgbqcqd.supabase.co";
};

// Instructions for Supabase configuration
export const SUPABASE_CONFIG_INSTRUCTIONS = `
To properly configure email verification redirects in Supabase:

1. Go to your Supabase Dashboard: https://supabase.com/dashboard
2. Select your project
3. Go to Authentication > URL Configuration
4. Set the Site URL to: https://nxsevents.in
5. Add these URLs to "Redirect URLs":
   - https://nxsevents.in/oauth-callback
   - http://localhost:5173/oauth-callback (for development)
   - http://localhost:3000/oauth-callback (if using different dev port)

6. Save the configuration

This ensures that email verification links will redirect properly to your app.
`;

// Debug function to log current configuration
export const logAuthConfig = () => {
  // Configuration logged
}; 