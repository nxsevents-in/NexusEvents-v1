import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { validateInterestConsistency, fixInterestInconsistencies } from '@/utils/userInterests';
import { checkMigrationStatus, getMigrationInstructions } from '@/utils/migrationStatus';
import { Loader } from '@/components/ui/loader';

const InterestChecker: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isChecking, setIsChecking] = useState(true);

  const [dbSetupRequired, setDbSetupRequired] = useState(false);
  const [missingMigrations, setMissingMigrations] = useState<string[]>([]);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const checkInterests = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
          setIsChecking(false);
          return;
        }

        // Skip check for certain routes
        const skipRoutes = ['/auth', '/interests', '/'];
        if (skipRoutes.includes(location.pathname)) {
          setIsChecking(false);
          return;
        }

        // Check migration status
        const migrationStatus = await checkMigrationStatus();
        
        if (!migrationStatus.allMigrationsApplied) {
          setMissingMigrations(migrationStatus.missingMigrations);
          setDbSetupRequired(true);
          setIsChecking(false);
          return;
        }

        // Check for data consistency issues
        const { isValid, issues } = await validateInterestConsistency(user.id);
        
        if (!isValid) {
          // Try to fix inconsistencies automatically
          const { success, fixed } = await fixInterestInconsistencies(user.id);
          
          if (success && fixed.length > 0) {

          }
        }


        setIsChecking(false);
      } catch (error) {
        console.error('Error in interest checker:', error);
        setIsChecking(false);
      }
    };

    checkInterests();
    // We intentionally only run this once on mount so navigation between
    // pages doesn't trigger a full-screen loading state each time.
  }, [navigate]);

  if (isChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader size="lg" className="mx-auto mb-4 text-gray-900 dark:text-gray-100" />
          <p className="text-gray-600 dark:text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  if (dbSetupRequired) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 text-center">
          <div className="text-yellow-500 mb-4">
            <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
          <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-2">
            Database Setup Required
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            The interests feature requires database migrations to be run. Please run the migrations to enable this feature.
          </p>
          <div className="bg-gray-100 dark:bg-gray-700 rounded p-3 text-sm text-gray-700 dark:text-gray-300 font-mono mb-4">
            npx supabase db push
          </div>
          {missingMigrations.length > 0 && (
            <div className="text-left">
              <p className="text-sm font-medium text-gray-900 dark:text-gray-100 mb-2">Missing migrations:</p>
              <ul className="text-sm text-gray-600 dark:text-gray-400 space-y-1">
                {missingMigrations.map((migration, index) => (
                  <li key={index} className="flex items-center">
                    <span className="w-2 h-2 bg-red-500 rounded-full mr-2"></span>
                    {migration}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

export default InterestChecker; 