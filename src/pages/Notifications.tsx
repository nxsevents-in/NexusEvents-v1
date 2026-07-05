import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle, AlertCircle, Info, Clock, Check } from 'lucide-react';
import { useHaptics } from '@/hooks/useHaptics';
import { useNotificationsContext } from '@/contexts/NotificationsContext';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { Header } from '@/components/Header';
import { Skeleton } from '@/components/ui/skeleton';
import { ReadMore } from '@/components/ReadMore';

const Notifications = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const haptics = useHaptics();
  const { notifications, isLoading, unreadCount, markAsRead, markAllAsRead } = useNotificationsContext();
  const [activeTab, setActiveTab] = useState<'activity' | 'reminders'>('activity');
  const [stickyHeaders, setStickyHeaders] = useState<Set<string>>(new Set());

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'success':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'warning':
        return <AlertCircle className="w-5 h-5 text-yellow-500" />;
      case 'error':
        return <AlertCircle className="w-5 h-5 text-red-500" />;
      default:
        return <Info className="w-5 h-5 text-blue-500" />;
    }
  };

  const getNotificationStyles = (type: string, isRead: boolean) => {
    if (isRead) {
      return 'bg-gray-50/50 dark:bg-gray-800/50 border-gray-100 dark:border-gray-800 opacity-75';
    }
    
    switch (type) {
      case 'success':
        return 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-100 dark:border-emerald-800/50 border-l-4 border-l-emerald-500';
      case 'warning':
        return 'bg-amber-50 dark:bg-amber-900/20 border-amber-100 dark:border-amber-800/50 border-l-4 border-l-amber-500';
      case 'error':
        return 'bg-red-50 dark:bg-red-900/20 border-red-100 dark:border-red-800/50 border-l-4 border-l-red-500';
      default:
        return 'bg-blue-50 dark:bg-blue-900/20 border-blue-100 dark:border-blue-800/50 border-l-4 border-l-blue-500';
    }
  };

  const formatTimeAgo = (dateString: string) => {
    const now = new Date();
    const date = new Date(dateString);
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));

    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;

    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `${diffInHours}h ago`;

    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) return `${diffInDays}d ago`;

    const diffInWeeks = Math.floor(diffInDays / 7);
    return `${diffInWeeks}w ago`;
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const notificationDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());

    if (notificationDate.getTime() === today.getTime()) {
      return 'Today';
    } else if (notificationDate.getTime() === yesterday.getTime()) {
      return 'Yesterday';
    } else if (now.getTime() - date.getTime() < 7 * 24 * 60 * 60 * 1000) {
      // Within last 7 days, show day name
      return date.toLocaleDateString('en-US', { weekday: 'long' });
    } else {
      // Older than 7 days, show full date
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await markAllAsRead();
      toast({
        title: "All notifications marked as read",
        description: "All notifications have been marked as read.",
      });
    } catch (error) {
      console.error('Error in handleMarkAllAsRead:', error);
      toast({
        title: "Error",
        description: "Failed to mark all notifications as read.",
        variant: "destructive",
      });
    }
  };

  const filteredNotifications = useMemo(() => {
    return activeTab === 'reminders' 
      ? notifications.filter(n => n.type === 'reminder')
      : notifications.filter(n => n.type !== 'reminder');
  }, [notifications, activeTab]);

  const groupedNotifications = useMemo(() => {
    return filteredNotifications.reduce((groups, notification) => {
      const date = formatDate(notification.created_at);
      if (!groups[date]) {
        groups[date] = [];
      }
      groups[date].push(notification);
      return groups;
    }, {} as Record<string, typeof notifications>);
  }, [filteredNotifications]);

  // Sort groups by date (most recent first)
  const sortedGroups = useMemo(() => {
    return Object.entries(groupedNotifications).sort(([dateA], [dateB]) => {
      const getDateValue = (dateStr: string) => {
        if (dateStr === 'Today') return 0;
        if (dateStr === 'Yesterday') return 1;
        if (dateStr.includes('day')) return 2; // Weekday names
        return 3; // Older dates
      };
      return getDateValue(dateA) - getDateValue(dateB);
    });
  }, [groupedNotifications]);

  // Handle scroll to detect sticky headers
  useEffect(() => {
    const handleScroll = () => {
      const headers = document.querySelectorAll('[data-date-header]');
      const newStickyHeaders = new Set<string>();
      
      headers.forEach((header) => {
        const rect = header.getBoundingClientRect();
        const date = header.getAttribute('data-date-header');
        if (date && rect.top <= 48) { // 48px = top-12 (3rem)
          newStickyHeaders.add(date);
        }
      });
      
      // Only update if the set of sticky headers has changed to prevent infinite loops
      setStickyHeaders(prev => {
        if (prev.size !== newStickyHeaders.size) return newStickyHeaders;
        for (const item of newStickyHeaders) {
          if (!prev.has(item)) return newStickyHeaders;
        }
        return prev;
      });
    };

    window.addEventListener('scroll', handleScroll);
    handleScroll(); // Check initial state
    
    return () => window.removeEventListener('scroll', handleScroll);
  }, [sortedGroups]);

  return (
    <div className="min-h-screen w-full bg-white dark:bg-black relative">
      {/* Morning Haze */}
      <div
        className="fixed inset-0 z-0 pointer-events-none dark:hidden"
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
        className="fixed inset-0 z-0 pointer-events-none dark:block hidden"
        style={{
          backgroundImage: `
            radial-gradient(circle at 50% 100%, rgba(70, 85, 110, 0.5) 0%, transparent 60%),
            radial-gradient(circle at 50% 100%, rgba(99, 102, 241, 0.4) 0%, transparent 70%),
            radial-gradient(circle at 50% 100%, rgba(181, 184, 208, 0.3) 0%, transparent 80%)
          `,
        }}
      />
      {/* Header is now rendered globally in App.tsx */}
      
      {/* Page Header */}
      <div className="pt-16">
        <div className="container mx-auto px-4 lg:px-8 xl:px-16 2xl:px-32">
          <div className="max-w-4xl mx-auto">
                          <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      haptics.tap();
                      window.history.back();
                    }}
                    onMouseDown={(e) => {
                      e.preventDefault();

                    }}
                    className="p-1.5 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors relative z-20 cursor-pointer"
                    style={{ pointerEvents: 'auto' }}
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <h1 className="text-xl lg:text-2xl font-semibold text-gray-900 dark:text-gray-100">
                      Notifications
                    </h1>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {isLoading ? (
                        <Skeleton className="h-4 w-20" />
                      ) : (
                        unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'
                      )}
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center space-x-2">
                  {unreadCount > 0 && !isLoading && (
                    <button
                      onClick={() => {
                        haptics.medium();
                        handleMarkAllAsRead();
                      }}
                      className="flex items-center space-x-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 px-3 py-2 rounded-lg transition-colors relative z-20 cursor-pointer"
                      style={{ pointerEvents: 'auto' }}
                    >
                      <Check className="w-4 h-4" />
                      <span className="hidden sm:inline">Mark all read</span>
                    </button>
                  )}
                </div>
              </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="pt-6 relative z-10">
        <div className="container mx-auto px-4 lg:px-8 xl:px-16 2xl:px-32">
          <div className="max-w-4xl mx-auto">
            <div className="flex space-x-8">
              <button
                onClick={() => {
                  haptics.selection();
                  setActiveTab('activity');
                }}
                className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors ${
                  activeTab === 'activity'
                    ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                    : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                }`}
              >
                Activity {isLoading ? (
                  <Skeleton className="inline-block h-4 w-6 ml-1" />
                ) : (
                  `(${notifications.filter(n => n.type !== 'reminder').length})`
                )}
              </button>
              <button
                onClick={() => {
                  haptics.selection();
                  setActiveTab('reminders');
                }}
                className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors ${
                  activeTab === 'reminders'
                    ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                    : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                }`}
              >
                Reminders {isLoading ? (
                  <Skeleton className="inline-block h-4 w-6 ml-1" />
                ) : (
                  `(${notifications.filter(n => n.type === 'reminder').length})`
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="pt-6 pb-8">
        <div className="container mx-auto px-4 lg:px-8 xl:px-16 2xl:px-32">
          <div className="max-w-4xl mx-auto">
            {isLoading ? (
              <div className="space-y-6">
                {/* Skeleton for date headers */}
                {[1, 2].map((group) => (
                  <div key={group} className="mb-6">
                    <div className="sticky top-12 z-10 py-2">
                      <Skeleton className="h-4 w-20" />
                    </div>
                    <div className="space-y-3 pt-3">
                      {/* Skeleton for notification cards */}
                      {[1, 2, 3].map((card) => (
                        <div key={card} className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm rounded-lg border border-gray-200/50 dark:border-gray-700/50 p-4">
                          <div className="flex items-start space-x-3">
                            <Skeleton className="w-5 h-5 rounded-full flex-shrink-0 mt-0.5" />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between">
                                <div className="flex-1">
                                  <Skeleton className="h-4 w-24 mb-2" />
                                  <Skeleton className="h-3 w-48 mb-1" />
                                  <Skeleton className="h-3 w-32" />
                                </div>
                                <div className="flex items-center space-x-2 ml-4">
                                  <Skeleton className="h-3 w-12" />
                                  <Skeleton className="h-6 w-6 rounded" />
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredNotifications.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Info className="w-8 h-8 text-gray-400" />
                </div>
                <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">
                  {activeTab === 'reminders' ? 'No reminder notifications' : 'No activity notifications yet'}
                </h3>
                <p className="text-gray-500 dark:text-gray-400">
                  {activeTab === 'reminders' 
                    ? 'You\'re all caught up with reminders! Check back later for new updates.'
                    : 'You\'ll see activity notifications about events, updates, and interactions here.'
                  }
                </p>
              </div>
            ) : (
              <div className="relative">
                {sortedGroups.map(([date, dayNotifications], groupIndex) => (
                  <div key={date} className="mb-6">
                    <div 
                      className="sticky top-12 z-10 py-2"
                      data-date-header={date}
                    >
                      <div className={`transition-all duration-200 ${
                        stickyHeaders.has(date) 
                          ? 'bg-white/50 dark:bg-gray-900/50 backdrop-blur-md -mx-4 lg:-mx-8 xl:-mx-16 2xl:-mx-32 px-4 lg:px-8 xl:px-16 2xl:px-32 border-b border-gray-100/40 dark:border-gray-800/40 -my-2 py-4' 
                          : 'bg-transparent backdrop-blur-none border-b-0'
                      }`}>
                        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                          {date}
                        </h3>
                      </div>
                    </div>
                    <div className="space-y-3 pt-3">
                      {dayNotifications.map((notification) => (
                        <div
                          key={notification.id}
                          className={`backdrop-blur-sm rounded-lg border transition-all duration-200 p-4 ${getNotificationStyles(notification.type, notification.is_read)}`}
                        >
                          <div className="flex items-start space-x-3">
                            <div className="flex-shrink-0 mt-0.5">
                              {getNotificationIcon(notification.type)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between">
                                <div className="flex-1">
                                  <h4 className="text-sm font-medium text-gray-900 dark:text-gray-100 mb-1">
                                    {notification.title}
                                  </h4>
                                  <ReadMore 
                                    text={notification.message} 
                                    maxLength={150}
                                    className="text-sm text-gray-700 dark:text-gray-200 leading-relaxed"
                                  />
                                </div>
                                <div className="flex items-center space-x-2 ml-4">
                                  <span className="text-xs text-gray-600 dark:text-gray-300 whitespace-nowrap">
                                    {formatTimeAgo(notification.created_at)}
                                  </span>
                                  {!notification.is_read && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => {
                                        haptics.tap();
                                        markAsRead(notification.id);
                                      }}
                                      className="h-6 w-6 p-0 text-blue-600 hover:text-blue-700"
                                    >
                                      <Check className="w-3 h-3" />
                                    </Button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Notifications;
