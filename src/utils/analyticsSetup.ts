import { supabase } from '@/integrations/supabase/client';

/**
 * Check if the analytics tables exist and create them if needed
 * @returns A promise that resolves to the status of the analytics tables
 */
export const checkAnalyticsTables = async (): Promise<{
  tableExists: boolean;
  visitorIdExists: boolean;
  recordCount: number;
  tableCreated?: boolean;
  columnAdded?: boolean;
  error?: string;
}> => {
  try {
    // Try to check if the analytics_event_views table exists directly
    const { data: tableExists, error: tableError } = await supabase
      .from('analytics_event_views')
      .select('id')
      .limit(1);
    
    if (tableError && tableError.code !== 'PGRST200') {
      console.warn('Error checking analytics_event_views table:', tableError);
      // Table doesn't exist, try to create it
      await createAnalyticsTable();
    }
    
    const { count, error: checkError } = await supabase
      .from('analytics_event_views')
      .select('*', { count: 'exact', head: true });
    
    const recordCount = checkError ? 0 : (count || 0);
    
    return {
      tableExists: !checkError,
      visitorIdExists: true, // Assume it exists if we created the table
      recordCount,
      tableCreated: tableError && !checkError,
    };
  } catch (error) {
    console.error('Error checking analytics tables:', error);
    return {
      tableExists: false,
      visitorIdExists: false,
      recordCount: 0,
      error: error.message
    };
  }
};

/**
 * Create the analytics_event_views table
 */
const createAnalyticsTable = async (): Promise<void> => {
  try {
    // Create the table using raw SQL
    const { error } = await supabase.rpc('create_analytics_views_table');
    
    if (error) {
      console.error('Error creating analytics table:', error);
    } else {
      // Success
    }
  } catch (error) {
    console.error('Error creating analytics table:', error);
  }
};

/**
 * Initialize analytics tables
 * This should be called early in the application lifecycle
 */
export const initAnalyticsTables = async (): Promise<void> => {
  try {
    const status = await checkAnalyticsTables();
    
    // If tables were created or modified, log it
    if (status.tableCreated || status.columnAdded) {
      // Tables were set up or modified
    }
    
    // Check if we can create a test record
    if (status.tableExists && status.visitorIdExists) {
      // Try to create a test record using direct SQL
      try {
        await supabase.rpc('create_test_analytics_record');
      } catch (e) {
        console.warn('Failed to create test analytics record:', e);
      }
    }
  } catch (error) {
    console.error('Failed to initialize analytics tables:', error);
  }
};

export default {
  checkAnalyticsTables,
  initAnalyticsTables
};
