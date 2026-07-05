/**
 * Script to fix subscription memory leaks in all affected files
 * This is a one-time fix that should be run and then committed
 */

import * as fs from 'fs';
import * as path from 'path';

// List of files with auth subscription memory leaks
const FILES_TO_FIX = [
  'src/pages/EventDetails.tsx',
  'src/pages/EventManage.tsx',
  'src/pages/Auth.tsx',
  'src/pages/CreateEvent.tsx',
  'src/pages/Settings.tsx',
  'src/pages/MyEvents.tsx',
  'src/pages/Profile.tsx',
  'src/pages/InterestCategory.tsx'
];

// Function to fix subscription memory leaks
const fixSubscriptionLeak = (filePath: string): void => {
  try {
    // console.log(`Fixing subscription leak in ${filePath}...`);
    
    // Read file content
    const content = fs.readFileSync(filePath, 'utf8');
    
    // Check if file already has the cleanup code
    if (content.includes('return () => subscription.unsubscribe()')) {
      // console.log(`  - File ${filePath} already fixed, skipping...`);
      return;
    }
    
    // Find the auth subscription pattern
    const subscriptionPattern = /const\s*{\s*data\s*:\s*{\s*subscription\s*}\s*}\s*=\s*supabase\.auth\.onAuthStateChange/;
    
    if (!subscriptionPattern.test(content)) {
      // console.log(`  - No subscription found in ${filePath}, skipping...`);
      return;
    }
    
    // Find the end of the useEffect block
    const useEffectEndPattern = /\s*}\s*\)\s*;(\s*supabase\.auth\.getSession\(\).*?\s*}\s*\))?(\s*\/\/.*)?(\s*\/\*.*\*\/)?(\s*$|\s*}\s*,\s*\[.*?\]\);)/s;
    
    // Replace with fixed code that includes cleanup
    const fixedContent = content.replace(
      useEffectEndPattern,
      (match, getSession, comment, multiComment, effectEnd) => {
        // If there's already a return statement, don't add another one
        if (match.includes('return () =>')) {
          return match;
        }
        
        // Determine if we need to add the getSession part
        const sessionPart = getSession || '';
        
        // Determine if we need to preserve comments
        const commentPart = comment || '';
        const multiCommentPart = multiComment || '';
        
        // Determine the end of the effect
        const endPart = effectEnd || '});';
        
        // Add the cleanup function before the end of the effect
        return `${sessionPart}${commentPart}${multiCommentPart}\n    // Clean up subscription when component unmounts\n    return () => subscription.unsubscribe();${endPart}`;
      }
    );
    
    // Write the fixed content back to the file
    fs.writeFileSync(filePath, fixedContent, 'utf8');
    
    // console.log(`  - Successfully fixed ${filePath}`);
  } catch (error) {
    console.error(`  - Error fixing ${filePath}:`, error);
  }
};

// Fix all files
const fixAllFiles = (): void => {
  // console.log('Starting subscription memory leak fixes...');
  
  FILES_TO_FIX.forEach(file => {
    const fullPath = path.resolve(process.cwd(), file);
    fixSubscriptionLeak(fullPath);
  });
  
  // console.log('Completed subscription memory leak fixes!');
};

// Run the fix
fixAllFiles();
