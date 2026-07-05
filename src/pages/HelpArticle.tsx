import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Loader } from '@/components/ui/loader';
import { getHelpArticleBySlug, type HelpArticle } from '../utils/helpArticles';
import { Header } from '../components/Header';

const HelpArticle = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [article, setArticle] = useState<HelpArticle | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (slug) {
      loadArticle();
    }
  }, [slug]);

  const loadArticle = async () => {
    if (!slug) return;
    
    setLoading(true);
    try {
      const articleData = await getHelpArticleBySlug(slug);
      setArticle(articleData);
    } catch (error) {
      console.error('Error loading article:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen w-full bg-white relative">
        {/* Teal Glow Background */}
        <div
          className="absolute inset-0 z-0"
          style={{
            backgroundImage: `
              radial-gradient(125% 125% at 50% 90%, #f8fafc 40%, #0d9488 100%)
            `,
            backgroundSize: "100% 100%",
          }}
        />
        {/* Dark mode background */}
        <div
          className="absolute inset-0 z-0 dark:block hidden"
          style={{
            background: "radial-gradient(ellipse 80% 60% at 50% 0%, rgba(6, 182, 212, 0.25), transparent 70%), #000000",
          }}
        />
        {/* Header is now rendered globally in App.tsx */}
        <div className="relative z-10 max-w-4xl mx-auto px-6 sm:px-8 md:px-12 lg:px-16 py-12 pt-24">
          <div className="text-center">
            <Loader size="lg" className="mx-auto text-gray-900" />
            <p className="mt-4 text-gray-600 dark:text-gray-400">Loading article...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="min-h-screen w-full bg-white relative">
        {/* Teal Glow Background */}
        <div
          className="absolute inset-0 z-0"
          style={{
            backgroundImage: `
              radial-gradient(125% 125% at 50% 90%, #f8fafc 40%, #0d9488 100%)
            `,
            backgroundSize: "100% 100%",
          }}
        />
        {/* Dark mode background */}
        <div
          className="absolute inset-0 z-0 dark:block hidden"
          style={{
            background: "radial-gradient(ellipse 80% 60% at 50% 0%, rgba(6, 182, 212, 0.25), transparent 70%), #000000",
          }}
        />
        {/* Header is now rendered globally in App.tsx */}
        <div className="relative z-10 max-w-4xl mx-auto px-6 sm:px-8 md:px-12 lg:px-16 py-12 pt-24">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-4">Article Not Found</h1>
            <p className="text-gray-600 dark:text-gray-400 mb-6">The help article you're looking for doesn't exist.</p>
            <button
              onClick={() => navigate('/help')}
              className="inline-flex items-center space-x-2 text-blue-600 hover:text-blue-700 font-medium"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Help Center</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-white relative">
      {/* Teal Glow Background */}
      <div
        className="fixed inset-0 z-0"
        style={{
          backgroundImage: `
            radial-gradient(125% 125% at 50% 90%, #f8fafc 40%, #0d9488 100%)
          `,
          backgroundSize: "100% 100%",
        }}
      />
      {/* Dark mode background */}
      <div
        className="fixed inset-0 z-0 dark:block hidden"
        style={{
          background: "radial-gradient(ellipse 80% 60% at 50% 0%, rgba(6, 182, 212, 0.25), transparent 70%), #000000",
        }}
      />

      {/* Header is now rendered globally in App.tsx */}
      
      {/* Main Content */}
      <div className="relative z-10 max-w-4xl mx-auto px-6 sm:px-8 md:px-12 lg:px-16 py-6 pt-24">
        {/* Navigation */}
        <div className="mb-6">
          <button
            onClick={() => navigate('/help')}
            className="inline-flex items-center space-x-2 text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-medium"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Help Center</span>
          </button>
        </div>

        {/* Article Content */}
        <article>
          {/* Article Header */}
          <div className="mb-8">
            <div className="flex flex-wrap gap-2 mb-4">
                          <span className="px-3 py-1 bg-purple-100 dark:bg-purple-900/20 text-purple-800 dark:text-purple-200 rounded-full text-sm font-medium capitalize">
              {article.category}
            </span>
            {article.tags.map((tag, index) => (
              <span key={index} className="px-3 py-1 bg-blue-100 dark:bg-blue-900/20 text-blue-800 dark:text-blue-200 rounded-full text-sm font-medium">
                {tag}
              </span>
            ))}
            </div>

          </div>

          {/* Article Body */}
          <div className="prose prose-gray max-w-none dark:prose-invert">
            <ReactMarkdown 
              remarkPlugins={[remarkGfm]}
              components={{
                h1: ({children}) => <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-4 mt-8">{children}</h1>,
                h2: ({children}) => <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-3 mt-6">{children}</h2>,
                h3: ({children}) => <h3 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-2 mt-4">{children}</h3>,
                p: ({children}) => <p className="text-gray-700 dark:text-gray-300 mb-3 leading-relaxed">{children}</p>,
                ul: ({children}) => <ul className="list-disc list-inside mb-3 space-y-1">{children}</ul>,
                ol: ({children}) => <ol className="list-decimal list-inside mb-3 space-y-1">{children}</ol>,
                li: ({children}) => <li className="text-gray-700 dark:text-gray-300">{children}</li>,
                strong: ({children}) => <strong className="font-semibold text-gray-900 dark:text-gray-100">{children}</strong>,
                em: ({children}) => <em className="italic text-gray-700 dark:text-gray-300">{children}</em>,
                code: ({children}) => <code className="bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded text-sm font-mono text-gray-900 dark:text-gray-100">{children}</code>,
                pre: ({children}) => <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded-lg overflow-x-auto mb-3 text-gray-900 dark:text-gray-100">{children}</pre>,
                blockquote: ({children}) => <blockquote className="border-l-4 border-gray-300 dark:border-gray-600 pl-4 italic text-gray-600 dark:text-gray-400 mb-3">{children}</blockquote>,
                a: ({href, children}) => <a href={href} className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline" target="_blank" rel="noopener noreferrer">{children}</a>,
              }}
            >
              {article.content}
            </ReactMarkdown>
          </div>

          {/* Article Footer */}
          <div className="mt-8 pt-6 border-t border-gray-200 dark:border-gray-700">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Last updated: {new Date(article.updated_at).toLocaleDateString()}
            </p>
          </div>
        </article>

        {/* Back to Help Center */}
        <div className="mt-8 text-center">
          <button
            onClick={() => navigate('/help')}
            className="inline-flex items-center space-x-2 text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-medium"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Help Center</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default HelpArticle;
