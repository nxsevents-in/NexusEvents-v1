const { createClient } = require('@supabase/supabase-js');
const { csrfMiddleware } = require('./csrfUtils');

exports.handler = async (event, context) => {
  // Enable CORS with proper origin restriction
  const allowedOrigins = process.env.ALLOWED_ORIGINS ? 
    process.env.ALLOWED_ORIGINS.split(',') : 
    [
      'https://nxsevents.in',
      'https://www.nxsevents.in',
      'https://dev.nxsevents.in',
      'https://nxsevents.netlify.app',
    ];
  
  const origin = event.headers.origin || '';
  const isAllowedOrigin = allowedOrigins.includes(origin) || 
    (process.env.NODE_ENV === 'development' && origin.startsWith('http://localhost'));
  
  const headers = {
    'Access-Control-Allow-Origin': isAllowedOrigin ? origin : allowedOrigins[0],
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Credentials': 'true',
  };

  // Handle preflight requests
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers,
      body: '',
    };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }
  
  // Validate CSRF token for POST requests
  if (event.httpMethod === 'POST') {
    const csrfResult = csrfMiddleware(event);
    if (!csrfResult.isValid) {
      console.warn('CSRF validation failed:', csrfResult.error);
      return {
        statusCode: 403,
        headers,
        body: JSON.stringify({ error: 'CSRF validation failed' }),
      };
    }
  }

  try {
    const { fileData, fileName, fileType, bucketName, userId, eventId } = JSON.parse(event.body);

    // Input validation
    if (!fileData || !fileName || !fileType || !bucketName) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'Missing required file data' }),
      };
    }

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
    if (!allowedTypes.includes(fileType)) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'Invalid file type' }),
      };
    }

    // Validate file size (max 10MB)
    const fileSizeInBytes = Math.ceil((fileData.length * 3) / 4);
    const maxSizeInBytes = 10 * 1024 * 1024; // 10MB

    if (fileSizeInBytes > maxSizeInBytes) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'File size too large (max 10MB)' }),
      };
    }

    // Validate base64 format
    if (!fileData.match(/^[A-Za-z0-9+/]*={0,2}$/)) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'Invalid file format' }),
      };
    }

    // Initialize Supabase client
    const supabaseUrl = process.env.VITE_SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    
    if (!supabaseUrl || !supabaseServiceKey) {
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({ error: 'Server configuration error' }),
      };
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Enhanced content moderation and security checks
    const securityResult = await performEnhancedSecurityChecks(fileData, fileType, fileName);
    
    if (!securityResult.isContentSafe) {
      console.warn(`File security check failed: ${securityResult.reason}`);
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ 
          error: 'Content security check failed',
          details: securityResult.reason
        }),
      };
    }

    // Generate secure filename
    const timestamp = new Date().getTime();
    const fileExtension = fileName.split('.').pop() || 'jpg';
    const secureFileName = `${userId || 'anonymous'}/${eventId || 'general'}/${timestamp}_${Math.random().toString(36).substring(2)}.${fileExtension}`;

    // Convert base64 to buffer
    const fileBuffer = Buffer.from(fileData, 'base64');

    // Upload to Supabase storage
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from(bucketName)
      .upload(secureFileName, fileBuffer, {
        contentType: fileType,
        cacheControl: '3600',
        upsert: false
      });

    if (uploadError) {
      console.error('Upload error:', uploadError);
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({ error: 'Failed to upload file' }),
      };
    }

    // Get public URL
    const { data: urlData } = supabase.storage
      .from(bucketName)
      .getPublicUrl(secureFileName);

    // Log upload for security monitoring
    await logFileUpload({
      fileName: secureFileName,
      originalName: fileName,
      fileType,
      fileSize: fileSizeInBytes,
      bucketName,
      userId,
      eventId,
      uploadTime: new Date().toISOString()
    });

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        success: true,
        fileUrl: urlData.publicUrl,
        fileName: secureFileName,
        fileSize: fileSizeInBytes
      }),
    };

  } catch (error) {
    console.error('Secure file upload error:', error);
    
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: 'Failed to process file upload',
        details: error.message,
      }),
    };
  }
};

