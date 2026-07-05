import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { 
  Palette, Briefcase, GraduationCap, Music, Baby, Utensils, 
  Gamepad2, Sparkles, Users, Trophy, Cpu, Plane, Check, ArrowRight
} from 'lucide-react';
import { Loader } from '@/components/ui/loader';

interface InterestsEditorProps {
  currentInterests: string[];
  onSave: (interests: string[]) => void;
  onCancel: () => void;
  isLoading: boolean;
}

const InterestsEditor: React.FC<InterestsEditorProps> = ({
  currentInterests,
  onSave,
  onCancel,
  isLoading
}) => {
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

  const [selectedCategories, setSelectedCategories] = useState<string[]>(currentInterests);

  const toggleCategory = (categoryName: string) => {
    setSelectedCategories(prev => 
      prev.includes(categoryName)
        ? prev.filter(c => c !== categoryName)
        : [...prev, categoryName]
    );
  };

  const handleSave = () => {
    onSave(selectedCategories);
  };

  return (
    <div className="space-y-6">
      <p className="text-gray-600 dark:text-gray-400">
        Select the event categories that interest you most. You can change these anytime.
      </p>

      {/* Categories Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {categories.map((category) => {
          const isSelected = selectedCategories.includes(category.name);
          const IconComponent = category.icon;
          return (
            <button
              key={category.name}
              onClick={() => toggleCategory(category.name)}
              className={`relative p-4 rounded-xl border-2 transition-all duration-200 hover:scale-105 ${
                isSelected
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300'
                  : 'border-gray-200 dark:border-gray-600 bg-white/70 dark:bg-gray-700/70 text-gray-700 dark:text-gray-300 hover:border-gray-300 dark:hover:border-gray-500'
              }`}
            >
              <div className="text-center">
                <div className="mb-2">
                  {isSelected ? (
                    <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center mx-auto">
                      <Check className="w-4 h-4 text-white" />
                    </div>
                  ) : (
                    <div className="w-8 h-8 bg-gray-200 dark:bg-gray-600 rounded-full flex items-center justify-center mx-auto">
                      <IconComponent className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                    </div>
                  )}
                </div>
                <span className="text-sm font-medium">{category.name}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selection Summary */}
      {selectedCategories.length > 0 && (
        <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
          <p className="text-sm text-blue-700 dark:text-blue-300 font-medium mb-2">
            Selected: {selectedCategories.length} categories
          </p>
          <div className="flex flex-wrap gap-2">
            {selectedCategories.map((category) => (
              <span
                key={category}
                className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 dark:bg-blue-800 text-blue-700 dark:text-blue-300 text-xs rounded-full"
              >
                {category}
                <button
                  onClick={() => toggleCategory(category)}
                  className="hover:text-blue-900 dark:hover:text-blue-100"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex gap-3 pt-4">
        <Button
          variant="ghost"
          onClick={onCancel}
          className="flex-1"
        >
          Cancel
        </Button>
        <Button
          onClick={handleSave}
          disabled={isLoading || selectedCategories.length === 0}
          className="flex-1 bg-gray-900 dark:bg-gray-700 hover:bg-gray-800 dark:hover:bg-gray-600 text-white"
        >
          {isLoading ? (
                            <Loader size="sm" className="text-white" />
          ) : (
            <>
              Save Changes
              <ArrowRight className="w-4 h-4 ml-2" />
            </>
          )}
        </Button>
      </div>
    </div>
  );
};

export default InterestsEditor; 