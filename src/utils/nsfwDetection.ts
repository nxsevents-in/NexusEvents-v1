/**
 * NSFW Detection - OpenAI Moderation API via Netlify function
 */
import { fetchWithCSRF } from './csrfProtection';

export const NSFW_CATEGORIES = {
  Porn: 0.6,
  Sexy: 0.7,
  Hentai: 0.6,
  Drawing: 0.7,
  Neutral: 0.5,
};

const getFunctionUrl = () =>
  import.meta.env.DEV
    ? 'http://localhost:8888/.netlify/functions/nsfw-check'
    : '/.netlify/functions/nsfw-check';

// Allow turning the client-side NSFW scan off — mainly for local `bun run dev`
// where the Netlify function (:8888) isn't running, so the scan would otherwise
// fail every image upload. Disabled by default in dev; always on in production.
// Override with VITE_DISABLE_NSFW_SCAN: set 'false' to force it on in dev, or
// 'true' to also turn it off in a production build.
const NSFW_SCAN_DISABLED =
  import.meta.env.VITE_DISABLE_NSFW_SCAN === 'true' ||
  (import.meta.env.DEV && import.meta.env.VITE_DISABLE_NSFW_SCAN !== 'false');

const NSFW_PASS = {
  isNSFW: false,
  confidence: 0,
  category: 'Skipped',
  details: { porn: 0, sexy: 0, hentai: 0, drawing: 0, neutral: 0 },
};

const resizeForCheck = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Failed to get canvas context'));
        return;
      }
      const maxSize = 512;
      let { width, height } = img;
      if (width > maxSize || height > maxSize) {
        const ratio = Math.min(maxSize / width, maxSize / height);
        width = Math.floor(width * ratio);
        height = Math.floor(height * ratio);
      }
      canvas.width = width;
      canvas.height = height;
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Failed to resize image'));
            return;
          }
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        },
        file.type || 'image/jpeg',
        0.9
      );
    };
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = URL.createObjectURL(file);
  });
};

export const isImageNSFW = async (
  file: File
): Promise<{
  isNSFW: boolean;
  confidence: number;
  category: string;
  details: { porn: number; sexy: number; hentai: number; drawing: number; neutral: number };
}> => {
  if (NSFW_SCAN_DISABLED) {
    return NSFW_PASS;
  }
  try {
    const imageBase64 = await resizeForCheck(file);
    const res = await fetchWithCSRF(getFunctionUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64 }),
    });
    const data = await res.json();
    return {
      isNSFW: data.isNSFW ?? false,
      confidence: data.confidence ?? 0,
      category: data.category ?? 'Unknown',
      details: data.details ?? { porn: 0, sexy: 0, hentai: 0, drawing: 0, neutral: 0 },
    };
  } catch (error) {
    console.error('NSFW detection failed:', error);
    throw new Error('Image security scan failed or service is unavailable. Please try again in a few moments.');
  }
};

export const validateImageForUpload = async (
  file: File
): Promise<{
  isValid: boolean;
  error?: string;
  nsfwResult?: {
    isNSFW: boolean;
    confidence: number;
    category: string;
    details: Record<string, number>;
  };
}> => {
  if (!file.type.startsWith('image/')) {
    return { isValid: false, error: 'File must be an image' };
  }
  if (file.size > 50 * 1024 * 1024) {
    return { isValid: false, error: 'Image size must be less than 50MB' };
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (img.width < 100 || img.height < 100) {
        resolve({ isValid: false, error: 'Image must be at least 100x100 pixels' });
        return;
      }
      if (img.width > 8000 || img.height > 8000) {
        resolve({ isValid: false, error: 'Image dimensions must be less than 8000x8000 pixels' });
        return;
      }
      isImageNSFW(file)
        .then((nsfwResult) => {
          if (nsfwResult.isNSFW) {
            resolve({
              isValid: false,
              error: 'Image contains inappropriate content',
              nsfwResult,
            });
          } else {
            resolve({ isValid: true, nsfwResult });
          }
        })
        .catch((error) => {
          console.error('NSFW detection failed:', error);
          resolve({
            isValid: false,
            error: error instanceof Error ? error.message : 'Image security scan failed. Please ensure you are connected to the network and try again.',
          });
        });
    };
    img.onerror = () => resolve({ isValid: false, error: 'Invalid image file' });
    img.src = URL.createObjectURL(file);
  });
};

export const optimizeImageForUpload = async (
  file: File,
  maxSizeMB: number = 10
): Promise<File> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Failed to get canvas context'));
        return;
      }
      if (file.size / 1024 / 1024 <= maxSizeMB) {
        resolve(file);
        return;
      }
      let targetWidth = img.width;
      let targetHeight = img.height;
      const maxDimension = 4000;
      if (img.width > maxDimension || img.height > maxDimension) {
        const ratio = Math.min(maxDimension / img.width, maxDimension / img.height);
        targetWidth = Math.floor(img.width * ratio);
        targetHeight = Math.floor(img.height * ratio);
      }
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Failed to optimize image'));
            return;
          }
          resolve(
            new File([blob], file.name, {
              type: file.type,
              lastModified: file.lastModified,
            })
          );
        },
        file.type,
        0.9
      );
    };
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = URL.createObjectURL(file);
  });
};
