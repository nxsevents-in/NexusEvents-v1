import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/use-toast";
import { Bell, BellOff, Settings, Clock, Calendar, Zap } from "lucide-react";
import { Loader } from "@/components/ui/loader";
import { notificationManager } from "@/utils/notifications";
import { User as UserType } from "@supabase/supabase-js";

interface NotificationSettingsProps {
  user: UserType;
}

const NotificationSettings = ({ user }: NotificationSettingsProps) => {
  const [isSupported, setIsSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [preferences, setPreferences] = useState({
    enabled: true,
    dayBefore: true,
    hourBefore: true,
    fifteenMinBefore: true
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    initializeNotificationSettings();
  }, [user]);

  const initializeNotificationSettings = async () => {
    setIsLoading(true);
    
    try {
      // Check if notifications are supported
      const supported = notificationManager.isNotificationSupported();
      setIsSupported(supported);
      
      if (supported) {
        // Get current permission status
        const currentPermission = notificationManager.getNotificationPermission();
        setPermission(currentPermission);
        
        // Load user preferences
        const userPreferences = await notificationManager.getUserNotificationPreferences(user.id);
        setPreferences(userPreferences);
      }
    } catch (error) {
      console.error('Error initializing notification settings:', error);
      toast({
        title: "Error loading settings",
        description: "Could not load notification preferences.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Check if user is on iOS Safari
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const isSafari = /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent);
  const isIOSSafari = isIOS && isSafari;

  const handleRequestPermission = async () => {
    try {
      const newPermission = await notificationManager.requestPermission();
      setPermission(newPermission);
      
      if (newPermission === 'granted') {
        toast({
          title: "Notifications enabled!",
          description: "You'll now receive event reminders.",
        });
        
        // Schedule reminders for user's events
        await notificationManager.scheduleUserEventReminders(user.id);
      } else if (newPermission === 'denied') {
        toast({
          title: "Notifications blocked",
          description: "Please enable notifications in your browser settings to receive event reminders.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error requesting notification permission:', error);
      toast({
        title: "Error",
        description: "Could not request notification permission.",
        variant: "destructive",
      });
    }
  };

  const handlePreferenceChange = async (key: keyof typeof preferences, value: boolean) => {
    const newPreferences = { ...preferences, [key]: value };
    setPreferences(newPreferences);
    
    // If disabling all notifications, also disable the main toggle
    if (!value && key !== 'enabled') {
      const otherPrefs = Object.entries(newPreferences)
        .filter(([k]) => k !== 'enabled' && k !== key)
        .map(([, v]) => v);
      
      if (!otherPrefs.some(pref => pref)) {
        newPreferences.enabled = false;
      }
    }
    
    // If enabling any specific notification, also enable the main toggle
    if (value && key !== 'enabled') {
      newPreferences.enabled = true;
    }
    
    await savePreferences(newPreferences);
  };

  const savePreferences = async (newPreferences: typeof preferences) => {
    setIsSaving(true);
    
    try {
      await notificationManager.updateNotificationPreferences(user.id, newPreferences);
      
      // Update local state immediately to prevent UI flicker
      setPreferences(newPreferences);
      
      // Re-schedule notifications based on new preferences
      if (newPreferences.enabled && permission === 'granted') {
        await notificationManager.scheduleUserEventReminders(user.id);
      }
      
      toast({
        title: "Settings saved",
        description: "Your notification preferences have been updated.",
      });
    } catch (error) {
      console.error('Error saving notification preferences:', error);
      toast({
        title: "Error saving settings",
        description: "Could not save notification preferences. Please try again.",
        variant: "destructive",
      });
      
      // Revert changes on error
      await initializeNotificationSettings();
    } finally {
      setIsSaving(false);
    }
  };

  const sendTestNotification = async () => {
    try {
      await notificationManager.showNotification('🎉 Test Notification', {
        body: 'This is a test notification from NexusEvents!',
        tag: 'test-notification',
        requireInteraction: false,
        data: {
          eventId: null,
          test: true
        }
      });
      
      toast({
        title: "Test notification sent",
        description: "Check if you received the notification.",
      });
    } catch (error) {
      console.error('Error sending test notification:', error);
      toast({
        title: "Test failed",
        description: "Could not send test notification.",
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-md rounded-2xl shadow-[var(--shadow-elegant)] p-6">
        <div className="flex items-center gap-3 mb-4">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Notifications</h2>
        </div>
        <div className="animate-pulse space-y-4">
          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4"></div>
          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2"></div>
          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-2/3"></div>
        </div>
      </div>
    );
  }

  if (!isSupported) {
    return (
      <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-md rounded-2xl shadow-[var(--shadow-elegant)] p-6">
        <div className="flex items-center gap-3 mb-4">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Notifications</h2>
        </div>
        <div className="text-center py-8">
          <BellOff className="w-12 h-12 text-gray-400 dark:text-gray-500 mx-auto mb-3" />
          <p className="text-gray-600 dark:text-gray-400 mb-2">Notifications not supported</p>
          <p className="text-sm text-gray-500 dark:text-gray-500">
            Your browser doesn't support push notifications or service workers.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-md rounded-2xl shadow-[var(--shadow-elegant)] p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Notifications</h2>
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${
            permission === 'granted' ? 'bg-green-500' : 
            permission === 'denied' ? 'bg-red-500' : 'bg-yellow-500'
          }`}></div>
          <span className="text-sm text-gray-600 dark:text-gray-400">
            {permission === 'granted' ? 'Enabled' : 
             permission === 'denied' ? 'Blocked' : 'Not enabled'}
          </span>
        </div>
      </div>

      <div className="space-y-6">
        {isIOSSafari && (
          <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
            <div className="flex items-start gap-3">
              <BellOff className="w-5 h-5 text-yellow-600 dark:text-yellow-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-medium text-yellow-900 dark:text-yellow-100 mb-2">
                  iOS Safari Limitation
                </p>
                <p className="text-xs text-yellow-700 dark:text-yellow-300 mb-3">
                  iOS Safari doesn't support web notifications. To get event reminders, add this app to your home screen or use a different browser.
                </p>
              </div>
            </div>
          </div>
        )}

        {permission !== 'granted' && !isIOSSafari && (
          <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
            <div className="flex items-start gap-3">
              <Bell className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-2">
                  Enable notifications to get event reminders
                </p>
                <p className="text-xs text-blue-700 dark:text-blue-300 mb-3">
                  Get notified about upcoming events so you never miss out!
                </p>
                <Button
                  onClick={handleRequestPermission}
                  size="sm"
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <Bell className="w-4 h-4 mr-2" />
                  Enable Notifications
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Main toggle */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Settings className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            <div>
              <p className="font-medium text-gray-900 dark:text-gray-100">Event Notifications</p>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Receive reminders for your registered events
              </p>
            </div>
          </div>
          <Switch
            checked={preferences.enabled}
            onCheckedChange={(value) => handlePreferenceChange('enabled', value)}
            disabled={isSaving || permission !== 'granted'}
          />
        </div>

        {preferences.enabled && permission === 'granted' && (
          <>
            <div className="h-px bg-gray-200 dark:bg-gray-700"></div>
            
            {/* Reminder preferences */}
            <div className="space-y-6">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Reminder Types</p>
              
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Calendar className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                  <div>
                    <p className="font-medium text-gray-900 dark:text-gray-100">Day Before</p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">24 hours before event</p>
                  </div>
                </div>
                <Switch
                  checked={preferences.dayBefore}
                  onCheckedChange={(value) => handlePreferenceChange('dayBefore', value)}
                  disabled={isSaving}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Clock className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                  <div>
                    <p className="font-medium text-gray-900 dark:text-gray-100">Hour Before</p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">1 hour before event</p>
                  </div>
                </div>
                <Switch
                  checked={preferences.hourBefore}
                  onCheckedChange={(value) => handlePreferenceChange('hourBefore', value)}
                  disabled={isSaving}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Zap className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                  <div>
                    <p className="font-medium text-gray-900 dark:text-gray-100">15 Minutes Before</p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Just before event starts</p>
                  </div>
                </div>
                <Switch
                  checked={preferences.fifteenMinBefore}
                  onCheckedChange={(value) => handlePreferenceChange('fifteenMinBefore', value)}
                  disabled={isSaving}
                />
              </div>
            </div>

            <div className="h-px bg-gray-200 dark:bg-gray-700"></div>

            {/* Test notification */}
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-gray-900 dark:text-gray-100">Test Notifications</p>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Send a test notification to make sure everything works
                </p>
              </div>
              <Button
                onClick={sendTestNotification}
                variant="outline"
                size="sm"
                disabled={isSaving}
                className="bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/90"
              >
                Send Test
              </Button>
            </div>
          </>
        )}

        {isSaving && (
          <div className="flex items-center justify-center py-4">
                            <Loader size="sm" className="text-blue-600 dark:text-blue-400 mr-3" />
            <span className="text-sm text-gray-600 dark:text-gray-400">Saving preferences...</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default NotificationSettings; 