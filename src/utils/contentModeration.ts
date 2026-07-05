/**
 * Content Moderation Utilities
 * Handles content moderation for text, images, and URLs
 */

export interface ModerationResult {
  isAppropriate: boolean;
  confidence: number;
  categories: string[];
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  reason: string;
  recommendations: string[];
}

export interface ContentModerationOptions {
  strict?: boolean;
  categories?: string[];
  threshold?: number;
}

/**
 * Moderate text content
 */
export const moderateText = async (
  content: string,
  options?: ContentModerationOptions
): Promise<ModerationResult> => {
  try {
    const functionUrl = import.meta.env.DEV 
      ? 'http://localhost:8888/.netlify/functions/content-moderation'
      : '/.netlify/functions/content-moderation';

    const response = await fetch(functionUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'text',
        content,
        options
      })
    });

    if (!response.ok) {
      return {
        isAppropriate: true, // Fail safe
        confidence: 50,
        categories: [],
        riskLevel: 'LOW',
        reason: 'Content moderation service temporarily unavailable',
        recommendations: []
      };
    }

    const result = await response.json();
    return result;

  } catch (error) {
    console.error('Text moderation error:', error);
    return {
      isAppropriate: true, // Fail safe
      confidence: 50,
      categories: [],
      riskLevel: 'LOW',
      reason: 'Content moderation service temporarily unavailable',
      recommendations: []
    };
  }
};

/**
 * Moderate image content
 */
export const moderateImage = async (
  imageBase64: string,
  options?: ContentModerationOptions
): Promise<ModerationResult> => {
  try {
    const functionUrl = import.meta.env.DEV 
      ? 'http://localhost:8888/.netlify/functions/content-moderation'
      : '/.netlify/functions/content-moderation';

    const response = await fetch(functionUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'image',
        content: imageBase64,
        options
      })
    });

    if (!response.ok) {
      return {
        isAppropriate: true, // Fail safe
        confidence: 50,
        categories: [],
        riskLevel: 'LOW',
        reason: 'Image moderation service temporarily unavailable',
        recommendations: []
      };
    }

    const result = await response.json();
    return result;

  } catch (error) {
    console.error('Image moderation error:', error);
    return {
      isAppropriate: true, // Fail safe
      confidence: 50,
      categories: [],
      riskLevel: 'LOW',
      reason: 'Image moderation service temporarily unavailable',
      recommendations: []
    };
  }
};

/**
 * Moderate URL content
 */
export const moderateURL = async (
  url: string,
  options?: ContentModerationOptions
): Promise<ModerationResult> => {
  try {
    const functionUrl = import.meta.env.DEV 
      ? 'http://localhost:8888/.netlify/functions/content-moderation'
      : '/.netlify/functions/content-moderation';

    const response = await fetch(functionUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'url',
        content: url,
        options
      })
    });

    if (!response.ok) {
      return {
        isAppropriate: true, // Fail safe
        confidence: 50,
        categories: [],
        riskLevel: 'LOW',
        reason: 'URL moderation service temporarily unavailable',
        recommendations: []
      };
    }

    const result = await response.json();
    return result;

  } catch (error) {
    console.error('URL moderation error:', error);
    return {
      isAppropriate: true, // Fail safe
      confidence: 50,
      categories: [],
      riskLevel: 'LOW',
      reason: 'URL moderation service temporarily unavailable',
      recommendations: []
    };
  }
};

/**
 * Moderate event description
 */
export const moderateEventDescription = async (
  description: string
): Promise<ModerationResult> => {
  return moderateText(description, {
    strict: true,
    categories: ['hate_speech', 'violence', 'sexual_content', 'harassment', 'illegal']
  });
};

/**
 * Moderate user profile content
 */
export const moderateProfileContent = async (
  content: string
): Promise<ModerationResult> => {
  return moderateText(content, {
    strict: true,
    categories: ['hate_speech', 'violence', 'sexual_content', 'harassment', 'personal_info']
  });
};

/**
 * Check if content should be blocked
 */
export const shouldBlockContent = (result: ModerationResult): boolean => {
  return !result.isAppropriate || result.riskLevel === 'CRITICAL' || result.riskLevel === 'HIGH';
};

/**
 * Get moderation summary
 */
export const getModerationSummary = (result: ModerationResult): string => {
  if (result.isAppropriate) {
    return 'Content is appropriate';
  }

  const riskLevel = result.riskLevel.toLowerCase();
  const categories = result.categories.join(', ');
  
  return `Content flagged as ${riskLevel} risk: ${categories}`;
};
