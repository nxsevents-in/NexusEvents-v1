// Service Worker for NexusEvents notifications
const CACHE_NAME = 'nexus-events-notifications-v1';

// Install event
self.addEventListener('install', (event) => {
  console.log('Service Worker installing...');
  self.skipWaiting();
});

// Activate event
self.addEventListener('activate', (event) => {
  console.log('Service Worker activating...');
  event.waitUntil(self.clients.claim());
});

// Handle notification click events
self.addEventListener('notificationclick', (event) => {
  console.log('Notification clicked:', event);
  
  const notification = event.notification;
  const action = event.action;
  const data = notification.data;
  
  notification.close();
  
  // Handle different actions
  if (action === 'view' || !action) {
    // Open event details page
    const eventUrl = data?.eventId ? `/event/${data.eventId}` : '/explore';
    
    event.waitUntil(
      clients.matchAll({ type: 'window' }).then((clientList) => {
        // Try to focus existing window with the URL
        for (const client of clientList) {
          if (client.url.includes(eventUrl) && 'focus' in client) {
            return client.focus();
          }
        }
        
        // If no existing window, open new one
        if (clients.openWindow) {
          return clients.openWindow(eventUrl);
        }
      })
    );
  } else if (action === 'snooze') {
    // Schedule a new notification in 5 minutes
    if (data?.eventId && data?.eventTitle) {
      setTimeout(() => {
        self.registration.showNotification('🔔 Reminder: Event Starting Soon', {
          body: `"${data.eventTitle}" is starting now!`,
          icon: '/assets/images/branding/logo.svg',
          badge: '/assets/images/branding/logo.svg',
          tag: `event-${data.eventId}-snooze`,
          data: data,
          requireInteraction: true,
          actions: [
            {
              action: 'view',
              title: 'View Event'
            },
            {
              action: 'dismiss',
              title: 'Dismiss'
            }
          ]
        });
      }, 5 * 60 * 1000); // 5 minutes
    }
  } else if (action === 'dismiss') {
    // Just close the notification (already done above)
    console.log('Notification dismissed');
  }
});

// Handle notification close events
self.addEventListener('notificationclose', (event) => {
  console.log('Notification closed:', event);
  
  // Optional: Track notification close events
  const notification = event.notification;
  const data = notification.data;
  
  if (data?.eventId) {
    console.log(`Notification closed for event: ${data.eventId}`);
  }
});

// Handle background sync for notification scheduling
self.addEventListener('sync', (event) => {
  console.log('Background sync triggered:', event.tag);
  
  if (event.tag === 'schedule-notifications') {
    event.waitUntil(processScheduledNotifications());
  }
});

// Function to process scheduled notifications
async function processScheduledNotifications() {
  try {
    // This would typically fetch from IndexedDB or communicate with the main thread
    console.log('Processing scheduled notifications...');
    
    // For now, we'll rely on the main thread to handle scheduling
    // In a more advanced implementation, we could store notification schedules
    // in IndexedDB and process them here
    
  } catch (error) {
    console.error('Error processing scheduled notifications:', error);
  }
}

// Handle messages from the main thread
self.addEventListener('message', (event) => {
  console.log('Service Worker received message:', event.data);
  
  const { type, payload } = event.data;
  
  switch (type) {
    case 'SCHEDULE_NOTIFICATION':
      // Handle notification scheduling from main thread
      handleNotificationScheduling(payload);
      break;
      
    case 'CANCEL_NOTIFICATIONS':
      // Cancel notifications for a specific event
      handleNotificationCancellation(payload);
      break;
      
    default:
      console.log('Unknown message type:', type);
  }
});

// Handle notification scheduling
function handleNotificationScheduling(payload) {
  const { eventId, eventTitle, eventDate, reminderType } = payload;
  
  console.log(`Scheduling ${reminderType} reminder for event: ${eventTitle}`);
  
  // In a production app, you might store this in IndexedDB
  // and use the Background Sync API to ensure delivery
}

// Handle notification cancellation
function handleNotificationCancellation(payload) {
  const { eventId } = payload;
  
  console.log(`Cancelling notifications for event: ${eventId}`);
  
  // Get all notifications and close ones matching the event
  self.registration.getNotifications().then((notifications) => {
    notifications.forEach((notification) => {
      if (notification.data?.eventId === eventId) {
        notification.close();
      }
    });
  });
} 