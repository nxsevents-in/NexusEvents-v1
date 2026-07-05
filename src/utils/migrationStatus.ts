import { supabase } from '@/integrations/supabase/client';

export interface MigrationStatus {
  userInterestsTable: boolean;
  customFieldsTable: boolean;
  eventCategoryColumn: boolean;
  profilesInterestCompleted: boolean;
  allMigrationsApplied: boolean;
  missingMigrations: string[];
}

/**
 * Check which migrations have been applied
 */
export const checkMigrationStatus = async (): Promise<MigrationStatus> => {
  const status: MigrationStatus = {
    userInterestsTable: false,
    customFieldsTable: false,
    eventCategoryColumn: false,
    profilesInterestCompleted: false,
    allMigrationsApplied: false,
    missingMigrations: []
  };

  try {
    // Check user_interests table
    try {
      await supabase.from('user_interests').select('id').limit(1);
      status.userInterestsTable = true;
    } catch (error: any) {
      if (error.code === '42P01') {
        status.missingMigrations.push('user_interests table');
      }
    }

    // Check event_custom_fields table
    try {
      await (supabase as any).from('event_custom_fields').select('id').limit(1);
      status.customFieldsTable = true;
    } catch (error: any) {
      if (error.code === '42P01') {
        status.missingMigrations.push('event_custom_fields table');
      }
    }

    // Check events.category column
    try {
      await supabase.from('events').select('category').limit(1);
      status.eventCategoryColumn = true;
    } catch (error: any) {
      if (error.code === '42703') {
        status.missingMigrations.push('events.category column');
      }
    }

    // Check profiles.interest_completed column
    try {
      await supabase.from('profiles').select('interest_completed').limit(1);
      status.profilesInterestCompleted = true;
    } catch (error: any) {
      if (error.code === '42703') {
        status.missingMigrations.push('profiles.interest_completed column');
      }
    }

    status.allMigrationsApplied = status.missingMigrations.length === 0;

    return status;
  } catch (error) {
    console.error('Error checking migration status:', error);
    return status;
  }
};

/**
 * Get migration instructions
 */
export const getMigrationInstructions = (missingMigrations: string[]): string => {
  if (missingMigrations.length === 0) {
    return 'All migrations are up to date!';
  }

  const instructions = [
    'To apply missing migrations, run:',
    '',
    'npx supabase db push',
    '',
    'Missing migrations:',
    ...missingMigrations.map(migration => `- ${migration}`)
  ];

  return instructions.join('\n');
}; 