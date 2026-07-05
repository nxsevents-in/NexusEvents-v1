// Notification utility for browser notifications and event reminders
import { supabase } from "@/integrations/supabase/client";

export interface NotificationData {
  eventId: string;
  eventTitle: string;
  eventDate: string;
  eventLocation?: string;
  reminderType: 'day_before' | 'hour_before' | '15_min_before';
}

export class NotificationManager {
  private static instance: NotificationManager;
  private registrationPromise: Promise<ServiceWorkerRegistration> | null = null;

  private constructor() {}

  public static getInstance(): NotificationManager {
    if (!NotificationManager.instance) {
      NotificationManager.instance = new NotificationManager();
    }
    return NotificationManager.instance;
  }

  // Request notification permission from user
  public async requestPermission(): Promise<NotificationPermission> {
    try {
      // iOS Safari doesn't support web notifications
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const isSafari = /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent);
      
      if (isIOS && isSafari) {
        return 'denied';
      }
      
      if (!('Notification' in window)) {
        return 'denied';
      }

      if (Notification.permission === 'granted') {
        return 'granted';
      }

      if (Notification.permission === 'denied') {
        return 'denied';
      }

      // Request permission
      const permission = await Notification.requestPermission();
      return permission;
    } catch (error) {
      return 'denied';
    }
  }

  // Check if notifications are supported and permitted
  public isNotificationSupported(): boolean {
    try {
      // iOS Safari doesn't support web notifications
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const isSafari = /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent);
      
      if (isIOS && isSafari) {
        return false;
      }
      
      return 'Notification' in window && 'serviceWorker' in navigator;
    } catch (error) {
      return false;
    }
  }

  public getNotificationPermission(): NotificationPermission {
    try {
      // iOS Safari doesn't support web notifications
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const isSafari = /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent);
      
      if (isIOS && isSafari) {
        return 'denied';
      }
      
      if (!('Notification' in window)) {
        return 'denied';
      }
      return Notification.permission;
    } catch (error) {
      return 'denied';
    }
  }

  // Register service worker for background notifications
  public async registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
    try {
      if (!this.isNotificationSupported()) {
        return null;
      }

      if (this.registrationPromise) {
        return this.registrationPromise;
      }

      // Check if service worker registration is allowed by CSP
      try {
        this.registrationPromise = navigator.serviceWorker.register('/sw.js', {
          scope: '/'
        });

        const registration = await this.registrationPromise;
        // Service Worker registered successfully
        return registration;
      } catch (error: any) {
        // Handle CSP errors gracefully
        if (error.message && error.message.includes('Content Security Policy')) {
          console.warn('Service Worker registration blocked by CSP, continuing without background notifications');
          this.registrationPromise = null;
          return null;
        }
        console.error('Service Worker registration failed:', error);
        this.registrationPromise = null;
        return null;
      }
    } catch (error) {
      console.error('Error in registerServiceWorker:', error);
      return null;
    }
  }

  // Show immediate notification
  public async showNotification(
    title: string,
    options: {
      body?: string;
      icon?: string;
      badge?: string;
      tag?: string;
      data?: any;
      actions?: Array<{
        action: string;
        title: string;
        icon?: string;
      }>;
      requireInteraction?: boolean;
      silent?: boolean;
    } = {}
  ): Promise<void> {
    try {
      const permission = await this.requestPermission();
      
      if (permission !== 'granted') {
        return;
      }

      const registration = await this.registerServiceWorker();
      
      if (registration) {
        // Use service worker for persistent notifications
        await registration.showNotification(title, {
          body: options.body,
          icon: options.icon || '/assets/images/branding/favicon.ico?v=2',
          badge: options.badge || '/assets/images/branding/favicon.ico?v=2',
          tag: options.tag,
          data: options.data,
          requireInteraction: options.requireInteraction || false,
          silent: options.silent || false,
          vibrate: [200, 100, 200],
          timestamp: Date.now(),
          ...(options.actions && { actions: options.actions })
        } as any);
      } else {
        // Fallback to regular notification
        if (!('Notification' in window)) {
          return;
        }

        const notification = new Notification(title, {
          body: options.body,
          icon: options.icon || '/assets/images/branding/favicon.ico?v=2',
          tag: options.tag,
          data: options.data,
          requireInteraction: options.requireInteraction || false,
          silent: options.silent || false
        });

        // Handle click event
        notification.onclick = () => {
          window.focus();
          if (options.data?.eventId) {
            window.open(`/event/${options.data.eventId}`, '_blank');
          }
          notification.close();
        };
      }
    } catch (error) {
      console.error('Error showing notification:', error);
      // Don't throw the error to prevent app crashes
    }
  }

  // Schedule event reminder notifications
  public async scheduleEventReminders(
    eventId: string,
    eventTitle: string,
    eventDate: string,
    eventLocation?: string,
    eventImageUrl?: string
  ): Promise<void> {
    try {
      const permission = await this.requestPermission();
      
      if (permission !== 'granted') {
        return;
      }

      const eventDateTime = new Date(eventDate);
      const now = new Date();

      // Use event image or fallback to favicon
      const notificationIcon = eventImageUrl || '/assets/images/branding/favicon.ico?v=2';

      // Calculate reminder times
      const dayBefore = new Date(eventDateTime.getTime() - 24 * 60 * 60 * 1000);
      const hourBefore = new Date(eventDateTime.getTime() - 60 * 60 * 1000);
      const fifteenMinBefore = new Date(eventDateTime.getTime() - 15 * 60 * 1000);

      const reminders = [
        {
          time: dayBefore,
          type: 'day_before' as const,
          title: '📅 Event Tomorrow',
          body: `Don't forget: "${eventTitle}" is tomorrow at ${eventDateTime.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}`
        },
        {
          time: hourBefore,
          type: 'hour_before' as const,
          title: '⏰ Event Starting Soon',
          body: `"${eventTitle}" starts in 1 hour`
        },
        {
          time: fifteenMinBefore,
          type: '15_min_before' as const,
          title: '🚀 Event Starting Now',
          body: `"${eventTitle}" starts in 15 minutes${eventLocation ? ` at ${eventLocation}` : ''}`
        }
      ];

      // Schedule each reminder that's in the future
      let scheduledCount = 0;
      for (const reminder of reminders) {
        if (reminder.time > now) {
          this.scheduleNotification(
            reminder.time,
            reminder.title,
            {
              body: reminder.body,
              icon: notificationIcon,
              tag: `event-${eventId}-${reminder.type}`,
              data: {
                eventId,
                eventTitle,
                eventDate,
                eventLocation,
                reminderType: reminder.type
              },
              requireInteraction: reminder.type === '15_min_before',
              actions: [
                {
                  action: 'view',
                  title: 'View Event'
                },
                {
                  action: 'snooze',
                  title: 'Remind in 5 min'
                },
                {
                  action: 'dismiss',
                  title: 'Dismiss'
                }
              ]
            }
          );
          scheduledCount++;
        }
      }

      // Scheduled ${scheduledCount} reminders for event: ${eventTitle}
    } catch (error) {
      console.error('Error scheduling event reminders:', error);
      // Don't throw the error to prevent app crashes
    }
  }

  // Schedule a notification for a specific time
  private scheduleNotification(
    scheduledTime: Date,
    title: string,
    options: any
  ): void {
    const delay = scheduledTime.getTime() - Date.now();
    
    if (delay <= 0) {
      // If time has passed, show immediately
      this.showNotification(title, options);
      return;
    }

    // Always store in localStorage for persistence
    this.storeScheduledNotification(scheduledTime, title, options);

    // Also use setTimeout for near-term notifications (within 2 hours) for immediate delivery
    if (delay <= 2 * 60 * 60 * 1000) {
      // Timer set for notification in ${Math.round(delay / 1000 / 60)} minutes
      setTimeout(() => {
        this.showNotification(title, options);
      }, delay);
    }
  }

  // Store scheduled notification for later processing
  private storeScheduledNotification(
    scheduledTime: Date,
    title: string,
    options: any
  ): void {
    const stored = JSON.parse(localStorage.getItem('scheduledNotifications') || '[]');
    
    // Remove any existing notification with the same tag to avoid duplicates
    const filteredStored = stored.filter((n: any) => n.options?.tag !== options.tag);
    
    filteredStored.push({
      scheduledTime: scheduledTime.toISOString(),
      title,
      options,
      id: `${Date.now()}-${Math.random()}`
    });
    
    localStorage.setItem('scheduledNotifications', JSON.stringify(filteredStored));

  }

  // Process stored notifications (call this on app startup and periodically)
  public processStoredNotifications(): void {
    const stored = JSON.parse(localStorage.getItem('scheduledNotifications') || '[]');
    const now = new Date();
    const remaining = [];

    for (const notification of stored) {
      const scheduledTime = new Date(notification.scheduledTime);
      const delay = scheduledTime.getTime() - now.getTime();
      
      if (scheduledTime <= now) {
        // Time has passed, show notification immediately
        this.showNotification(notification.title, notification.options);
      } else if (delay <= 2 * 60 * 60 * 1000) {
        // Within 2 hours, schedule with setTimeout for immediate delivery
        setTimeout(() => {
          this.showNotification(notification.title, notification.options);
        }, delay);
        remaining.push(notification); // Keep it stored until it fires
      } else {
        // Keep for later processing
        remaining.push(notification);
      }
    }

    localStorage.setItem('scheduledNotifications', JSON.stringify(remaining));
    
    // Set up periodic checking every 5 minutes
    if (!this.periodicCheckInterval) {
      this.startPeriodicCheck();
    }
  }

  private periodicCheckInterval: NodeJS.Timeout | null = null;

  private startPeriodicCheck(): void {
    // Check every 5 minutes for notifications that need to be scheduled
    this.periodicCheckInterval = setInterval(() => {
      this.processStoredNotifications();
    }, 5 * 60 * 1000);

  }

  // Cancel event reminders
  public cancelEventReminders(eventId: string): void {
    // Remove from localStorage
    const stored = JSON.parse(localStorage.getItem('scheduledNotifications') || '[]');
    const filtered = stored.filter((n: any) => n.options?.data?.eventId !== eventId);
    localStorage.setItem('scheduledNotifications', JSON.stringify(filtered));

  }

  // Get user's notification preferences
  public async getUserNotificationPreferences(userId: string): Promise<{
    enabled: boolean;
    dayBefore: boolean;
    hourBefore: boolean;
    fifteenMinBefore: boolean;
  }> {
    try {
      const { data, error } = await (supabase as any)
        .from('user_notification_preferences')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (error && error.code !== 'PGRST116') { // Not found error
        console.error('Error fetching notification preferences:', error);
      }

      // Default preferences
      return {
        enabled: (data as any)?.enabled ?? true,
        dayBefore: (data as any)?.day_before ?? true,
        hourBefore: (data as any)?.hour_before ?? true,
        fifteenMinBefore: (data as any)?.fifteen_min_before ?? true
      };
    } catch (error) {
      console.error('Error getting notification preferences:', error);
      return {
        enabled: true,
        dayBefore: true,
        hourBefore: true,
        fifteenMinBefore: true
      };
    }
  }

  // Update user's notification preferences
  public async updateNotificationPreferences(
    userId: string,
    preferences: {
      enabled: boolean;
      dayBefore: boolean;
      hourBefore: boolean;
      fifteenMinBefore: boolean;
    }
  ): Promise<void> {
    try {
      // First try to update existing record
      const { data: updateData, error: updateError } = await (supabase as any)
        .from('user_notification_preferences')
        .update({
          enabled: preferences.enabled,
          day_before: preferences.dayBefore,
          hour_before: preferences.hourBefore,
          fifteen_min_before: preferences.fifteenMinBefore,
          updated_at: new Date().toISOString()
        })
        .eq('user_id', userId)
        .select();

      // If no rows were updated (record doesn't exist), insert a new one
      if (!updateError && (!updateData || updateData.length === 0)) {
        const { error: insertError } = await (supabase as any)
          .from('user_notification_preferences')
          .insert({
            user_id: userId,
            enabled: preferences.enabled,
            day_before: preferences.dayBefore,
            hour_before: preferences.hourBefore,
            fifteen_min_before: preferences.fifteenMinBefore,
            updated_at: new Date().toISOString()
          });

        if (insertError) {
          console.error('Error inserting notification preferences:', insertError);
          throw insertError;
        }
      } else if (updateError) {
        console.error('Error updating notification preferences:', updateError);
        throw updateError;
      }
    } catch (error) {
      console.error('Error updating notification preferences:', error);
      throw error;
    }
  }

  // Auto-schedule reminders for user's registered events
  public async scheduleUserEventReminders(userId: string): Promise<void> {
    try {
      const preferences = await this.getUserNotificationPreferences(userId);
      
      if (!preferences.enabled) {
        return;
      }

      // Get user's upcoming events
      const { data: attendees, error } = await supabase
        .from('event_attendees')
        .select(`
          events (
            id,
            title,
            start_date,
            location,
            is_virtual,
            image_url
          )
        `)
        .eq('user_id', userId);

      if (error) {
        console.error('Error fetching user events:', error);
        return;
      }

      const now = new Date();
      
      for (const attendee of attendees || []) {
        const event = (attendee as any).events;
        if (!event || new Date(event.start_date) <= now) continue;

        await this.scheduleEventReminders(
          event.id,
          event.title,
          event.start_date,
          event.is_virtual ? 'Online Event' : event.location,
          event.image_url
        );
      }

      // Scheduled reminders for ${attendees?.length || 0} events
    } catch (error) {
      console.error('Error scheduling user event reminders:', error);
    }
  }
}

// Export singleton instance
export const notificationManager = NotificationManager.getInstance(); 