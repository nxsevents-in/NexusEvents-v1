import { supabase } from '@/integrations/supabase/client';

export interface UserInterest {
  id: string;
  user_id: string;
  interest_type: string;
  interest_value: string;
  display_order: number;
  created_at: string;
  updated_at: string;
}

/**
 * Fetch user interests from database
 */
export const getUserInterests = async (userId: string): Promise<UserInterest[]> => {
  try {
    const { data, error } = await supabase
      .from('user_interests')
      .select('*')
      .eq('user_id', userId)
      .order('display_order');

    if (error) {
      // If table doesn't exist, return empty array
      if (error.code === '42P01') { // Table doesn't exist
        return [];
      }
      console.error('Error fetching user interests:', error);
      return [];
    }

    return (data || []) as UserInterest[];
  } catch (error) {
    console.error('Error in getUserInterests:', error);
    return [];
  }
};

/**
 * Check if user has completed interests
 */
export const hasCompletedInterests = async (userId: string): Promise<boolean> => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('interest_completed')
      .eq('user_id', userId)
      .single();

    if (error) {
      // If column doesn't exist, assume not completed
      if (error.code === '42703') { // Column doesn't exist
        return false;
      }
      console.error('Error checking interest completion:', error);
      return false;
    }

    return data?.interest_completed || false;
  } catch (error) {
    console.error('Error in hasCompletedInterests:', error);
    return false;
  }
};

/**
 * Save user interests to database with transaction-like behavior
 */
export const saveUserInterests = async (
  userId: string, 
  interests: string[]
): Promise<{ success: boolean; error?: string }> => {
  try {
    // Validate inputs
    if (!userId || !interests || interests.length === 0) {
      return { success: false, error: 'Invalid input parameters' };
    }

    // Step 1: Clear existing interests
    const { error: clearError } = await supabase
      .from('user_interests')
      .delete()
      .eq('user_id', userId)
      .eq('interest_type', 'preference');

    if (clearError) {
      // If table doesn't exist, that's okay for new users
      if (clearError.code === '42P01') {
        } else {
        console.error('Error clearing existing interests:', clearError);
        return { success: false, error: 'Failed to clear existing interests' };
      }
    }

    // Step 2: Save new interests
    const interestsData = interests.map((interest, index) => ({
      user_id: userId,
      interest_type: 'preference',
      interest_value: interest,
      display_order: index
    }));

    const { error: saveError } = await supabase
      .from('user_interests')
      .insert(interestsData);

    if (saveError) {
      // If table doesn't exist, that's a problem
      if (saveError.code === '42P01') {
        console.error('user_interests table does not exist');
        return { success: false, error: 'Database not set up for interests yet' };
      }
      console.error('Error saving interests:', saveError);
      return { success: false, error: 'Failed to save new interests' };
    }

    // Step 3: Update profile completion status
    const { error: profileError } = await supabase
      .from('profiles')
      .update({ interest_completed: true })
      .eq('user_id', userId);

    if (profileError) {
      // If column doesn't exist, that's okay for now
      if (profileError.code === '42703') {
        } else {
        console.error('Error updating profile:', profileError);
      }
      // Don't fail completely, but log the issue
      // The interests were saved successfully
    }

    // Step 4: Verify the save was successful
    const savedInterests = await getUserInterests(userId);
    const savedValues = savedInterests.map(interest => interest.interest_value);
    
    if (savedValues.length !== interests.length) {
      console.error('Interest count mismatch after save');
      return { success: false, error: 'Interest count verification failed' };
    }

    return { success: true };
  } catch (error) {
    console.error('Error in saveUserInterests:', error);
    return { success: false, error: 'Unexpected error occurred' };
  }
};

/**
 * Validate interest data consistency
 */
export const validateInterestConsistency = async (userId: string): Promise<{ isValid: boolean; issues: string[] }> => {
  const issues: string[] = [];
  
  try {
    // Check if profile has interest_completed flag
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('interest_completed')
      .eq('user_id', userId)
      .single();

    // If column doesn't exist, skip validation
    if (profileError && profileError.code === '42703') {
      return { isValid: true, issues: [] };
    }

    // Check if user has interests
    const interests = await getUserInterests(userId);
    
    if (profile?.interest_completed && interests.length === 0) {
      issues.push('Profile marked as completed but no interests found');
    }
    
    if (!profile?.interest_completed && interests.length > 0) {
      issues.push('Interests found but profile not marked as completed');
    }

    return { isValid: issues.length === 0, issues };
  } catch (error) {
    console.error('Error validating interest consistency:', error);
    return { isValid: false, issues: ['Validation error occurred'] };
  }
};

/**
 * Fix interest data inconsistencies
 */
export const fixInterestInconsistencies = async (userId: string): Promise<{ success: boolean; fixed: string[] }> => {
  const fixed: string[] = [];
  
  try {
    const { isValid, issues } = await validateInterestConsistency(userId);
    
    if (isValid) {
      return { success: true, fixed: [] };
    }

    // Get current interests
    const interests = await getUserInterests(userId);
    
    if (issues.includes('Profile marked as completed but no interests found')) {
      // Reset profile flag
      const { error } = await supabase
        .from('profiles')
        .update({ interest_completed: false })
        .eq('user_id', userId);
      
      if (!error) {
        fixed.push('Reset interest_completed flag');
      }
    }
    
    if (issues.includes('Interests found but profile not marked as completed')) {
      // Mark profile as completed
      const { error } = await supabase
        .from('profiles')
        .update({ interest_completed: true })
        .eq('user_id', userId);
      
      if (!error) {
        fixed.push('Set interest_completed flag');
      }
    }

    return { success: true, fixed };
  } catch (error) {
    console.error('Error fixing interest inconsistencies:', error);
    return { success: false, fixed: [] };
  }
}; 