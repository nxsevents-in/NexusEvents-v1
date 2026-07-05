import { supabase } from '@/integrations/supabase/client';

export const checkEventReportsTable = async () => {
  try {
    // Try to query the table to see if it exists
    const { data, error } = await (supabase as any)
      .from('event_reports')
      .select('id')
      .limit(1);

    if (error) {
      console.error('Event reports table check failed:', error);
      return {
        exists: false,
        error: error.message,
        accessible: false
      };
    }

    return {
      exists: true,
      error: null,
      accessible: true
    };
  } catch (error) {
    console.error('Error checking event reports table:', error);
    return {
      exists: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      accessible: false
    };
  }
};

export const testEventReportInsert = async (eventId: string) => {
  try {
    // Get current user
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      throw new Error('User not authenticated');
    }

    // Try to insert a test report
    const { data, error } = await (supabase as any)
      .from('event_reports')
      .insert({
        event_id: eventId,
        reported_by: user.id,
        report_reason: 'other',
        report_details: 'Test report to verify table functionality',
        status: 'pending'
      })
      .select();

    if (error) {
      throw error;
    }

    // Delete the test report
    await (supabase as any)
      .from('event_reports')
      .delete()
      .eq('id', data[0].id);

    return {
      success: true,
      error: null
    };
  } catch (error) {
    console.error('Test insert failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
};

