/**
 * Secure File Upload Utilities
 * Handles file uploads with server-side validation and content moderation
 */
import { setupCSRFProtection, addCSRFTokenToHeaders } from './csrfProtection';

export interface SecureUploadResult {
  success: boolean;
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  error?: string;
}

export interface FileUploadData {
  fileData: string; // base64
  fileName: string;
  fileType: string;
  bucketName: string;
  userId?: string;
  eventId?: string;
}

/**
 * Upload file securely using server-side validation
 */
export const uploadFileSecurely = async (
  file: File,
  bucketName: string,
  userId?: string,
  eventId?: string
): Promise<SecureUploadResult> => {
  try {
    // Validate file before upload
    const validation = await validateFileForUpload(file);
    if (!validation.isValid) {
      return {
        success: false,
        error: validation.error || 'Invalid file'
      };
    }
    
    // Convert file to base64
    const base64Data = await fileToBase64(file);
    
    const uploadData: FileUploadData = {
      fileData: base64Data,
      fileName: file.name,
      fileType: file.type,
      bucketName,
      userId,
      eventId
    };

    // Use server-side upload function
    const functionUrl = import.meta.env.DEV 
      ? 'http://localhost:8888/.netlify/functions/secure-file-upload'
      : '/.netlify/functions/secure-file-upload';

    // Set up CSRF protection
    const csrfToken = setupCSRFProtection();
    
    const response = await fetch(functionUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken
      },
      body: JSON.stringify(uploadData),
      credentials: 'include' // Include cookies for CSRF validation
    });

    if (!response.ok) {
      const errorData = await response.json();
      return {
        success: false,
        error: errorData.error || 'Upload failed'
      };
    }

    const result = await response.json();
    return {
      success: true,
      fileUrl: result.fileUrl,
      fileName: result.fileName,
      fileSize: result.fileSize
    };

  } catch (error) {
    console.error('Secure file upload error:', error);
    
    // Provide more detailed error information
    let errorMessage = 'Failed to upload file securely';
    
    if (error instanceof Error) {
      if (error.message.includes('network') || error.message.includes('fetch')) {
        errorMessage = 'Network error: Please check your internet connection';
      } else if (error.message.includes('timeout')) {
        errorMessage = 'Upload timed out: Please try again with a smaller file';
      } else if (error.message.includes('permission') || error.message.includes('access')) {
        errorMessage = 'Permission denied: You may not have access to upload this file';
      } else {
        errorMessage = `Upload error: ${error.message}`;
      }
    }
    
    return {
      success: false,
      error: errorMessage
    };
  }
};

/**
 * Convert file to base64
 */
const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      // Remove data URL prefix to get just the base64 data
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = error => reject(error);
  });
};

/**
 * Enhanced file validation before upload
 */
export const validateFileForUpload = async (file: File): Promise<{ isValid: boolean; error?: string }> => {
  // Check file size (max 5MB - reduced from 10MB for security)
  const maxSize = 5 * 1024 * 1024; // 5MB
  if (file.size > maxSize) {
    return {
      isValid: false,
      error: 'File size must be less than 5MB'
    };
  }

  // Check file type
  const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    return {
      isValid: false,
      error: 'Only JPEG, PNG, and WebP images are allowed'
    };
  }

  // Check filename for suspicious patterns (expanded list)
  const suspiciousPatterns = [
    /\.(exe|bat|cmd|scr|pif|com|sh|bash|php|pl|py|rb|js)$/i,
    /\.(php|phtml|php3|php4|php5|phar|phps)\.jpg/i, // Double extension
    /script/i,
    /javascript/i,
    /vbscript/i,
    /<.*>/i, // HTML tags
    /^\./, // Hidden files
    /[<>:"/\\|?*]/ // Invalid characters
  ];

  for (const pattern of suspiciousPatterns) {
    if (pattern.test(file.name)) {
      return {
        isValid: false,
        error: 'Invalid filename'
      };
    }
  }

  // Check file content using FileReader
  try {
    // Check file signature (magic numbers)
    const fileSignature = await readFileSignature(file);
    const isValidSignature = validateFileSignature(fileSignature, file.type);
    
    if (!isValidSignature) {
      return {
        isValid: false,
        error: 'File content does not match its extension'
      };
    }
    
    return { isValid: true };
  } catch (error) {
    console.error('Error validating file content:', error);
    return {
      isValid: false,
      error: 'Error validating file content'
    };
  }
};

/**
 * Read file signature (first few bytes)
 */
const readFileSignature = (file: File): Promise<Uint8Array> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const arr = new Uint8Array(reader.result as ArrayBuffer);
        resolve(arr.slice(0, 12)); // First 12 bytes should be enough for most file signatures
      } catch (e) {
        reject(e);
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsArrayBuffer(file.slice(0, 12));
  });
};

/**
 * Validate file signature against declared MIME type
 */
const validateFileSignature = (signature: Uint8Array, declaredType: string): boolean => {
  // File signatures (magic numbers) for common image types
  const signatures: Record<string, number[][]> = {
    'image/jpeg': [[0xFF, 0xD8, 0xFF]],
    'image/png': [[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]],
    'image/webp': [[0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]] // RIFF....WEBP
  };

  // Check if declared type has known signatures
  const typeSignatures = signatures[declaredType];
  if (!typeSignatures) return false;

  // Check file against signatures for the declared type
  for (const expectedSignature of typeSignatures) {
    let matches = true;
    
    for (let i = 0; i < expectedSignature.length; i++) {
      // Skip bytes marked as 0 (wildcard)
      if (expectedSignature[i] === 0) continue;
      
      if (i >= signature.length || signature[i] !== expectedSignature[i]) {
        matches = false;
        break;
      }
    }
    
    if (matches) return true;
  }

  return false;
};

/**
 * Upload profile picture securely
 */
export const uploadProfilePicture = async (
  file: File,
  userId: string
): Promise<SecureUploadResult> => {
  return uploadFileSecurely(file, 'profile-image', userId);
};

/**
 * Upload event image securely
 */
export const uploadEventImage = async (
  file: File,
  userId: string,
  eventId?: string
): Promise<SecureUploadResult> => {
  return uploadFileSecurely(file, 'event-images', userId, eventId);
};

/**
 * Upload payment screenshot securely
 */
export const uploadPaymentScreenshot = async (
  file: File,
  userId: string,
  eventId: string
): Promise<SecureUploadResult> => {
  return uploadFileSecurely(file, 'payments', userId, eventId);
};
