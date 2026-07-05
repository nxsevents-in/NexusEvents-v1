import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';
import { NotificationService } from '@/utils/notificationService';

export type Notification = Database['public']['Tables']['notifications']['Row'];
export type NewNotification = Omit<Notification, 'id' | 'created_at' | 'is_read' | 'updated_at' | 'user_id'> & {
  link?: string | null;
};

export const useNotifications = () => {
  const [notifications, setNotifications] = React.useState<Notification[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [showToast, setShowToast] = React.useState<Notification | null>(null);

  const loadNotifications = async () => {
    setIsLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: notifications, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) {
        console.error('Error loading notifications:', error);
        return;
      }

      setNotifications(notifications || []);
      setUnreadCount((notifications || []).filter(n => !n.is_read).length);
    } catch (error) {
      console.error('Error loading notifications:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const markAsRead = async (notificationId: string) => {
    try {
      // Optimistically update the UI first
      setNotifications(prev =>
        prev.map(notif =>
          notif.id === notificationId
            ? { ...notif, is_read: true }
            : notif
        )
      );

      // Update unread count immediately
      setUnreadCount(prev => Math.max(0, prev - 1));

      // Then update the database
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId);

      if (error) {
        console.error('Error marking notification as read:', error);
        // Revert the optimistic update on error
        setNotifications(prev =>
          prev.map(notif =>
            notif.id === notificationId
              ? { ...notif, is_read: false }
              : notif
          )
        );
        setUnreadCount(prev => prev + 1);
        return;
      }
    } catch (error) {
      console.error('Error marking notification as read:', error);
      // Revert the optimistic update on error
      setNotifications(prev =>
        prev.map(notif =>
          notif.id === notificationId
            ? { ...notif, is_read: false }
            : notif
        )
      );
      setUnreadCount(prev => prev + 1);
    }
  };

  const markAllAsRead = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', user.id)
        .eq('is_read', false);

      if (error) {
        console.error('Error marking all notifications as read:', error);
        return;
      }

      setNotifications(prev =>
        prev.map(notif => ({ ...notif, is_read: true }))
      );
      setUnreadCount(0);
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  };

  const clearReadNotifications = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from('notifications')
        .delete()
        .eq('user_id', user.id)
        .eq('is_read', true);

      if (error) {
        console.error('Error clearing read notifications:', error);
        return;
      }

      setNotifications(prev => prev.filter(notif => !notif.is_read));
    } catch (error) {
      console.error('Error clearing read notifications:', error);
    }
  };

  const addNotification = async (notification: NewNotification) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const metadata = (notification.metadata || {}) as { category?: string; level?: string; remainingCredits?: number; nextRefresh?: string | null };
      if (metadata.category === 'credit') {
        const unreadCredits = notifications.filter((n) => {
          const nMeta = (n.metadata || {}) as typeof metadata;
          return nMeta.category === 'credit' && !n.is_read;
        });

        if (unreadCredits.length > 0) {
          const existing = unreadCredits[0];
          const existingMeta = (existing.metadata || {}) as typeof metadata;
          if (existingMeta.level === 'exhausted' && metadata.level !== 'exhausted') {
            return;
          }

          if (
            existingMeta.level === metadata.level &&
            existingMeta.remainingCredits === metadata.remainingCredits &&
            existingMeta.nextRefresh === metadata.nextRefresh
          ) {
            return;
          }

          const { error: updateError } = await supabase
            .from('notifications')
            .update({
              title: notification.title,
              message: notification.message,
              type: notification.type,
              metadata: notification.metadata
            })
            .eq('id', existing.id);

          if (updateError) {
            console.error('Error updating credit notification:', updateError);
            return;
          }

          setNotifications(prev =>
            prev.map(n => n.id === existing.id
              ? { ...n, title: notification.title, message: notification.message, type: notification.type, metadata: notification.metadata }
              : n
            )
          );
          return;
        }
      }

      const { data: newNotification, error } = await supabase
        .from('notifications')
        .insert({
          ...notification,
          user_id: user.id,
          is_read: false
        })
        .select()
        .maybeSingle();

      if (error) {
        console.error('Error adding notification:', error);
        return;
      }

      setNotifications(prev => [newNotification, ...prev]);
      setUnreadCount(prev => prev + 1);
    } catch (error) {
      console.error('Error adding notification:', error);
    }
  };

  const [userId, setUserId] = React.useState<string | null>(null);

  // Load notifications and user on mount
  React.useEffect(() => {
    let intervalId: NodeJS.Timeout;

    // We only need the subscription to handle both initial load and auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const newUserId = session?.user?.id || null;
      setUserId(newUserId);
      
      if (intervalId) clearInterval(intervalId);

      if (newUserId) {
        NotificationService.createEventReminders(newUserId).then(() => loadNotifications());
        
        intervalId = setInterval(() => {
          NotificationService.createEventReminders(newUserId);
        }, 60 * 1000);
      } else {
        setNotifications([]);
        setUnreadCount(0);
      }
    });

    return () => {
      subscription.unsubscribe();
      if (intervalId) clearInterval(intervalId);
    };
  }, []);

  // Set up real-time subscription for notifications whenever userId changes
  React.useEffect(() => {
    if (!userId) {
      return;
    }

    const channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`
        },
        (payload) => {
          setNotifications(prev => {
            // Check if notification already exists to prevent duplicates
            const exists = prev.some(n => n.id === payload.new.id);
            if (exists) {
              return prev;
            }

            const newNotification = payload.new as Notification;
            
            const metadata = (newNotification.metadata || {}) as { category?: string } | null;
            // Only show toast if it's not a reminder or credit notification
            if (newNotification.type !== 'reminder' && metadata?.category !== 'credit') {
              setShowToast(newNotification);
            }
            
            return [newNotification, ...prev];
          });
          setUnreadCount(prev => prev + 1);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`
        },
        (payload) => {
          setNotifications(prev => {
            const updatedNotifications = prev.map(notif =>
              notif.id === payload.new.id ? payload.new as Notification : notif
            );
            // Recalculate unread count
            const newUnreadCount = updatedNotifications.filter(n => !n.is_read).length;
            setUnreadCount(newUnreadCount);
            return updatedNotifications;
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  return {
    notifications,
    isLoading,
    unreadCount,
    loadNotifications,
    markAsRead,
    markAllAsRead,
    clearReadNotifications,
    addNotification,
    showToast,
    setShowToast
  };
};
