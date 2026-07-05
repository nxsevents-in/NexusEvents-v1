import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/components/ui/use-toast';
import { saveUserInterests } from '@/utils/userInterests';
import { 
  User, Mail, Globe, Heart, ArrowRight, Plus, X, Check, 
  Palette, Briefcase, GraduationCap, Music, Baby, Utensils, 
  Gamepad2, Sparkles, Users, Trophy, Cpu, Plane
} from 'lucide-react';
import { useHaptics } from '@/hooks/useHaptics';
import { Loader } from '@/components/ui/loader';

interface UserInterestsProps {
  onComplete: () => void;
}

const UserInterests: React.FC<UserInterestsProps> = ({ onComplete }) => {
  // Event categories with their specific icons
  const categories = [
    { name: "Arts and Culture", icon: Palette },
    { name: "Business", icon: Briefcase },
    { name: "Education", icon: GraduationCap },
    { name: "Entertainment", icon: Music },
    { name: "Family and Kids", icon: Baby },
    { name: "Food and Drink", icon: Utensils },
    { name: "Hobbies and Interest", icon: Gamepad2 },
    { name: "Lifestyle and Fashion", icon: Sparkles },
    { name: "Social Gatherings", icon: Users },
    { name: "Sports and Recreation", icon: Trophy },
    { name: "Technology", icon: Cpu },
    { name: "Travel", icon: Plane }
  ];

  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingInterests, setIsLoadingInterests] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  const haptics = useHaptics();
  const triggerHapticFeedback = haptics.tap;
  const triggerHapticConfirm = haptics.success;
  const triggerHapticError = haptics.error;

  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUser(user);
      
      // Load existing interests if user exists
      if (user) {
        loadExistingInterests(user.id);
      } else {
        setIsLoadingInterests(false);
      }
    };
    getUser();
  }, []);

  // Load existing user interests
  const loadExistingInterests = async (userId: string) => {
    try {
      setIsLoadingInterests(true);
      const { data: existingInterests, error } = await supabase
        .from('user_interests')
        .select('interest_value')
        .eq('user_id', userId)
        .eq('interest_type', 'preference')
        .order('display_order');

      if (error) {
        // If table doesn't exist, that's okay for new users
        if (error.code === '42P01') {
          return;
        }
        console.error('Error loading existing interests:', error);
        return;
      }

      if (existingInterests && existingInterests.length > 0) {
        const interestValues = existingInterests.map((interest: any) => interest.interest_value);
        setSelectedCategories(interestValues);

      }
    } catch (error) {
      console.error('Error loading existing interests:', error);
    } finally {
      setIsLoadingInterests(false);
    }
  };

  const toggleCategory = (categoryName: string) => {
    setSelectedCategories(prev => 
      prev.includes(categoryName)
        ? prev.filter(c => c !== categoryName)
        : [...prev, categoryName]
    );
  };

  const handleSubmit = async () => {
    if (!currentUser) return;

    triggerHapticFeedback();
    setIsLoading(true);
    try {
      if (selectedCategories.length === 0) {
        triggerHapticError();
        toast({
          title: "No categories selected",
          description: "Please select at least one category to continue.",
          variant: "destructive",
        });
        return;
      }

      // Use the improved saveUserInterests function
      const { success, error } = await saveUserInterests(currentUser.id, selectedCategories);

      if (!success) {
        triggerHapticError();
        toast({
          title: "Error saving interests",
          description: error || "Failed to save your interests. Please try again.",
          variant: "destructive",
        });
        return;
      }

      triggerHapticConfirm();
      toast({
        title: "Interests saved successfully!",
        description: `Your ${selectedCategories.length} selected categories have been saved to your profile.`,
      });

      onComplete();
    } catch (error) {
      console.error('Error in handleSubmit:', error);
      triggerHapticError();
      toast({
        title: "Unexpected error",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-white dark:bg-black relative">
      {/* Morning Haze */}
      <div
        className="fixed inset-0 z-0 dark:hidden"
        style={{
          backgroundImage: `
            radial-gradient(circle at 50% 100%, rgba(253, 224, 71, 0.4) 0%, transparent 60%),
            radial-gradient(circle at 50% 100%, rgba(251, 191, 36, 0.4) 0%, transparent 70%),
            radial-gradient(circle at 50% 100%, rgba(244, 114, 182, 0.5) 0%, transparent 80%)
          `,
        }}
      />
      {/* Midnight Mist */}
      <div
        className="fixed inset-0 z-0 hidden dark:block"
        style={{
          backgroundImage: `
            radial-gradient(circle at 50% 100%, rgba(70, 85, 110, 0.5) 0%, transparent 60%),
            radial-gradient(circle at 50% 100%, rgba(99, 102, 241, 0.4) 0%, transparent 70%),
            radial-gradient(circle at 50% 100%, rgba(181, 184, 208, 0.3) 0%, transparent 80%)
          `,
        }}
      />
      
      <div className="flex flex-col items-center p-4 pt-24 pb-12 relative z-10">
        <div className="max-w-2xl w-full">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-2">
              {!isLoadingInterests && selectedCategories.length > 0 ? 'Edit your Interests' : 'Add your Interests'}
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              {!isLoadingInterests && selectedCategories.length > 0 
                ? 'Update your preferred event categories'
                : 'Select the event categories that interest you most'
              }
            </p>
          </div>

          {/* Categories Grid */}
          <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-md rounded-2xl p-6 shadow-lg border border-gray-200/50 dark:border-gray-700/50">
            {isLoadingInterests ? (
              <div className="flex items-center justify-center py-12">
                <Loader size="lg" className="text-gray-900 dark:text-gray-100" />
                <span className="ml-3 text-gray-600 dark:text-gray-400">Loading your interests...</span>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2 sm:gap-4 mb-8">
                  {categories.map((category) => {
                    const isSelected = selectedCategories.includes(category.name);
                    const IconComponent = category.icon;
                    return (
                      <button
                        key={category.name}
                        onClick={() => toggleCategory(category.name)}
                        className={`relative p-2 sm:p-4 rounded-xl border-2 transition-all duration-200 hover:scale-105 ${
                          isSelected
                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300'
                            : 'border-gray-200 dark:border-gray-600 bg-white/70 dark:bg-gray-700/70 text-gray-700 dark:text-gray-300 hover:border-gray-300 dark:hover:border-gray-500'
                        }`}
                      >
                        <div className="text-center">
                          <div className="mb-1 sm:mb-2">
                            {isSelected ? (
                              <div className="w-6 h-6 sm:w-8 sm:h-8 bg-blue-500 rounded-full flex items-center justify-center mx-auto">
                                <Check className="w-3 h-3 sm:w-4 sm:h-4 text-white" />
                              </div>
                            ) : (
                              <div className="w-6 h-6 sm:w-8 sm:h-8 bg-gray-200 dark:bg-gray-600 rounded-full flex items-center justify-center mx-auto">
                                <IconComponent className="w-3 h-3 sm:w-4 sm:h-4 text-gray-500 dark:text-gray-400" />
                              </div>
                            )}
                          </div>
                          <span className="text-xs sm:text-sm font-medium">{category.name}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Action Buttons */}
                <div className="flex gap-3">
                  <Button
                    onClick={handleSubmit}
                    disabled={isLoading || selectedCategories.length === 0}
                    className="w-full h-12 bg-gray-900 dark:bg-gray-700 hover:bg-gray-800 dark:hover:bg-gray-600 text-white rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? (
                      <Loader size="sm" className="text-white" />
                    ) : (
                      <>
                        {!isLoadingInterests && selectedCategories.length > 0 ? 'Save Changes' : 'Continue'}
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </>
                    )}
                  </Button>
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="text-center mt-6">
            <p className="text-xs text-gray-500 dark:text-gray-400">
              You can update your interests anytime in your profile settings
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserInterests; 