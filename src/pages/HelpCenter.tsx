import React, { useState, useEffect, useRef } from 'react';
import { Search, MessageCircle, Minimize2 } from 'lucide-react';
import { useHaptics } from '../hooks/useHaptics';
import { getHelpArticles, searchHelpArticles, getHelpCategories, type HelpArticle } from '../utils/helpArticles';
import { Header } from '../components/Header';
import { Skeleton } from '../components/ui/skeleton';

declare global {
  interface Window {
    chatbase: (command: string, ...args: any[]) => void;
  }
}

const CHATBASE_BOT_ID = 'iOhZQx9kyBcNhQx-tpGQS';

const HelpCenter = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [articles, setArticles] = useState<HelpArticle[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isChatbaseReady, setIsChatbaseReady] = useState(false);
  const readyPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const haptics = useHaptics();

  useEffect(() => {
    loadHelpData();
  }, []);

  useEffect(() => {
    if (searchQuery.trim()) {
      searchArticles();
    } else {
      loadHelpData();
    }
  }, [searchQuery]);

  const loadHelpData = async () => {
    setLoading(true);
    try {
      const [articlesData, categoriesData] = await Promise.all([
        getHelpArticles(),
        getHelpCategories()
      ]);
      setArticles(articlesData);
      setCategories(categoriesData);
    } catch (error) {
      console.error('Error loading help data:', error);
    } finally {
      setLoading(false);
    }
  };

  const searchArticles = async () => {
    setLoading(true);
    try {
      const searchResults = await searchHelpArticles(searchQuery);
      setArticles(searchResults);
    } catch (error) {
      console.error('Error searching articles:', error);
    } finally {
      setLoading(false);
    }
  };

  const getArticlesByCategory = (category: string) => {
    return articles.filter(article => article.category === category);
  };

  const handleChatIconClick = () => {
    haptics.magic();
    if (!isChatbaseReady || !window.chatbase) return;

    try {
      if (isChatOpen) {
        window.chatbase('close');
        setIsChatOpen(false);
      } else {
        window.chatbase('open');
        setIsChatOpen(true);
      }
    } catch {
      // Fallback: try clicking the native chatbase bubble
      const bubble = document.querySelector('iframe[src*="chatbase"]') as HTMLElement
        ?? document.querySelector('[data-chatbase-button]') as HTMLElement;
      bubble?.click();
    }
  };

  // Load Chatbase embed once (persists across navigations as a global singleton)
  useEffect(() => {
    const alreadyLoaded = document.getElementById(CHATBASE_BOT_ID);
    if (alreadyLoaded) {
      setIsChatbaseReady(true);
    } else {
      // Standard Chatbase queue init
      if (!(window as any).chatbase) {
        const q: any[] = [];
        const fn = (...args: any[]) => { q.push(args); };
        (fn as any).q = q;
        (window as any).chatbase = new Proxy(fn, {
          get(target: any, prop: string) {
            if (prop === 'q') return target.q;
            return (...args: any[]) => target(prop, ...args);
          },
        });
      }

      const script = document.createElement('script');
      script.src = 'https://www.chatbase.co/embed.min.js';
      script.id = CHATBASE_BOT_ID;
      (script as any).domain = 'www.chatbase.co';
      script.onerror = () => console.error('Failed to load Chatbase embed script.');
      document.body.appendChild(script);
    }

    const setChatbaseVisibility = (visible: boolean) => {
      document.querySelectorAll(
        'iframe[src*="chatbase"], [data-chatbase-widget], [data-chatbase-button], [class*="chatbase"], [id*="chatbase"]:not(script)'
      ).forEach((el) => {
        (el as HTMLElement).style.display = visible ? '' : 'none';
      });
    };

    // Show widget on mount
    setChatbaseVisibility(true);

    // Poll for the widget iframe/element to appear (it renders async after script exec)
    readyPollRef.current = setInterval(() => {
      const widget = document.querySelector('iframe[src*="chatbase"]')
        ?? document.querySelector('[data-chatbase-widget]');
      if (widget) {
        setIsChatbaseReady(true);
        setChatbaseVisibility(true);
        if (readyPollRef.current) clearInterval(readyPollRef.current);
      }
    }, 500);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isChatOpen && window.chatbase) {
        e.preventDefault();
        try { window.chatbase('close'); } catch {}
        setIsChatOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      if (readyPollRef.current) clearInterval(readyPollRef.current);
      document.removeEventListener('keydown', handleKeyDown);
      // Close the chat and hide the widget bubble when leaving Help
      try { (window as any).chatbase?.('close'); } catch {}
      setChatbaseVisibility(false);
    };
  }, []);

  return (
    <div className="min-h-screen w-full bg-white relative">
      {/* Teal Glow Background */}
      <div
        className="fixed inset-0 z-0"
        style={{
          backgroundImage: `
            radial-gradient(125% 125% at 50% 95%, #f8fafc 30%, #0d9488 100%)
          `,
          backgroundSize: "100% 100%",
        }}
      />
      {/* Dark mode background */}
      <div
        className="fixed inset-0 z-0 dark:block hidden"
        style={{
          backgroundImage: `
            radial-gradient(125% 125% at 50% 95%, #0a0a0a 30%, #0d9488 100%)
          `,
          backgroundSize: "100% 100%",
        }}
      />

      {/* Header is now rendered globally in App.tsx */}

      {/* Main Content */}
      <div className="relative z-10 max-w-6xl mx-auto px-6 sm:px-12 md:px-24 lg:px-48 py-6 pt-24">
        {/* Welcome Section */}
        <div className="mb-8">
          <h1 className="text-2xl font-normal text-black dark:text-white mb-2">Welcome!</h1>
          <p className="text-3xl font-semibold text-gray-900 dark:text-gray-100 mb-6">How can we help?</p>

          {/* Search Bar */}
          <div className="relative">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Search help docs, tutorials and more..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-2 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-700 dark:text-gray-300 placeholder-gray-500 dark:placeholder-gray-400"
            />
          </div>
        </div>

        {loading ? (
          <div className="space-y-8">
            <div className="mb-8">
              <Skeleton className="h-8 w-32 mb-2" />
              <Skeleton className="h-8 w-64 mb-6" />
              <Skeleton className="h-12 w-full" />
            </div>

            {[1, 2, 3].map((categoryIndex) => (
              <div key={categoryIndex} className="mb-8">
                <Skeleton className="h-8 w-24 mb-6" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {[1, 2, 3, 4].map((cardIndex) => (
                    <div key={cardIndex} className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-4">
                      <Skeleton className="h-5 w-3/4 mb-2" />
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-2/3 mt-1" />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            {categories.map(category => {
              const categoryArticles = getArticlesByCategory(category);
              if (categoryArticles.length === 0) return null;

              return (
                <div key={category} className="mb-8">
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-6 capitalize">{category}</h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {categoryArticles.map((article) => (
                      <div
                        key={article.id}
                        className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-4 border border-transparent hover:border-gray-300 dark:hover:border-gray-600 transition-colors duration-200 cursor-pointer transform-none"
                        onClick={() => window.location.href = `/help/article/${article.slug}`}
                      >
                        <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">
                          {article.title}
                        </h3>
                        <p className="text-gray-600 dark:text-gray-400 text-xs leading-relaxed">
                          {article.excerpt || 'Click to read more about this topic.'}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}

            {/* Contact Support */}
            <div className="text-center py-8 border-t border-gray-200 dark:border-gray-700">
              <p className="text-gray-600 dark:text-gray-400 mb-4">Can't find what you're looking for?</p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <a
                  href="mailto:team@nxsevents.in"
                  className="inline-flex items-center space-x-2 text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 font-medium"
                >
                  <span>Contact Support</span>
                </a>
                <span className="text-gray-400">or</span>
                <button
                  onClick={handleChatIconClick}
                  className="inline-flex items-center space-x-2 text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 font-medium"
                >
                  {isChatOpen ? (
                    <Minimize2 className="w-4 h-4" />
                  ) : (
                    <MessageCircle className="w-4 h-4" />
                  )}
                  <span>{isChatOpen ? "Minimize Chat" : isChatbaseReady ? "Chat with AI Assistant" : "Loading Chat..."}</span>
                </button>
              </div>
            </div>
          </>
        )}

        {/* Floating Chat Control Button */}
        {isChatOpen && (
          <div className="fixed bottom-24 right-6 z-50 hidden md:block">
            <button
              onClick={handleChatIconClick}
              className="bg-red-500 hover:bg-red-600 text-white rounded-full p-3 shadow-lg transition-all duration-200 hover:scale-105"
              title="Minimize Chat"
            >
              <Minimize2 className="w-5 h-5" />
            </button>
          </div>
        )}

      </div>
    </div>
  );
};

export default HelpCenter;
