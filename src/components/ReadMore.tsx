import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface ReadMoreProps {
  text: string;
  maxLength?: number;
  className?: string;
  showButton?: boolean;
}

export const ReadMore: React.FC<ReadMoreProps> = ({ 
  text, 
  maxLength = 200, 
  className = "",
  showButton = true 
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  // If text is shorter than maxLength, just return it
  if (text.length <= maxLength) {
    return (
      <div 
        className={`text-gray-600 dark:text-gray-400 prose prose-sm max-w-none prose-gray dark:prose-invert [&_p]:text-gray-600 [&_p]:dark:text-gray-400 [&_strong]:text-gray-600 [&_strong]:dark:text-gray-400 [&_em]:text-gray-600 [&_em]:dark:text-gray-400 [&_ul]:text-gray-600 [&_ul]:dark:text-gray-400 [&_ol]:text-gray-600 [&_ol]:dark:text-gray-400 [&_li]:text-gray-600 [&_li]:dark:text-gray-400 [&_blockquote]:text-gray-600 [&_blockquote]:dark:text-gray-400 ${className}`}
        dangerouslySetInnerHTML={{ __html: text }}
      />
    );
  }

  const truncatedText = text.slice(0, maxLength);
  const remainingText = text.slice(maxLength);

  return (
    <div className={className}>
      <div 
        className="text-gray-600 dark:text-gray-400 prose prose-sm max-w-none prose-gray dark:prose-invert [&_p]:text-gray-600 [&_p]:dark:text-gray-400 [&_strong]:text-gray-600 [&_strong]:dark:text-gray-400 [&_em]:text-gray-600 [&_em]:dark:text-gray-400 [&_ul]:text-gray-600 [&_ul]:dark:text-gray-400 [&_ol]:text-gray-600 [&_ol]:dark:text-gray-400 [&_li]:text-gray-600 [&_li]:dark:text-gray-400 [&_blockquote]:text-gray-600 [&_blockquote]:dark:text-gray-400"
        dangerouslySetInnerHTML={{ __html: isExpanded ? text : truncatedText }}
      />
      {!isExpanded && !text.endsWith(' ') && !remainingText.startsWith(' ') && ' '}
      {!isExpanded && remainingText && (
        <span className="text-gray-400 dark:text-gray-500">...</span>
      )}
      
      {showButton && (
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 text-sm font-medium mt-2 transition-colors"
        >
          {isExpanded ? (
            <>
              <ChevronUp className="w-4 h-4" />
              Read Less
            </>
          ) : (
            <>
              <ChevronDown className="w-4 h-4" />
              Read More
            </>
          )}
        </button>
      )}
    </div>
  );
};
