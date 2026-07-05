import { supabase } from '@/integrations/supabase/client';

export const testSupabaseConnection = async () => {
  // === SUPABASE CONNECTION TEST ===
  
  try {
    console.log('🔍 Testing Supabase connection...');
    
    // Test 1: Basic connectivity with timeout
    console.log('Testing basic connectivity...');
    const { data: testData, error: testError } = await Promise.race([
      supabase.from('events').select('id').limit(1),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Database connection timeout')), 10000)
      )
    ]) as any;
    
    if (testError) {
      console.error('❌ Basic connectivity test failed:', testError);
      return {
        success: false,
        error: testError,
        message: `Database connection failed: ${testError.message}`
      };
    }
    
    console.log('✅ Basic connectivity test passed');
    
    // Test 2: Auth service with timeout
    console.log('Testing auth service...');
    const { data: { session }, error: authError } = await Promise.race([
      supabase.auth.getSession(),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Auth service timeout')), 10000)
      )
    ]) as any;
    
    if (authError) {
      console.error('❌ Auth service test failed:', authError);
      return {
        success: false,
        error: authError,
        message: `Auth service failed: ${authError.message}`
      };
    }
    
    console.log('✅ Auth service test passed');
    console.log(`Current session: ${session ? 'Active' : 'None'}`);
    
    // Test 3: Storage service with timeout
    console.log('Testing storage service...');
    const { data: buckets, error: storageError } = await Promise.race([
      supabase.storage.listBuckets(),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Storage service timeout')), 10000)
      )
    ]) as any;
    
    if (storageError) {
      console.error('❌ Storage service test failed:', storageError);
      return {
        success: false,
        error: storageError,
        message: `Storage service failed: ${storageError.message}`
      };
    }
    
    console.log('✅ Storage service test passed');
    console.log(`Available buckets: ${buckets?.map((b: any) => b.name) || []}`);
    
    console.log('🎉 All Supabase services are working correctly');
    return {
      success: true,
      message: 'All Supabase services are working correctly'
    };
    
  } catch (error: any) {
    console.error('❌ Supabase connection test failed:', error);
    return {
      success: false,
      error,
      message: error.message || 'Unknown error occurred during connection test'
    };
  }
};

export const checkNetworkConnectivity = async () => {
  // === NETWORK CONNECTIVITY TEST ===
  
  try {
    console.log('🌐 Testing network connectivity...');
    
    // Test 1: Basic internet connectivity with timeout
    console.log('Testing basic internet connectivity...');
    const response = await Promise.race([
      fetch('https://httpbin.org/get'),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Internet connectivity timeout')), 8000)
      )
    ]) as Response;
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    console.log('✅ Basic internet connectivity: OK');
    
    // Test 2: Supabase URL specifically with timeout
    console.log('Testing Supabase URL connectivity...');
    const supabaseResponse = await Promise.race([
      fetch('https://mlcykgpvkqmqrfgbqcqd.supabase.co/rest/v1/', {
        method: 'GET',
        headers: {
          'apikey': 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1sY3lrZ3B2a3FtcXJmZ2JxY3FkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQxNzkyNjIsImV4cCI6MjA2OTc1NTI2Mn0.qRc1OUeEI9EDWbyP1E5DZ4rurjG0jr-kg1_Uke8c6qE',
          'Authorization': 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1sY3lrZ3B2a3FtcXJmZ2JxY3FkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQxNzkyNjIsImV4cCI6MjA2OTc1NTI2Mn0.qRc1OUeEI9EDWbyP1E5DZ4rurjG0jr-kg1_Uke8c6qE'
        }
      }),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Supabase URL timeout')), 8000)
      )
    ]) as Response;
    
    console.log('✅ Supabase URL connectivity: OK');
    return { success: true };
    
  } catch (error: any) {
    console.error('❌ Network connectivity test failed:', error);
    return {
      success: false,
      error,
      message: `Network connectivity issue: ${error.message}`
    };
  }
};

// New function to test with retry logic
export const testConnectionWithRetry = async (maxRetries = 3) => {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    console.log(`🔄 Connection test attempt ${attempt}/${maxRetries}`);
    
    const networkTest = await checkNetworkConnectivity();
    if (!networkTest.success) {
      console.log(`❌ Network test failed on attempt ${attempt}`);
      if (attempt === maxRetries) {
        return { success: false, type: 'network', error: networkTest.error };
      }
      await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds before retry
      continue;
    }
    
    const supabaseTest = await testSupabaseConnection();
    if (!supabaseTest.success) {
      console.log(`❌ Supabase test failed on attempt ${attempt}`);
      if (attempt === maxRetries) {
        return { success: false, type: 'supabase', error: supabaseTest.error };
      }
      await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds before retry
      continue;
    }
    
    console.log('✅ All connection tests passed');
    return { success: true };
  }
  
  return { success: false, type: 'unknown', error: 'Max retries exceeded' };
}; 