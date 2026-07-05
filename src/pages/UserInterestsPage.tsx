import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import UserInterests from '@/components/UserInterests';

const UserInterestsPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const handleComplete = () => {
    // Check if user came from settings page
    const fromSettings = location.state?.fromSettings || 
                        document.referrer.includes('/settings') ||
                        location.search.includes('from=settings');
    
    if (fromSettings) {
      navigate('/settings');
    } else {
      navigate('/explore');
    }
  };

  return <UserInterests onComplete={handleComplete} />;
};

export default UserInterestsPage; 