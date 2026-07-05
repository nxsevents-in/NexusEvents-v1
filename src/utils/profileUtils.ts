// Utility functions for profile-related features
import { supabase } from "@/integrations/supabase/client";

// Pastel color palette for profile backgrounds
const pastelColors = [
  'bg-pink-200',      // Light pink
  'bg-blue-200',      // Light blue
  'bg-green-200',     // Light green
  'bg-yellow-200',    // Light yellow
  'bg-purple-200',    // Light purple
  'bg-indigo-200',    // Light indigo
  'bg-red-200',       // Light red
  'bg-orange-200',    // Light orange
  'bg-teal-200',      // Light teal
  'bg-cyan-200',      // Light cyan
  'bg-lime-200',      // Light lime
  'bg-emerald-200',   // Light emerald
  'bg-rose-200',      // Light rose
  'bg-violet-200',    // Light violet
  'bg-fuchsia-200',   // Light fuchsia
  'bg-sky-200',       // Light sky
  'bg-amber-200',     // Light amber
  'bg-stone-200',     // Light stone
  'bg-slate-200',     // Light slate
  'bg-gray-200',      // Light gray
];

// Dark mode variants
const pastelColorsDark = [
  'bg-pink-300',      // Darker pink
  'bg-blue-300',      // Darker blue
  'bg-green-300',     // Darker green
  'bg-yellow-300',    // Darker yellow
  'bg-purple-300',    // Darker purple
  'bg-indigo-300',    // Darker indigo
  'bg-red-300',       // Darker red
  'bg-orange-300',    // Darker orange
  'bg-teal-300',      // Darker teal
  'bg-cyan-300',      // Darker cyan
  'bg-lime-300',      // Darker lime
  'bg-emerald-300',   // Darker emerald
  'bg-rose-300',      // Darker rose
  'bg-violet-300',    // Darker violet
  'bg-fuchsia-300',   // Darker fuchsia
  'bg-sky-300',       // Darker sky
  'bg-amber-300',     // Darker amber
  'bg-stone-300',     // Darker stone
  'bg-slate-300',     // Darker slate
  'bg-gray-300',      // Darker gray
];

/**
 * Generate a consistent pastel background color based on user ID or name
 * @param identifier - User ID, email, or name to generate color from
 * @returns Object with light and dark mode color classes
 */
export const getProfileBackgroundColor = (identifier: string): { light: string; dark: string } => {
  try {
    if (!identifier) {
      // Default colors if no identifier provided
      return {
        light: 'bg-gray-200',
        dark: 'bg-gray-300'
      };
    }

    // Create a simple hash from the identifier
    let hash = 0;
    for (let i = 0; i < identifier.length; i++) {
      const char = identifier.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }

    // Use absolute value and modulo to get index
    const index = Math.abs(hash) % pastelColors.length;

    return {
      light: pastelColors[index] || 'bg-gray-200',
      dark: pastelColorsDark[index] || 'bg-gray-300'
    };
  } catch (error) {
    console.error('Error generating profile background color:', error);
    return {
      light: 'bg-gray-200',
      dark: 'bg-gray-300'
    };
  }
};

/**
 * Get stored profile color from database or generate and store one
 * @param userId - User ID to get color for
 * @returns Promise with color class
 */
export const getStoredProfileColor = async (userId: string): Promise<string> => {
  try {
    // For now, just generate a color based on the user ID
    // This can be enhanced later when the database schema is updated
    const backgroundColors = getProfileBackgroundColor(userId);
    return backgroundColors.light;
  } catch (error) {
    console.error('Error getting stored profile color:', error);
    return 'bg-gray-200';
  }
};

/**
 * Get the profile display image path
 * @returns The profile image path
 */
export const getProfileDisplayImage = (): string => {
  return '/assets/images/placeholders/profile.png';
};

/**
 * Get the profile image styling classes
 * @returns Object with image styling classes
 */
export const getProfileImageClasses = (): { container: string; image: string } => {
  return {
    container: 'w-4/5 h-4/5 rounded-full flex items-center justify-center overflow-hidden bg-white dark:bg-gray-800 shadow-sm',
    image: 'w-1/2 h-1/2 object-contain dark:invert'
  };
};

/**
 * Check if a profile has a valid avatar URL
 * @param avatarUrl - The avatar URL to check
 * @returns Boolean indicating if the avatar URL is valid
 */
export const hasValidAvatar = (avatarUrl?: string | null): boolean => {
  return !!(avatarUrl && avatarUrl.trim() !== '');
};

// Explicitly export all color classes to ensure Tailwind includes them
export const allProfileColors = [
  ...pastelColors,
  ...pastelColorsDark,
  'bg-gray-200',
  'bg-gray-300'
];

// Keep the old function for backward compatibility (but it's deprecated)
export const getProfileDisplayText = (): string => {
  return '-_-';
};
