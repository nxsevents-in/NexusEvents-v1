import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { trackEventShare } from '@/utils/analyticsTracking';
import { checkAnalyticsTables } from '@/utils/checkAnalyticsTables';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from '@/integrations/supabase/client';

interface TestShareTrackingProps {
  eventId: string;
}

const TestShareTracking: React.FC<TestShareTrackingProps> = ({ eventId }) => {
  const [isChecking, setIsChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<any>(null);
  const [isSharing, setIsSharing] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  const handleCheckTables = async () => {
    setIsChecking(true);
    try {
      const result = await checkAnalyticsTables();
      setCheckResult(result);
    } catch (error) {
      setCheckResult({ error: error.message });
    } finally {
      setIsChecking(false);
    }
  };
  
  const handleTestShare = async () => {
    setIsSharing(true);
    try {
      await trackEventShare(eventId, 'other', `https://nexusevents.com/event/${eventId}`);
      alert('Share tracking test completed. Check console for logs.');
    } catch (error) {
      alert(`Share tracking test failed: ${error.message}`);
    } finally {
      setIsSharing(false);
    }
  };
  
  const handleRefreshSchema = async () => {
    setIsRefreshing(true);
    try {
      // Try using the serverless function first
      try {
        const response = await fetch('/.netlify/functions/refresh-schema-cache');
        if (response.ok) {
          const data = await response.json();
          alert('Schema cache refreshed successfully via serverless function.');
          return;
        }
      } catch (e) {
        console.warn('Serverless function not available for schema refresh');
      }
      
      // Fallback to direct RPC call
      const { data, error } = await supabase.rpc('refresh_schema_cache');
      
      if (error) {
        throw error;
      }
      
      alert('Schema cache refreshed successfully via direct RPC.');
    } catch (error) {
      alert(`Failed to refresh schema cache: ${error.message}`);
    } finally {
      setIsRefreshing(false);
    }
  };
  
  return (
    <Card className="bg-white dark:bg-gray-800">
      <CardHeader>
        <CardTitle>Test Share Tracking</CardTitle>
        <CardDescription>Debug tools for share tracking</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-4">
          <Button 
            variant="outline" 
            onClick={handleCheckTables} 
            disabled={isChecking}
          >
            {isChecking ? 'Checking...' : 'Check Analytics Tables'}
          </Button>
          
          <Button 
            variant="outline" 
            onClick={handleTestShare} 
            disabled={isSharing}
          >
            {isSharing ? 'Testing...' : 'Test Share Tracking'}
          </Button>
          
          <Button 
            variant="outline" 
            onClick={handleRefreshSchema} 
            disabled={isRefreshing}
          >
            {isRefreshing ? 'Refreshing...' : 'Refresh Schema Cache'}
          </Button>
        </div>
        
        {checkResult && (
          <div className="mt-4 p-4 bg-gray-50 dark:bg-gray-900 rounded-md">
            <h3 className="font-medium mb-2">Check Results:</h3>
            <pre className="text-xs overflow-auto max-h-60 p-2 bg-gray-100 dark:bg-gray-800 rounded">
              {JSON.stringify(checkResult, null, 2)}
            </pre>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default TestShareTracking;