// Enhanced security checks for file uploads
async function performEnhancedSecurityChecks(fileData, fileType, fileName) {
  try {
    const result = {
      isContentSafe: true,
      reason: ''
    };

    // 1. Validate file type matches content
    const fileSignatureValid = await validateFileSignature(fileData, fileType);
    if (!fileSignatureValid.isValid) {
      result.isContentSafe = false;
      result.reason = `File signature doesn't match declared type: ${fileSignatureValid.detectedType || 'unknown'}`;
      return result;
    }

    // 2. Check for malicious content patterns
    const maliciousPatterns = [
      /script/i,
      /javascript/i,
      /data:text\/html/i,
      /<iframe/i,
      /<svg/i,
      /onload=/i,
      /onerror=/i,
      /<%.*?%>/i, // Server-side code injection
      /<\?php/i,  // PHP code
      /eval\(/i,  // JavaScript eval
    ];

    // Only check text patterns in image headers, not full binary content
    // This avoids false positives from binary data that happens to match text patterns
    const headerBytes = fileData.substring(0, 2000); // Check only first 2000 chars of base64
    const headerString = Buffer.from(headerBytes, 'base64').toString('utf8', 0, 500);
    
    for (const pattern of maliciousPatterns) {
      if (pattern.test(headerString)) {
        result.isContentSafe = false;
        result.reason = `Suspicious pattern detected: ${pattern.source}`;
        return result;
      }
    }

    // 3. Check file extension against allowed types
    const fileExtension = fileName.split('.').pop()?.toLowerCase() || '';
    const allowedExtensions = ['jpg', 'jpeg', 'png', 'webp'];
    
    if (!allowedExtensions.includes(fileExtension)) {
      result.isContentSafe = false;
      result.reason = `File extension not allowed: ${fileExtension}`;
      return result;
    }

    // 4. Check for suspicious file names
    const suspiciousFileNamePatterns = [
      /\.(php|exe|sh|bat|cmd|vbs|js)$/i,
      /\.(php|phtml|php3|php4|php5|phar|phps)\.jpg/i, // Double extension
      /^\./, // Hidden files
      /[<>:"/\\|?*]/ // Invalid characters
    ];

    for (const pattern of suspiciousFileNamePatterns) {
      if (pattern.test(fileName)) {
        result.isContentSafe = false;
        result.reason = `Suspicious filename pattern: ${fileName}`;
        return result;
      }
    }

    // 5. Validate image dimensions (prevent decompression bombs)
    // This would require actual image processing which is beyond the scope
    // of this serverless function, but would be important in production

    return result;
  } catch (error) {
    console.error('Security check error:', error);
    return { 
      isContentSafe: false, 
      reason: 'Security check failed' 
    }; // Fail safe - reject if checks fail
  }
}

// Validate file signature against declared MIME type
async function validateFileSignature(fileData, declaredType) {
  try {
    // Convert base64 to buffer to check file signature
    const buffer = Buffer.from(fileData, 'base64');
    
    // File signatures (magic numbers) for common image types
    const signatures = {
      'image/jpeg': [[0xFF, 0xD8, 0xFF]],
      'image/png': [[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]],
      'image/webp': [[0x52, 0x49, 0x46, 0x46, null, null, null, null, 0x57, 0x45, 0x42, 0x50]]
    };

    // Check if declared type has known signatures
    if (!signatures[declaredType]) {
      return { isValid: false, detectedType: 'unknown' };
    }

    // Check file against signatures for the declared type
    const typeSignatures = signatures[declaredType];
    let isValidSignature = false;

    for (const signature of typeSignatures) {
      if (signature.length > buffer.length) continue;
      
      let matches = true;
      for (let i = 0; i < signature.length; i++) {
        // Skip null bytes (wildcards)
        if (signature[i] === null) continue;
        
        if (buffer[i] !== signature[i]) {
          matches = false;
          break;
        }
      }
      
      if (matches) {
        isValidSignature = true;
        break;
      }
    }

    if (!isValidSignature) {
      // Try to detect actual file type
      let detectedType = 'unknown';
      
      outer: for (const [type, typeSignatures] of Object.entries(signatures)) {
        for (const signature of typeSignatures) {
          if (signature.length > buffer.length) continue;
          
          let matches = true;
          for (let i = 0; i < signature.length; i++) {
            if (signature[i] === null) continue;
            if (buffer[i] !== signature[i]) {
              matches = false;
              break;
            }
          }
          
          if (matches) {
            detectedType = type;
            break outer;
          }
        }
      }
      
      return { isValid: false, detectedType };
    }

    return { isValid: true, detectedType: declaredType };
  } catch (error) {
    console.error('File signature validation error:', error);
    return { isValid: false, detectedType: 'error' };
  }
}

// Log file upload for security monitoring
async function logFileUpload(uploadData) {
  try {
    // In production, you would log to:
    // - Security monitoring service
    // - Audit log database
    // - SIEM system
    
    console.log('File upload logged:', {
      timestamp: new Date().toISOString(),
      ...uploadData
    });
  } catch (error) {
    console.error('Failed to log file upload:', error);
  }
}
