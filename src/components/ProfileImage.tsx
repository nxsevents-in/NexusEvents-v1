import React from 'react';
import { getStoragePublicUrl } from '@/utils/supabaseUrl';
import { getProfileBackgroundColor, getProfileDisplayImage, getProfileImageClasses, hasValidAvatar } from '@/utils/profileUtils';

interface ProfileImageProps {
  avatarUrl?: string | null;
  fullName?: string | null;
  email?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl';
  className?: string;
  showBorder?: boolean;
  borderColor?: string;
}

const sizeClasses = {
  sm: 'w-6 h-6',
  md: 'w-8 h-8',
  lg: 'w-10 h-10',
  xl: 'w-12 h-12',
  '2xl': 'w-16 h-16',
  '3xl': 'w-20 h-20',
  '4xl': 'w-24 h-24',
  '5xl': 'w-32 h-32'
};

const containerSizeClasses = {
  sm: 'w-[78%] h-[78%]',
  md: 'w-4/5 h-4/5',
  lg: 'w-4/5 h-4/5',
  xl: 'w-4/5 h-4/5',
  '2xl': 'w-4/5 h-4/5',
  '3xl': 'w-4/5 h-4/5',
  '4xl': 'w-4/5 h-4/5',
  '5xl': 'w-4/5 h-4/5'
};

const imageSizeClasses = {
  sm: 'w-1/2 h-1/2',
  md: 'w-1/2 h-1/2',
  lg: 'w-1/2 h-1/2',
  xl: 'w-1/2 h-1/2',
  '2xl': 'w-1/2 h-1/2',
  '3xl': 'w-1/2 h-1/2',
  '4xl': 'w-1/2 h-1/2',
  '5xl': 'w-1/2 h-1/2'
};

export const ProfileImage: React.FC<ProfileImageProps> = ({
  avatarUrl,
  fullName,
  email,
  size = 'md',
  className = '',
  showBorder = false,
  borderColor = 'border-gray-200 dark:border-gray-700'
}) => {
  const identifier = fullName || email || '';
  const backgroundColors = getProfileBackgroundColor(identifier);
  
  const handleImageError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    console.error('Profile image failed to load:', avatarUrl);
    e.currentTarget.style.display = 'none';
    e.currentTarget.nextElementSibling?.classList.remove('hidden');
  };

  if (hasValidAvatar(avatarUrl)) {
    const src = avatarUrl.startsWith('http')
      ? avatarUrl
      : getStoragePublicUrl('profile-image', avatarUrl);

    return (
      <img
        src={src}
        alt={fullName || 'Profile'}
        className={`${sizeClasses[size]} rounded-full object-cover flex-shrink-0 ${showBorder ? borderColor : ''} ${className}`}
        onError={handleImageError}
        draggable={false}
      />
    );
  }

  return (
    <div 
      className={`
        ${sizeClasses[size]} 
        rounded-full 
        flex 
        items-center 
        justify-center 
        flex-shrink-0 
        ${backgroundColors.light} 
        ${backgroundColors.dark}
        ${showBorder ? borderColor : ''} 
        ${className}
      `}
    >
      <div className={`${containerSizeClasses[size]} rounded-full flex items-center justify-center overflow-hidden bg-white dark:bg-gray-800 shadow-sm`}>
        <img 
          src={getProfileDisplayImage()} 
          alt="Profile" 
          className={`${imageSizeClasses[size]} object-contain dark:invert`}
          draggable={false}
        />
      </div>
    </div>
  );
};
