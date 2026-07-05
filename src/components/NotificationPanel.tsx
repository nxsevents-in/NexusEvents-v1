import React, { useState } from 'react';
import { Bell, X, CheckCircle, AlertCircle, Info, Clock, Check } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { useNotificationsContext } from '@/contexts/NotificationsContext';
import { useNavigate } from 'react-router-dom';

interface NotificationPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NotificationPanel: React.FC<NotificationPanelProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { notifications, isLoading, unreadCount, markAsRead, markAllAsRead } = useNotificationsContext();
  const [activeTab, setActiveTab] = useState<'activity' | 'reminders'>('activity');

  const filteredNotifications = React.useMemo(() => {
    return notifications.filter((n) => {
      if (activeTab === 'activity') return n.type !== 'reminder';
      return n.type === 'reminder';
    });
  }, [notifications, activeTab]);

  const activityUnreadCount = React.useMemo(() => {
    return notifications.filter(n => !n.is_read && n.type !== 'reminder').length;
  }, [notifications]);

  const remindersUnreadCount = React.useMemo(() => {
    return notifications.filter(n => !n.is_read && n.type === 'reminder').length;
  }, [notifications]);

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'success':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'warning':
        return <AlertCircle className="w-4 h-4 text-yellow-500" />;
      case 'error':
        return <AlertCircle className="w-4 h-4 text-red-500" />;
      default:
        return <Info className="w-4 h-4 text-blue-500" />;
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

  const getNotificationStyles = (type: string, isRead: boolean) => {
    if (isRead) {
      return 'bg-gray-50/50 dark:bg-gray-800/50 border-gray-100 dark:border-gray-800';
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

  return (
    <>
      <style>
        {`
          @keyframes slideInFromTop {
            from {
              opacity: 0;
              transform: translateY(-10px);
            }
            to {
              opacity: 1;
              transform: translateY(0);
            }
          }
          @keyframes fadeInScale {
            from {
              opacity: 0;
              transform: scale(0.98) translateY(5px);
            }
            to {
              opacity: 1;
              transform: scale(1) translateY(0);
            }
          }
          .animate-fade-in-scale {
            animation: fadeInScale 0.3s ease-out forwards;
          }
        `}
      </style>
      {/* Backdrop */}
      <div 
        className={`fixed inset-0 z-[100] transition-opacity duration-300 ${
          isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
      />

      {/* Notification Panel */}
      <div className={`fixed top-12 right-4 w-80 max-w-[90vw] bg-white dark:bg-gray-900 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 z-[110] transform transition-all duration-300 ease-out origin-top-right ${
        isOpen ? 'translate-y-0 opacity-100 scale-100' : '-translate-y-2 opacity-0 scale-95 pointer-events-none'
      }`}>
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
          <h3 className="font-semibold text-gray-900 dark:text-gray-100">Notifications</h3>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-md transition-colors"
          >
            <X className="w-4 h-4 text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-100 dark:border-gray-800 relative">
          {/* Sliding Indicator */}
          <div 
            className="absolute bottom-0 h-0.5 bg-blue-600 dark:bg-blue-400 transition-all duration-300 ease-out"
            style={{
              width: '50%',
              left: activeTab === 'activity' ? '0%' : '50%'
            }}
          />
          <button
            onClick={() => setActiveTab('activity')}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors relative z-10 ${
              activeTab === 'activity'
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100'
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              Activity
              {activityUnreadCount > 0 && (
                <span className="bg-blue-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">
                  {activityUnreadCount > 99 ? '99+' : activityUnreadCount}
                </span>
              )}
            </div>
          </button>
          <button
            onClick={() => setActiveTab('reminders')}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors relative z-10 ${
              activeTab === 'reminders'
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100'
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              Reminders
              {remindersUnreadCount > 0 && (
                <span className="bg-blue-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">
                  {remindersUnreadCount > 99 ? '99+' : remindersUnreadCount}
                </span>
              )}
            </div>
          </button>
        </div>

        {/* Content */}
        <div 
          className="max-h-96 overflow-y-auto"
          key={activeTab} // Use key to trigger animation on tab change
        >
          {isLoading ? (
            <div className="p-4 text-center text-gray-500 dark:text-gray-400 animate-fade-in-scale">
              Loading notifications...
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="p-8 text-center animate-fade-in-scale">
              <div className="mx-auto w-12 h-12 bg-gray-50 dark:bg-gray-800 rounded-full flex items-center justify-center mb-3">
                <Bell className="w-6 h-6 text-gray-400" />
              </div>
              <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                {activeTab === 'activity' ? 'No recent activity' : 'No upcoming reminders'}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                We'll notify you when something important happens
              </p>
            </div>
          ) : (
            <div className="p-2 animate-fade-in-scale">
              {filteredNotifications.map((notification, index) => (
                <div
                  key={notification.id}
                  className={`p-3 rounded-lg mb-2 cursor-pointer transition-all duration-200 hover:bg-gray-100 dark:hover:bg-gray-800 hover:shadow-sm transform hover:scale-[1.01] border ${getNotificationStyles(notification.type, notification.is_read)}`}
                  style={{
                    animationDelay: `${index * 50}ms`,
                    animationName: isOpen ? 'slideInFromTop' : 'none',
                    animationDuration: '0.3s',
                    animationTimingFunction: 'ease-out',
                    animationFillMode: 'forwards'
                  }}
                  onClick={() => markAsRead(notification.id)}
                >
                  <div className="flex items-start space-x-3">
                    <div className="flex-shrink-0 mt-0.5">
                      {getNotificationIcon(notification.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                          {notification.title}
                        </p>
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {formatTimeAgo(notification.created_at)}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                        {notification.message}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        {notifications.length > 0 && (
          <div className="p-3 border-t border-gray-100 dark:border-gray-800">
            <button 
              onClick={() => {
                onClose();
                navigate('/notifications');
              }}
              className="w-full text-sm text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
            >
              View all notifications
            </button>
          </div>
        )}
      </div>
    </>
  );
};
