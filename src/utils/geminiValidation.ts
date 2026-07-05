interface GeminiValidationResult {
  isValid: boolean;
  confidence: number;
  reason: string;
  detectedAmount?: string;
  detectedUPI?: string;
  detectedTransactionId?: string | null;
}

// Helper function to check if UPI IDs match, accounting for masking
const checkUPIMatch = (expectedUPI: string, detectedUPI: string): boolean => {
  const expected = expectedUPI.toLowerCase().trim();
  const detected = detectedUPI.toLowerCase().trim();
  
  // If no masking detected, do simple includes check
  if (!detected.includes('***') && !detected.includes('*')) {
    return detected.includes(expected) || expected.includes(detected);
  }
  
  // Handle masked UPI IDs
  // Split by @ to separate username and domain
  const expectedParts = expected.split('@');
  const detectedParts = detected.split('@');
  
  if (expectedParts.length !== 2 || detectedParts.length !== 2) {
    return false;
  }
  
  const [expectedUser, expectedDomain] = expectedParts;
  const [detectedUser, detectedDomain] = detectedParts;
  
  // Check domain match
  if (expectedDomain !== detectedDomain) {
    return false;
  }
  
  // Check username match with masking - handle any number of asterisks
  if (detectedUser.includes('*')) {
    // Handle different masking patterns with flexible asterisk matching
    // 1. "user***@upi" - visible part before asterisks
    // 2. "*******5670@upi" - visible part after asterisks
    // 3. "user***5670@upi" - visible parts before and after asterisks
    
    // First, try to extract any visible characters (letters, digits, or mixed) from the masked UPI
    const detectedVisibleParts = detectedUser.match(/[a-zA-Z0-9]+/g);
    
    if (detectedVisibleParts && detectedVisibleParts.length > 0) {
      // Check if any of the detected visible parts appear at the end of the expected UPI
      for (const visiblePart of detectedVisibleParts) {
        if (expectedUser.endsWith(visiblePart)) {
          return true;
        }
      }
      
      // Also check if any of the detected visible parts appear at the start of the expected UPI
      for (const visiblePart of detectedVisibleParts) {
        if (expectedUser.startsWith(visiblePart)) {
          return true;
        }
      }
    }
    
    // Fallback: try splitting by asterisks and check the last non-empty part
    const asteriskParts = detectedUser.split(/\*+/);
    
    // Filter out empty parts and get the last non-empty part
    const nonEmptyParts = asteriskParts.filter(part => part.length > 0);
    
    if (nonEmptyParts.length > 0) {
      const lastVisiblePart = nonEmptyParts[nonEmptyParts.length - 1];
      
      // Check if expected UPI ends with this visible part
      if (expectedUser.endsWith(lastVisiblePart)) {
        return true;
      }
      
      // Also check if expected UPI starts with this visible part (for cases like "user***")
      if (expectedUser.startsWith(lastVisiblePart)) {
        return true;
      }
    }
  }
  
  // If no *** pattern, check if it's a partial match
  return expectedUser.includes(detectedUser) || detectedUser.includes(expectedUser);
};

export const validatePaymentScreenshot = async (
  imageBase64: string,
  expectedAmount: number,
  expectedUPI?: string
): Promise<GeminiValidationResult> => {
  try {
    // Input validation and sanitization
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      throw new Error('Invalid image data provided');
    }

    if (!expectedAmount || expectedAmount <= 0 || !Number.isFinite(expectedAmount)) {
      throw new Error('Invalid amount provided');
    }

    // Validate base64 format
    if (!imageBase64.startsWith('data:image/')) {
      throw new Error('Invalid image format');
    }

    // Check image size (max 10MB for API)
    const base64Data = imageBase64.replace(/^data:image\/[a-z]+;base64,/, '');
    const imageSizeInBytes = Math.ceil((base64Data.length * 3) / 4);
    const maxSizeInBytes = 10 * 1024 * 1024; // 10MB

    if (imageSizeInBytes > maxSizeInBytes) {
      throw new Error('Image size too large (max 10MB)');
    }

    // Use server-side validation via Netlify function
    const functionUrl = import.meta.env.DEV 
      ? 'http://localhost:8888/.netlify/functions/validate-payment-screenshot'
      : '/.netlify/functions/validate-payment-screenshot';
      
    const response = await fetch(functionUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        image: base64Data,
        expectedAmount,
        expectedUPI
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Validation API Error:', response.status, errorText);
      // Return low confidence when API fails
      return {
        isValid: false,
        confidence: 0,
        reason: 'Validation service temporarily unavailable',
      };
    }

    const validationResult = await response.json();
    
    // Additional frontend validation to ensure strict matching
    if (validationResult.isValid) {
      // Double-check that detected values match expected values
      const detectedAmount = validationResult.detectedAmount;
      const detectedUPI = validationResult.detectedUPI;
      
      // Check amount match
      if (detectedAmount && !detectedAmount.includes(`₹${expectedAmount}`) && !detectedAmount.includes(`${expectedAmount}`)) {
        validationResult.isValid = false;
        validationResult.confidence = 0;
        validationResult.reason = `Amount mismatch: Expected ₹${expectedAmount}, but found ${detectedAmount}`;
      }
      
      // Check UPI ID match if expected UPI is provided
      if (expectedUPI && detectedUPI) {
        const isUPIMatch = checkUPIMatch(expectedUPI, detectedUPI);
        if (!isUPIMatch) {
          validationResult.isValid = false;
          validationResult.confidence = 0;
          validationResult.reason = `UPI ID mismatch: Expected ${expectedUPI}, but found ${detectedUPI}`;
        }
      }
    }
    
    // Ensure consistency: if isValid is false, confidence should be low
    if (!validationResult.isValid && validationResult.confidence > 30) {
      validationResult.confidence = 0;
    }
    
    // Final validation result processed
    return validationResult;
  } catch (error) {
    // Return low confidence when any error occurs
    return {
      isValid: false,
      confidence: 0,
      reason: 'Validation service temporarily unavailable',
    };
  }
};

export const isPaymentScreenshotValid = (result: GeminiValidationResult): boolean => {
  return result.isValid && result.confidence >= 70;
};
