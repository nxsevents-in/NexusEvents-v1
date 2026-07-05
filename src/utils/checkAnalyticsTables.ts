import { supabase } from '@/integrations/supabase/client';

/**
 * Check if analytics tables exist and have the right structure
 */
export const checkAnalyticsTables = async (): Promise<any> => {
  try {
    // Try to use the serverless function first
    try {
      const response = await fetch('/.netlify/functions/check-analytics-tables');
      if (response.ok) {
        const data = await response.json();
        return data;
      }
    } catch (e) {
      console.warn('Serverless function not available for checking analytics tables');
    }
    
    // Fallback to direct checks
    const result: any = {};
    
    // Check if the analytics_event_shares table exists
    try {
      const { data: sharesTableExists, error: sharesTableError } = await supabase.rpc('check_table_exists', {
        table_name: 'analytics_event_shares'
      });
      
      result.sharesTableExists = sharesTableExists;
      result.sharesTableError = sharesTableError?.message;
    } catch (e) {
      result.sharesTableCheckError = e.message;
    }
    
    // Check if the visitor_id column exists
    try {
      const { data: visitorIdExists, error: visitorIdError } = await supabase.rpc('check_column_exists', {
        table_name: 'analytics_event_shares',
        column_name: 'visitor_id'
      });
      
      result.visitorIdExists = visitorIdExists;
      result.visitorIdError = visitorIdError?.message;
    } catch (e) {
      result.visitorIdCheckError = e.message;
    }
    
    // Try to create a test record
    try {
      const { data, error } = await supabase
        .from('analytics_event_shares')
        .insert({
          event_id: '00000000-0000-0000-0000-000000000000',
          platform: 'test',
          visitor_id: 'test-visitor',
          share_url: 'https://test.com'
        })
        .select();
        
      result.insertResult = data;
      result.insertError = error?.message;
    } catch (e) {
      result.insertError = e.message;
    }
    
    // Get record count
    try {
      const { count, error: countError } = await supabase
        .from('analytics_event_shares')
        .select('*', { count: 'exact', head: true });
        
      result.recordCount = count;
      result.countError = countError?.message;
    } catch (e) {
      result.countError = e.message;
    }
    
    return result;
  } catch (error) {
    console.error('Error checking analytics tables:', error);
    return { error: error.message };
  }
};
