import React, { createContext, useContext, ReactNode, useEffect } from 'react';
import { useNotifications } from '@/hooks/useNotifications';
import type { Notification, NewNotification } from '@/hooks/useNotifications';
import { useToast } from '@/components/ui/use-toast';

interface NotificationsContextType {
  notifications: Notification[];
  isLoading: boolean;
  unreadCount: number;
  loadNotifications: () => Promise<void>;
  markAsRead: (notificationId: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  clearReadNotifications: () => Promise<void>;
  addNotification: (notification: NewNotification) => Promise<void>;
  showToast: Notification | null;
  setShowToast: (notification: Notification | null) => void;
}

const NotificationsContext = createContext<NotificationsContextType | undefined>(undefined);

export const useNotificationsContext = () => {
  const context = useContext(NotificationsContext);
  if (context === undefined) {
    throw new Error('useNotificationsContext must be used within a NotificationsProvider');
  }
  return context;
};

interface NotificationsProviderProps {
  children: ReactNode;
}

export const NotificationsProvider: React.FC<NotificationsProviderProps> = ({ children }) => {
  const notificationsData = useNotifications();
  const { toast } = useToast();

  // Handle toast notifications for new notifications
  useEffect(() => {
    if (notificationsData.showToast) {
      toast({
        title: notificationsData.showToast.title,
        description: notificationsData.showToast.message,
        duration: 5000,
      });
      notificationsData.setShowToast(null);
    }
  }, [notificationsData.showToast, toast]);

  return (
    <NotificationsContext.Provider value={notificationsData}>
      {children}
    </NotificationsContext.Provider>
  );
};
