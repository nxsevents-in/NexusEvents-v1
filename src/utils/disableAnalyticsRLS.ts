import { supabase } from '@/integrations/supabase/client';

/**
 * Disable RLS for analytics tables in development environments
 * This is useful for debugging and testing
 * DO NOT use in production!
 */
export const disableAnalyticsRLS = async (): Promise<void> => {
  // Only run in development
  if (import.meta.env.DEV) {
    try {
      // Use a raw SQL query to disable RLS
      const { error } = await supabase.rpc('disable_analytics_rls');
      
      if (error) {
        console.error('Failed to disable analytics RLS:', error);
      } else {
        // RLS disabled
      }
    } catch (error) {
      console.error('Error disabling analytics RLS:', error);
    }
  }
};

export default disableAnalyticsRLS;
