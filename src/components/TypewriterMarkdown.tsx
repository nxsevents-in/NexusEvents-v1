import React, { useState, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface TypewriterMarkdownProps {
  content: string;
  speed?: number;
  onComplete?: () => void;
  onTick?: () => void;
}

export const TypewriterMarkdown = ({ 
  content, 
  speed = 8, 
  onComplete,
  onTick
}: TypewriterMarkdownProps) => {
  const [displayedText, setDisplayedText] = useState("");
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    setDisplayedText("");
    setIsDone(false);
    let i = 0;
    const intervalId = setInterval(() => {
      setDisplayedText(content.slice(0, i + 1));
      i++;
      
      if (onTick) onTick();
      
      // Subtle haptic feedback every 3rd character
      if (i % 3 === 0 && typeof window !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(5);
        } catch (e) {}
      }

      if (i >= content.length) {
        clearInterval(intervalId);
        setIsDone(true);
        if (onComplete) onComplete();
      }
    }, speed);

    return () => clearInterval(intervalId);
  }, [content, speed, onComplete, onTick]);

  return (
    <div className="relative">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>
        {displayedText}
      </ReactMarkdown>
      {!isDone && (
        <span className="inline-block w-1.5 h-4 ml-1 bg-gray-400 dark:bg-gray-500 animate-pulse align-middle" />
      )}
    </div>
  );
};
