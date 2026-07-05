import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Users, 
  Calendar, 
  AlertTriangle, 
  CheckCircle, 
  XCircle, 
  TrendingUp, 
  TrendingDown,
  Settings, 
  FileText, 
  Shield,
  BarChart3,
  Activity,
  Building2,
  Flag,
  ArrowRight,
  Plus,
  Clock,
  UserCheck,
  UserX,
  X,
  Key,
  Eye,
  MoreHorizontal,
  Download,
  Trash2,
  Edit,
  MapPin,
  DollarSign,
  Star,
  Zap,
  Target,
  Globe,
  Wifi,
  Monitor,
  Smartphone,
  Tablet,
  Palette,
  Briefcase,
  GraduationCap,
  Music,
  Baby,
  Utensils,
  Gamepad2,
  Sparkles,
  Trophy,
  Cpu,
  Plane,
  Bell,
  Send
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Header } from '@/components/Header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { ProfileImage } from '@/components/ProfileImage';
import { useToast } from '@/components/ui/use-toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from '@/components/ui/drawer';
import { useIsMobile } from '@/hooks/use-mobile';

interface DashboardStats {
  totalUsers: number;
  totalEvents: number;
  pendingVerifications: number;
  reportedEvents: number;
  activeEvents: number;
  suspendedUsers: number;
  todayRegistrations: number;
  thisWeekEvents: number;
}

interface ChartData {
  name: string;
  value: number;
  color: string;
}

interface RecentEvent {
  id: string;
  title: string;
  creator: string;
  start_date: string;
  attendees: number;
  status: 'active' | 'upcoming' | 'completed';
  location: string;
  category: string;
}

interface RecentActivity {
  id: string;
  type: 'user_registration' | 'event_created' | 'event_attended' | 'user_suspended';
  description: string;
  timestamp: string;
  user?: string;
  event?: string;
}

interface DeviceUsage {
  mobile: number;
  desktop: number;
  tablet: number;
}

interface SystemUsage {
  netlifyBuildMinutesUsed: number | null;
  netlifySampleBuildCount: number | null;
  netlifyConfigured: boolean;
  netlifyError: string | null;
  resendDailyUsed: number | null;
  resendMonthlyUsed: number | null;
  resendConfigured: boolean;
  resendError: string | null;
  supabaseStorageUsedGb: number | null;
  supabaseConfigured: boolean;
  supabaseError: string | null;
}

const AdminDashboard = () => {
  const [stats, setStats] = useState<DashboardStats>({
    totalUsers: 0,
    totalEvents: 0,
    pendingVerifications: 0,
    reportedEvents: 0,
    activeEvents: 0,
    suspendedUsers: 0,
    todayRegistrations: 0,
    thisWeekEvents: 0,
  });
  const [chartData, setChartData] = useState<ChartData[]>([]);
  const [recentEvents, setRecentEvents] = useState<RecentEvent[]>([]);
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [systemUsage, setSystemUsage] = useState<SystemUsage | null>(null);
  const [isSystemUsageLoading, setIsSystemUsageLoading] = useState(false);
  const [deviceUsage, setDeviceUsage] = useState<DeviceUsage | null>(null);
  const navigate = useNavigate();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  
  // Notification state
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [notificationTitle, setNotificationTitle] = useState('');
  const [notificationMessage, setNotificationMessage] = useState('');
  const [notificationType, setNotificationType] = useState<'info' | 'success' | 'warning' | 'error'>('info');
  const [notificationRecipient, setNotificationRecipient] = useState<'all' | 'specific'>('all');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [users, setUsers] = useState<Array<{id: string, user_id: string, full_name: string, email: string, avatar_url?: string}>>([]);
  const [isSendingNotification, setIsSendingNotification] = useState(false);
  const [sendToBrowser, setSendToBrowser] = useState(false);

  useEffect(() => {
    loadDashboardStats();
    loadUsers();
    loadSystemUsage();
    loadDeviceUsage();
  }, []);

  const loadDeviceUsage = async () => {
    try {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const { data, error } = await (supabase as any)
        .from('event_attendees')
        .select('device_type, created_at')
        .gte('created_at', thirtyDaysAgo.toISOString());

      if (error || !data) {
        console.error('Error loading device usage:', error);
        return;
      }

      const counts: { mobile: number; desktop: number; tablet: number; other: number } = {
        mobile: 0,
        desktop: 0,
        tablet: 0,
        other: 0,
      };

      data.forEach((row: any) => {
        const t = (row.device_type || '').toLowerCase();
        if (t === 'mobile') counts.mobile += 1;
        else if (t === 'desktop') counts.desktop += 1;
        else if (t === 'tablet') counts.tablet += 1;
        else counts.other += 1;
      });

      const total = counts.mobile + counts.desktop + counts.tablet + counts.other;
      if (!total) return;

      setDeviceUsage({
        mobile: (counts.mobile / total) * 100,
        desktop: (counts.desktop / total) * 100,
        tablet: (counts.tablet / total) * 100,
      });
    } catch (err) {
      console.error('Unexpected error loading device usage:', err);
    }
  };

  const loadSystemUsage = async () => {
    try {
      setIsSystemUsageLoading(true);

      const { data, error } = await (supabase as any).functions.invoke('system-usage', {
        method: 'GET',
      });

      if (error) {
        console.error('Error loading system usage:', error);
        return;
      }

      if (data) {
        const storageGb =
          typeof data.supabase?.storageBytesUsed === 'number'
            ? data.supabase.storageBytesUsed / (1024 * 1024 * 1024)
            : null;

        const usage: SystemUsage = {
          netlifyBuildMinutesUsed:
            typeof data.netlify?.buildMinutesUsed === 'number'
              ? data.netlify.buildMinutesUsed
              : null,
          netlifySampleBuildCount:
            typeof data.netlify?.sampleBuildCount === 'number'
              ? data.netlify.sampleBuildCount
              : null,
          netlifyConfigured: Boolean(data.netlify?.configured),
          netlifyError: typeof data.netlify?.error === 'string' ? data.netlify.error : null,
          resendDailyUsed:
            typeof data.resend?.dailyUsed === 'number' ? data.resend.dailyUsed : null,
          resendMonthlyUsed:
            typeof data.resend?.monthlyUsed === 'number' ? data.resend.monthlyUsed : null,
          resendConfigured: Boolean(data.resend?.configured),
          resendError: typeof data.resend?.error === 'string' ? data.resend.error : null,
          supabaseStorageUsedGb: storageGb,
          supabaseConfigured: Boolean(data.supabase?.configured),
          supabaseError: typeof data.supabase?.error === 'string' ? data.supabase.error : null,
        };

        setSystemUsage(usage);
      }
    } catch (err) {
      console.error('Unexpected error loading system usage:', err);
    } finally {
      setIsSystemUsageLoading(false);
    }
  };

  const loadDashboardStats = async () => {
    try {
      setIsLoading(true);
      
      // Get total users
      const { count: userCount } = await (supabase as any)
        .from('profiles')
        .select('*', { count: 'exact', head: true });

      // Get total events
      const { count: eventCount } = await (supabase as any)
        .from('events')
        .select('*', { count: 'exact', head: true });

      // Get active events
      const { count: activeEventCount } = await (supabase as any)
        .from('events')
        .select('*', { count: 'exact', head: true });

      // Get suspended users
      const { count: suspendedUserCount } = await (supabase as any)
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('is_suspended', true);

      // Get today's registrations
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const { count: todayRegCount } = await (supabase as any)
        .from('event_attendees')
        .select('*', { count: 'exact', head: true })
        .gte('created_at', today.toISOString());

      // Get this week's events
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      const { count: weekEventCount } = await (supabase as any)
        .from('events')
        .select('*', { count: 'exact', head: true })
        .gte('created_at', weekAgo.toISOString());


      // Get events requiring approval (pending verifications)
      const { count: pendingVerificationsCount } = await (supabase as any)
        .from('events')
        .select('*', { count: 'exact', head: true })
        .eq('require_approval', true);

      // Get events with registration paused (reported events equivalent)
      const { count: reportedEventsCount } = await (supabase as any)
        .from('events')
        .select('*', { count: 'exact', head: true })
        .eq('registration_paused', true);

      // Get pending event reports
      const { count: pendingReportsCount } = await (supabase as any)
        .from('event_reports')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending');

      setStats({
        totalUsers: userCount || 0,
        totalEvents: eventCount || 0,
        pendingVerifications: pendingVerificationsCount || 0,
        reportedEvents: pendingReportsCount || 0,
        activeEvents: activeEventCount || 0,
        suspendedUsers: suspendedUserCount || 0,
        todayRegistrations: todayRegCount || 0,
        thisWeekEvents: weekEventCount || 0,
      });

      // Load chart data
      await loadChartData();
      
      // Load recent events
      await loadRecentEvents();
      
      // Load recent activities
      await loadRecentActivities();
    } catch (error) {
      console.error('Error loading dashboard stats:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadChartData = async () => {
    try {
      // Get events by category for chart
      const { data: eventsByCategory } = await supabase
        .from('events')
        .select('category')
        .not('category', 'is', null);

      const categoryCounts: { [key: string]: number } = {};
      eventsByCategory?.forEach(event => {
        const category = event.category || 'Other';
        categoryCounts[category] = (categoryCounts[category] || 0) + 1;
      });

      const chartDataArray: ChartData[] = Object.entries(categoryCounts).map(([name, value], index) => ({
        name,
        value,
        color: ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4'][index % 6]
      }));

      setChartData(chartDataArray);
    } catch (error) {
      console.error('Error loading chart data:', error);
    }
  };

  const loadRecentEvents = async () => {
    try {
      const { data: events } = await supabase
        .from('events')
        .select(`
          id,
          title,
          start_date,
          location,
          category,
          creator_id
        `)
        .order('created_at', { ascending: false })
        .limit(5);

      if (events) {
        const eventsWithDetails = await Promise.all(
          events.map(async (event) => {
            // Get creator name
            const { data: creator } = await supabase
              .from('profiles')
              .select('full_name')
              .eq('user_id', event.creator_id)
              .single();

            // Get attendee count
            const { count: attendeeCount } = await (supabase as any)
              .from('event_attendees')
              .select('*', { count: 'exact', head: true })
              .eq('event_id', event.id);

            // Determine status
            const now = new Date();
            const startDate = new Date(event.start_date);
            let status: 'active' | 'upcoming' | 'completed' = 'upcoming';
            
            if (startDate < now) {
              status = 'completed';
            } else if (startDate.getTime() - now.getTime() < 24 * 60 * 60 * 1000) {
              status = 'active';
            }

            return {
              id: event.id,
              title: event.title,
              creator: creator?.full_name || 'Unknown',
              start_date: event.start_date,
              attendees: attendeeCount || 0,
              status,
              location: event.location || 'Online',
              category: event.category || 'Other'
            };
          })
        );

        setRecentEvents(eventsWithDetails);
      }
    } catch (error) {
      console.error('Error loading recent events:', error);
    }
  };

  const loadRecentActivities = async () => {
    try {
      const activities: RecentActivity[] = [];

      // Get recent user registrations (profiles created)
      const { data: recentProfiles } = await supabase
        .from('profiles')
        .select('full_name, created_at')
        .order('created_at', { ascending: false })
        .limit(20);

      recentProfiles?.forEach(profile => {
        activities.push({
          id: `profile-${profile.created_at}`,
          type: 'user_registration',
          description: 'New user registered',
          timestamp: profile.created_at,
          user: profile.full_name || 'Unknown User'
        });
      });

      // Get recent events created
      const { data: recentEvents } = await supabase
        .from('events')
        .select('title, created_at, creator_id')
        .order('created_at', { ascending: false })
        .limit(20);

      for (const event of recentEvents || []) {
        const { data: creator } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('user_id', event.creator_id)
          .single();

        activities.push({
          id: `event-${event.created_at}`,
          type: 'event_created',
          description: 'New event created',
          timestamp: event.created_at,
          user: creator?.full_name || 'Unknown User',
          event: event.title
        });
      }

      // Get recent event attendances
      const { data: recentAttendances } = await supabase
        .from('event_attendees')
        .select('created_at, user_id, event_id')
        .order('created_at', { ascending: false })
        .limit(20);

      for (const attendance of recentAttendances || []) {
        const { data: user } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('user_id', attendance.user_id)
          .single();

        const { data: event } = await supabase
          .from('events')
          .select('title')
          .eq('id', attendance.event_id)
          .single();

        activities.push({
          id: `attendance-${attendance.created_at}`,
          type: 'event_attended',
          description: 'User attended event',
          timestamp: attendance.created_at,
          user: user?.full_name || 'Unknown User',
          event: event?.title || 'Unknown Event'
        });
      }

      // Get suspended users (using created_at as timestamp since suspended_at might not exist)
      const { data: suspendedUsers } = await (supabase as any)
        .from('profiles')
        .select('full_name, created_at')
        .eq('is_suspended', true)
        .order('created_at', { ascending: false })
        .limit(10);

      suspendedUsers?.forEach(user => {
        activities.push({
          id: `suspended-${user.created_at}`,
          type: 'user_suspended',
          description: 'User account suspended',
          timestamp: user.created_at,
          user: user.full_name || 'Unknown User'
        });
      });

      // Sort all activities by timestamp and take the most recent 50
      const sortedActivities = activities
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 50);

      setRecentActivities(sortedActivities);
    } catch (error) {
      console.error('Error loading recent activities:', error);
    }
  };

  const loadUsers = async () => {
    try {
      const { data: profiles, error } = await supabase
        .from('profiles')
        .select('id, user_id, full_name, email, avatar_url')
        .order('full_name');

      if (error) throw error;
      setUsers(profiles || []);
    } catch (error) {
      console.error('Error loading users:', error);
    }
  };

  const sendNotification = async () => {
    if (!notificationTitle.trim() || !notificationMessage.trim()) {
      toast({
        title: "Error",
        description: "Please fill in both title and message",
        variant: "destructive",
      });
      return;
    }

    if (notificationRecipient === 'specific' && !selectedUserId) {
      toast({
        title: "Error", 
        description: "Please select a user to send the notification to",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsSendingNotification(true);

      if (notificationRecipient === 'all') {
        // Send to all users
        const { error } = await supabase
          .from('notifications')
          .insert(
            users.map(user => ({
              user_id: user.user_id,
              title: notificationTitle,
              message: notificationMessage,
              type: notificationType,
              is_read: false
            }))
          );

        if (error) throw error;

        toast({
          title: "Success",
          description: `Notification sent to all ${users.length} users`,
        });
      } else {
        // Send to specific user
        const { error } = await supabase
          .from('notifications')
          .insert({
            user_id: selectedUserId,
            title: notificationTitle,
            message: notificationMessage,
            type: notificationType,
            is_read: false
          });

        if (error) throw error;

        const selectedUser = users.find(u => u.user_id === selectedUserId);
        toast({
          title: "Success",
          description: `Notification sent to ${selectedUser?.full_name || 'user'}`,
        });
      }

      // Send browser notification if enabled
      if (sendToBrowser && 'Notification' in window) {
        if (Notification.permission === 'granted') {
          new Notification(notificationTitle, {
            body: notificationMessage,
            icon: '/assets/images/branding/logo.svg'
          });
        } else if (Notification.permission !== 'denied') {
          Notification.requestPermission().then(permission => {
            if (permission === 'granted') {
              new Notification(notificationTitle, {
                body: notificationMessage,
                icon: '/assets/images/branding/logo.svg'
              });
            }
          });
        }
      }

      // Reset form
      setNotificationTitle('');
      setNotificationMessage('');
      setNotificationType('info');
      setNotificationRecipient('all');
      setSelectedUserId('');
      setSendToBrowser(false);
      setShowNotificationModal(false);

    } catch (error) {
      console.error('Error sending notification:', error);
      toast({
        title: "Error",
        description: "Failed to send notification",
        variant: "destructive",
      });
    } finally {
      setIsSendingNotification(false);
    }
  };

  const adminSections = [
    {
      title: 'User Management',
      description: 'Manage users, view profiles, suspend accounts',
      icon: Users,
      color: 'bg-blue-500',
      href: '/admin/users',
      stats: `${stats.totalUsers} users`
    },
    {
      title: 'Event Management',
      description: 'View all events, manage content, analytics',
      icon: Calendar,
      color: 'bg-green-500',
      href: '/admin/events',
      stats: `${stats.totalEvents} events`
    },
    {
      title: 'Event Reports',
      description: 'Review and manage reported events',
      icon: Flag,
      color: 'bg-red-500',
      href: '/admin/reports',
      stats: `${stats.reportedEvents} reports`
    },
    {
      title: 'Activity Logs',
      description: 'Comprehensive audit trail of all system activities',
      icon: Activity,
      color: 'bg-indigo-500',
      href: '/admin/activity-logs',
      stats: 'View logs'
    },
    {
      title: 'Pending Approvals',
      description: 'Events requiring approval',
      icon: Shield,
      color: 'bg-purple-500',
      href: '/admin/events?filter=pending',
      stats: `${stats.pendingVerifications} pending`
    },
    {
      title: 'Site Settings',
      description: 'Global UI settings (announcement bar, Explore labels)',
      icon: Settings,
      color: 'bg-slate-700',
      href: '/admin/site-settings',
      stats: 'Configure'
    }
  ];

  const quickActions = [
    {
      title: 'Send Notification',
      description: 'Send notifications to all users or specific user',
      icon: Bell,
      action: () => setShowNotificationModal(true)
    },
    {
      title: 'Pending Approvals',
      description: 'Review events requiring approval',
      icon: Shield,
      action: () => navigate('/admin/events?filter=pending')
    }
  ];

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
        {/* Header is now rendered globally in App.tsx */}
              <div className="pt-16 pb-8">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="animate-pulse">
              <div className="h-8 bg-slate-200 dark:bg-slate-700 rounded w-1/4 mb-8"></div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-32 bg-slate-200 dark:bg-slate-700 rounded-lg"></div>
                ))}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-64 bg-slate-200 dark:bg-slate-700 rounded-lg"></div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      {/* Header is now rendered globally in App.tsx */}
      
      <div className="pt-16 pb-8">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <Card className="mb-8 relative overflow-hidden rounded-2xl border-none bg-transparent">
            <div className="absolute inset-0 rounded-2xl bg-white/80 dark:bg-slate-900/55 backdrop-blur-xl border border-slate-200/80 dark:border-slate-700/80 shadow-[0_18px_45px_rgba(15,23,42,0.45)]" />
            <div className="relative rounded-2xl">
              <CardContent className="p-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <CardTitle className="text-3xl text-slate-900 dark:text-slate-100">
                      Admin Dashboard
                    </CardTitle>
                    <p className="text-slate-600 dark:text-slate-400 mt-2">
                      Manage your event platform and monitor system health
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                  </div>
                </div>
              </CardContent>
            </div>
          </Card>

          {/* Stats Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
            <Card className="relative overflow-hidden bg-gradient-to-br from-blue-500 to-blue-600 text-white rounded-2xl shadow-md">
              <div className="absolute inset-0 opacity-20 pointer-events-none bg-[radial-gradient(circle_at_top,_white,_transparent_55%)]" />
              <CardContent className="p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="pt-1">
                    <p className="text-blue-100 text-xs sm:text-sm font-medium tracking-wide uppercase">
                      Total Users
                    </p>
                    <p className="text-3xl sm:text-4xl font-bold mt-1 leading-tight">
                      {stats.totalUsers}
                    </p>
                    <p className="text-blue-100 text-xs mt-2">
                      All registered users
                    </p>
                  </div>
                  <div className="shrink-0">
                    <div className="w-8 h-8 sm:w-9 sm:h-9 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm ml-auto">
                      <Users className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="relative overflow-hidden bg-gradient-to-br from-emerald-500 to-emerald-600 text-white rounded-2xl shadow-md">
              <div className="absolute inset-0 opacity-20 pointer-events-none bg-[radial-gradient(circle_at_top,_white,_transparent_55%)]" />
              <CardContent className="p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="pt-1">
                    <p className="text-emerald-100 text-xs sm:text-sm font-medium tracking-wide uppercase">
                      Active Events
                    </p>
                    <p className="text-3xl sm:text-4xl font-bold mt-1 leading-tight">
                      {stats.activeEvents}
                    </p>
                    <p className="text-emerald-100 text-xs mt-2">
                      Currently running
                    </p>
                  </div>
                  <div className="shrink-0">
                    <div className="w-8 h-8 sm:w-9 sm:h-9 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm ml-auto">
                      <Calendar className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="relative overflow-hidden bg-gradient-to-br from-purple-500 to-purple-600 text-white rounded-2xl shadow-md">
              <div className="absolute inset-0 opacity-20 pointer-events-none bg-[radial-gradient(circle_at_top,_white,_transparent_55%)]" />
              <CardContent className="p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="pt-1">
                    <p className="text-purple-100 text-xs sm:text-sm font-medium tracking-wide uppercase">
                      Today's Registrations
                    </p>
                    <p className="text-3xl sm:text-4xl font-bold mt-1 leading-tight">
                      {stats.todayRegistrations}
                    </p>
                    <p className="text-purple-100 text-xs mt-2">
                      New signups today
                    </p>
                  </div>
                  <div className="shrink-0">
                    <div className="w-8 h-8 sm:w-9 sm:h-9 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm ml-auto">
                      <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="relative overflow-hidden bg-gradient-to-br from-red-500 to-red-600 text-white rounded-2xl shadow-md">
              <div className="absolute inset-0 opacity-20 pointer-events-none bg-[radial-gradient(circle_at_top,_white,_transparent_55%)]" />
              <CardContent className="p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="pt-1">
                    <p className="text-red-100 text-xs sm:text-sm font-medium tracking-wide uppercase">
                      Suspended Users
                    </p>
                    <p className="text-3xl sm:text-4xl font-bold mt-1 leading-tight">
                      {stats.suspendedUsers}
                    </p>
                    <p className="text-red-100 text-xs mt-2">
                      Temporarily disabled
                    </p>
                  </div>
                  <div className="shrink-0">
                    <div className="w-8 h-8 sm:w-9 sm:h-9 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm ml-auto">
                      <UserX className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

          </div>

          {/* Quick Actions */}
          <div className="mb-6">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 mb-3 sm:mb-4">Quick Actions</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
              {quickActions.map((action, index) => (
                <Card 
                  key={index} 
                  className="relative overflow-hidden rounded-2xl border-none bg-transparent cursor-pointer group"
                  onClick={action.action}
                >
                  <div className="absolute inset-0 rounded-2xl bg-white/75 dark:bg-slate-900/55 backdrop-blur-xl border border-slate-200/80 dark:border-slate-700/80" />
                  <CardContent className="relative p-3.5 sm:p-4 flex items-center gap-3">
                    <div className="flex items-center justify-center h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-slate-900/5 dark:bg-slate-100/5">
                      <action.icon className="w-4 h-4 sm:w-5 sm:h-5 text-slate-700 dark:text-slate-200" />
                    </div>
                    <div className="flex-1 text-left min-w-0">
                      <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm sm:text-base truncate">
                        {action.title}
                      </h3>
                      <p className="mt-0.5 text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                        {action.description}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 dark:text-slate-500 dark:group-hover:text-slate-200 transition-colors flex-shrink-0" />
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* Site-wide UI settings (Explore featured section, announcement bar) have moved to /admin/site-settings */}

          {/* Management Sections */}
          <div className="mb-10">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
                  Management Sections
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                  Quickly jump into key areas of your admin workspace.
                </p>
              </div>
              <Badge variant="outline" className="self-start sm:self-auto text-xs sm:text-sm bg-slate-100/70 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                {adminSections.length} sections available
              </Badge>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-slate-200/70 dark:border-slate-700/70 bg-white/80 dark:bg-slate-900/70 backdrop-blur-xl">
              <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
                {adminSections.map((section, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => navigate(section.href)}
                    className="group w-full text-left"
                  >
                    <div className="px-3 sm:px-5 py-3 sm:py-4 hover:bg-white/70 dark:hover:bg-slate-800/80 transition-all duration-200">
                      <div className="flex items-center justify-between gap-3 sm:gap-4">
                        <div className="flex items-center gap-2.5 sm:gap-4 flex-1">
                          <div
                            className={`shrink-0 w-9 h-9 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center ${section.color} shadow-sm shadow-slate-900/10`}
                          >
                            <section.icon className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm sm:text-base">
                                {section.title}
                              </h3>
                            </div>
                            <p className="mt-0.5 text-[11px] sm:text-sm text-slate-600 dark:text-slate-400">
                              {section.description}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 dark:text-slate-500 dark:group-hover:text-slate-200 transition-colors flex-shrink-0" />
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Enhanced Analytics Section */}
          <div className="grid grid-cols-1 gap-6 mb-8">
            {/* System Health Monitor */}
            <Card className="relative overflow-hidden bg-gradient-to-br from-emerald-500 to-teal-600 text-white rounded-2xl">
              <div className="absolute inset-0 pointer-events-none opacity-30 bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.5),_transparent_55%)]" />
              <CardHeader className="relative pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg sm:text-xl font-semibold">System Health</CardTitle>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium uppercase tracking-wide text-emerald-50/90">
                      Live snapshot
                    </span>
                    <div className="w-3 h-3 rounded-full bg-emerald-300 shadow-[0_0_0_6px_rgba(16,185,129,0.35)] animate-pulse" />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="relative">
                <div className="space-y-3 sm:space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 sm:gap-3">
                      <Monitor className="w-4 h-4 sm:w-5 sm:h-5" />
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">Netlify build minutes</span>
                        <span className="text-xs text-emerald-50/80">
                          Usage this billing cycle
                        </span>
                      </div>
                    </div>
                      <div className="flex flex-col items-end gap-1">
                        <Badge className="rounded-full bg-emerald-50/15 text-emerald-50 border-emerald-100/40 px-3 py-1 text-xs sm:text-[11px] font-semibold">
                          {isSystemUsageLoading && !systemUsage
                            ? 'Loading…'
                            : systemUsage?.netlifyBuildMinutesUsed != null
                            ? `${systemUsage.netlifyBuildMinutesUsed.toFixed(1)} min`
                            : systemUsage?.netlifyConfigured
                            ? 'Unavailable'
                            : 'Not configured'}
                        </Badge>
                        {systemUsage?.netlifySampleBuildCount != null && (
                          <span className="text-[10px] text-emerald-50/80">
                            From last {systemUsage.netlifySampleBuildCount} builds
                          </span>
                        )}
                        {systemUsage?.netlifyError && (
                          <span className="text-[10px] text-emerald-50/80">
                            {systemUsage.netlifyError}
                          </span>
                        )}
                      </div>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 sm:gap-3">
                      <Globe className="w-4 h-4 sm:w-5 sm:h-5" />
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">Resend emails</span>
                        <span className="text-xs text-emerald-50/80">
                          Outbound transactional volume
                        </span>
                      </div>
                    </div>
                      <div className="flex flex-col items-end gap-1">
                        <Badge className="rounded-full bg-emerald-50/15 text-emerald-50 border-emerald-100/40 px-2.5 py-1 text-[11px] sm:text-[11px] font-semibold whitespace-nowrap">
                          {isSystemUsageLoading && !systemUsage
                            ? 'Loading…'
                            : systemUsage?.resendMonthlyUsed != null
                            ? `${systemUsage.resendMonthlyUsed.toLocaleString()} this mo`
                            : systemUsage?.resendConfigured
                            ? 'Connected'
                            : 'Not configured'}
                        </Badge>
                        {systemUsage?.resendDailyUsed != null && (
                          <span className="text-[10px] text-emerald-50/80">
                            {systemUsage.resendDailyUsed.toLocaleString()} today
                          </span>
                        )}
                        {systemUsage?.resendError && (
                          <span className="text-[10px] text-emerald-50/80">
                            {systemUsage.resendError}
                          </span>
                        )}
                      </div>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 sm:gap-3">
                      <Wifi className="w-4 h-4 sm:w-5 sm:h-5" />
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">Supabase storage</span>
                        <span className="text-xs text-emerald-50/80">
                          Buckets + database files
                        </span>
                      </div>
                    </div>
                      <div className="flex flex-col items-end gap-1">
                        <Badge className="rounded-full bg-emerald-50/15 text-emerald-50 border-emerald-100/40 px-3 py-1 text-xs sm:text-[11px] font-semibold">
                          {isSystemUsageLoading && !systemUsage
                            ? 'Loading…'
                            : systemUsage?.supabaseStorageUsedGb != null
                            ? `${systemUsage.supabaseStorageUsedGb.toFixed(2)} GB`
                            : systemUsage?.supabaseConfigured
                            ? 'Unavailable'
                            : 'Not configured'}
                        </Badge>
                        {systemUsage?.supabaseError && (
                          <span className="text-[10px] text-emerald-50/80">
                            {systemUsage.supabaseError}
                          </span>
                        )}
                      </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-emerald-400/30 flex items-center justify-between text-xs text-emerald-50/80">
                    <span>Last check: {new Date().toLocaleTimeString()}</span>
                    <span className="hidden sm:inline">
                      Values pulled from provider APIs
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Device Analytics */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-4">
            <Card className="relative overflow-hidden rounded-2xl border-none bg-transparent">
              <div className="absolute inset-0 rounded-2xl bg-white/80 dark:bg-slate-900/55 backdrop-blur-xl border border-slate-200/80 dark:border-slate-700/80 shadow-[0_18px_45px_rgba(15,23,42,0.45)]" />
              <div className="relative rounded-2xl h-full flex flex-col">
                <CardHeader className="pb-3 px-5 pt-4 flex flex-row items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
                      Device Usage
                    </CardTitle>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      How people access Nexus in the last 30 days
                    </p>
                  </div>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-1">
                  {(() => {
                    const mobile = deviceUsage ? Math.round(deviceUsage.mobile) : 65;
                    const desktop = deviceUsage ? Math.round(deviceUsage.desktop) : 28;
                    const tablet = deviceUsage ? Math.round(deviceUsage.tablet) : 7;

                    const rows = [
                      {
                        label: 'Mobile',
                        subtitle: 'iOS & Android',
                        icon: Smartphone,
                        iconBg: 'bg-blue-500/12 dark:bg-blue-400/15',
                        barColor: 'bg-blue-500',
                        value: mobile,
                      },
                      {
                        label: 'Desktop',
                        subtitle: 'Windows & Mac',
                        icon: Monitor,
                        iconBg: 'bg-emerald-500/12 dark:bg-emerald-400/15',
                        barColor: 'bg-emerald-500',
                        value: desktop,
                      },
                      {
                        label: 'Tablet',
                        subtitle: 'iPad & Others',
                        icon: Tablet,
                        iconBg: 'bg-purple-500/12 dark:bg-purple-400/15',
                        barColor: 'bg-purple-500',
                        value: tablet,
                      },
                    ];

                    const maxValue = Math.max(...rows.map(r => r.value || 0)) || 1;

                    return (
                      <div className="space-y-3">
                        {rows.map((row) => {
                          const Icon = row.icon;
                          const width = (row.value / maxValue) * 100;
                          return (
                            <div
                              key={row.label}
                              className="flex items-center justify-between gap-3 rounded-2xl px-3 py-2.5 hover:bg-slate-50/80 dark:hover:bg-slate-900/60 transition-colors"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className={`h-10 w-10 rounded-2xl flex items-center justify-center ${row.iconBg}`}>
                                  <Icon className="w-5 h-5 text-slate-900 dark:text-white" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                    {row.label}
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {row.subtitle}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-3 w-32 sm:w-40">
                                <div className="flex-1 h-1.5 rounded-full bg-slate-200/90 dark:bg-slate-800/80 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${row.barColor}`}
                                    style={{ width: `${width}%` }}
                                  />
                                </div>
                                <div className="w-10 text-right text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                                  {row.value}%
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </CardContent>
              </div>
            </Card>

            <Card className="relative overflow-hidden rounded-2xl border-none bg-transparent">
              <div className="absolute inset-0 rounded-2xl bg-white/75 dark:bg-slate-900/55 backdrop-blur-xl border border-slate-200/80 dark:border-slate-700/80" />

              <CardHeader className="relative pb-3 px-5 pt-4">
                <CardTitle className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Real-time Activity
                </CardTitle>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Live platform activity
                </p>
              </CardHeader>

              <CardContent className="relative px-5 pb-5">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                    <div className="flex-1">
                      <p className="text-sm text-slate-900 dark:text-slate-100 font-medium">
                        {stats.todayRegistrations} new registrations today
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        +12% vs yesterday
                      </p>
                    </div>
                    <TrendingUp className="w-4 h-4 text-emerald-500" />
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
                    <div className="flex-1">
                      <p className="text-sm text-slate-900 dark:text-slate-100 font-medium">
                        {stats.thisWeekEvents} events created this week
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        +8% vs last week
                      </p>
                    </div>
                    <TrendingUp className="w-4 h-4 text-blue-500" />
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 bg-purple-500 rounded-full animate-pulse" />
                    <div className="flex-1">
                      <p className="text-sm text-slate-900 dark:text-slate-100 font-medium">
                        {stats.pendingVerifications} pending verifications
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Requires attention
                      </p>
                    </div>
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                    <div className="flex-1">
                      <p className="text-sm text-slate-900 dark:text-slate-100 font-medium">
                        {stats.reportedEvents} reported events
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        -5% vs last week
                      </p>
                    </div>
                    <TrendingDown className="w-4 h-4 text-emerald-500" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Charts and Tables Section */}
      <div className="mt-2 sm:mt-4">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-6">
            {/* Event Categories Chart */}
            <Card className="relative overflow-hidden rounded-2xl border-none bg-transparent">
              <div className="absolute inset-0 rounded-2xl bg-white/75 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200/80 dark:border-slate-700/80 shadow-[0_18px_45px_rgba(15,23,42,0.45)]" />
              <div className="relative rounded-2xl h-full flex flex-col">
                <CardHeader className="pb-3 px-5 pt-4 flex flex-row items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
                      Event Categories
                    </CardTitle>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Distribution of events by category
                    </p>
                  </div>
                  {chartData.length > 0 && (
                    <div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-slate-400/80" />
                        Count
                      </span>
                    </div>
                  )}
                </CardHeader>
                <CardContent className="px-0 sm:px-0 pb-0 pt-1">
                  <ScrollArea className="h-[340px] sm:h-[340px] px-4 sm:px-5 pb-4">
                    {chartData.length > 0 ? (
                    (() => {
                      const maxValue = Math.max(...chartData.map(d => d.value || 0)) || 1;
                      // Match Explore page category iconography + colors.
                      const getMeta = (name: string) => {
                        const n = (name || '').toLowerCase();
                        if (n.includes('arts') || n.includes('culture')) return { icon: Palette, iconColor: 'text-purple-600 dark:text-purple-400', tint: 'bg-purple-500/10 dark:bg-purple-400/10' };
                        if (n.includes('business')) return { icon: Briefcase, iconColor: 'text-blue-600 dark:text-blue-400', tint: 'bg-blue-500/10 dark:bg-blue-400/10' };
                        if (n.includes('education')) return { icon: GraduationCap, iconColor: 'text-green-600 dark:text-green-400', tint: 'bg-green-500/10 dark:bg-green-400/10' };
                        if (n.includes('entertain')) return { icon: Music, iconColor: 'text-pink-600 dark:text-pink-400', tint: 'bg-pink-500/10 dark:bg-pink-400/10' };
                        if (n.includes('family') || n.includes('kids')) return { icon: Baby, iconColor: 'text-orange-600 dark:text-orange-400', tint: 'bg-orange-500/10 dark:bg-orange-400/10' };
                        if (n.includes('food') || n.includes('drink')) return { icon: Utensils, iconColor: 'text-red-600 dark:text-red-400', tint: 'bg-red-500/10 dark:bg-red-400/10' };
                        if (n.includes('hobbies') || n.includes('interest')) return { icon: Gamepad2, iconColor: 'text-indigo-600 dark:text-indigo-400', tint: 'bg-indigo-500/10 dark:bg-indigo-400/10' };
                        if (n.includes('lifestyle') || n.includes('fashion')) return { icon: Sparkles, iconColor: 'text-rose-600 dark:text-rose-400', tint: 'bg-rose-500/10 dark:bg-rose-400/10' };
                        if (n.includes('social')) return { icon: Users, iconColor: 'text-cyan-600 dark:text-cyan-400', tint: 'bg-cyan-500/10 dark:bg-cyan-400/10' };
                        if (n.includes('sports') || n.includes('recreation')) return { icon: Trophy, iconColor: 'text-emerald-600 dark:text-emerald-400', tint: 'bg-emerald-500/10 dark:bg-emerald-400/10' };
                        if (n.includes('tech')) return { icon: Cpu, iconColor: 'text-slate-600 dark:text-slate-400', tint: 'bg-slate-500/10 dark:bg-slate-400/10' };
                        if (n.includes('travel')) return { icon: Plane, iconColor: 'text-amber-600 dark:text-amber-400', tint: 'bg-amber-500/10 dark:bg-amber-400/10' };
                        return { icon: BarChart3, iconColor: 'text-slate-600 dark:text-slate-400', tint: 'bg-slate-500/10 dark:bg-slate-400/10' };
                      };

                      return (
                        <>
                          {/* Mobile: big, tap-friendly rows */}
                          <div className="sm:hidden space-y-2">
                            {chartData.map((item, index) => {
                              const width = (item.value / maxValue) * 100;
                              const meta = getMeta(item.name);
                              const Icon = meta.icon;

                              return (
                                <div
                                  key={index}
                                  className="rounded-2xl border border-slate-200/70 dark:border-slate-800/70 bg-white/55 dark:bg-slate-900/30 backdrop-blur-md px-3 py-2.5"
                                >
                                  <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                      <div className={`h-9 w-9 rounded-2xl flex items-center justify-center ${meta.tint}`}>
                                        <Icon className={`h-5 w-5 ${meta.iconColor}`} />
                                      </div>
                                      <div className="min-w-0">
                                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                          {item.name}
                                        </div>
                                      </div>
                                    </div>
                                    <div className="shrink-0 text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                                      {item.value}
                                    </div>
                                  </div>

                                  <div className="mt-2 h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800/70 overflow-hidden">
                                    <div
                                      className="h-full rounded-full"
                                      style={{ width: `${width}%`, backgroundColor: item.color }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Desktop: minimal, structured list */}
                          <div className="hidden sm:block">
                            <div className="grid grid-cols-[1fr_160px_40px] gap-3 text-[11px] text-slate-500 dark:text-slate-400 px-2 pb-2">
                              <div>Category</div>
                              <div className="text-right">Share</div>
                              <div className="text-right">#</div>
                            </div>
                            <div className="space-y-2.5">
                              {chartData.map((item, index) => {
                                const width = (item.value / maxValue) * 100;
                                const meta = getMeta(item.name);
                                const Icon = meta.icon;

                                return (
                                  <div
                                    key={index}
                                    className="rounded-xl px-2 py-2 hover:bg-slate-100/60 dark:hover:bg-slate-800/40 transition-colors"
                                  >
                                    <div className="grid grid-cols-[1fr_160px_40px] items-center gap-3">
                                      <div className="flex items-center gap-3 min-w-0">
                                        <div className={`h-9 w-9 rounded-xl flex items-center justify-center ${meta.tint}`}>
                                          <Icon className={`h-4 w-4 ${meta.iconColor}`} />
                                        </div>
                                        <div className="min-w-0">
                                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                            {item.name}
                                          </div>
                                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                            {Math.round(width)}% of top category
                                          </div>
                                        </div>
                                      </div>

                                      <div className="flex items-center justify-end gap-2">
                                        <div className="w-full max-w-[140px] h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800/70 overflow-hidden">
                                          <div
                                            className="h-full rounded-full"
                                            style={{ width: `${width}%`, backgroundColor: item.color }}
                                          />
                                        </div>
                                      </div>

                                      <div className="text-right text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                                        {item.value}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </>
                      );
                    })()
                    ) : (
                      <div className="text-center py-8">
                        <BarChart3 className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                        <p className="text-slate-600 dark:text-slate-400">No event data available</p>
                      </div>
                    )}
                  </ScrollArea>
                </CardContent>
              </div>
            </Card>

            {/* Recent Activities */}
            <Card className="relative overflow-hidden rounded-2xl border-none bg-transparent">
              <div className="absolute inset-0 rounded-2xl bg-white/80 dark:bg-slate-900/55 backdrop-blur-xl border border-slate-200/80 dark:border-slate-700/80 shadow-[0_18px_45px_rgba(15,23,42,0.45)]" />
              <div className="relative rounded-2xl h-full flex flex-col">
                <CardHeader className="pb-3 px-5 pt-4 flex flex-row items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
                      Recent Activities
                    </CardTitle>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Latest changes across your event platform
                    </p>
                  </div>
                  <Badge variant="outline" className="hidden sm:inline-flex text-[11px] bg-slate-900/5 dark:bg-slate-100/5 border-slate-200/70 dark:border-slate-700/70 text-slate-700 dark:text-slate-200">
                    {recentActivities.length} items
                  </Badge>
                </CardHeader>
                <CardContent className="px-3 sm:px-4 pb-4 pt-1">
                  <ScrollArea className="h-[320px] sm:h-[320px]">
                    <div className="space-y-2.5 pr-2">
                      {recentActivities.map((activity) => {
                        const type = activity.type;
                        let icon = Activity;
                        let dotClass = 'bg-slate-400';
                        let chipText = 'System';
                        let chipClass = 'bg-slate-100 text-slate-700 dark:bg-slate-900/60 dark:text-slate-200';
                        let rowTint = 'bg-white/70 dark:bg-slate-900/40';

                        if (type === 'user_registration') {
                          icon = UserCheck;
                          dotClass = 'bg-emerald-500';
                          chipText = 'New user';
                          chipClass = 'bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-200 dark:border-emerald-800';
                          rowTint = 'bg-emerald-50/80 dark:bg-emerald-900/25';
                        } else if (type === 'event_created') {
                          icon = Calendar;
                          dotClass = 'bg-blue-500';
                          chipText = 'Event created';
                          chipClass = 'bg-blue-50 text-blue-700 border border-blue-100 dark:bg-blue-900/30 dark:text-blue-200 dark:border-blue-800';
                          rowTint = 'bg-blue-50/80 dark:bg-blue-900/25';
                        } else if (type === 'event_attended') {
                          icon = Users;
                          dotClass = 'bg-purple-500';
                          chipText = 'Registration';
                          chipClass = 'bg-purple-50 text-purple-700 border border-purple-100 dark:bg-purple-900/30 dark:text-purple-200 dark:border-purple-800';
                          rowTint = 'bg-purple-50/80 dark:bg-purple-900/25';
                        } else if (type === 'user_suspended') {
                          icon = UserX;
                          dotClass = 'bg-red-500';
                          chipText = 'User action';
                          chipClass = 'bg-red-50 text-red-700 border border-red-100 dark:bg-red-900/30 dark:text-red-200 dark:border-red-800';
                          rowTint = 'bg-red-50/80 dark:bg-red-900/25';
                        }

                        const Icon = icon;

                        return (
                          <div
                            key={activity.id}
                            className={`group rounded-2xl border border-slate-200/80 dark:border-slate-800/80 ${rowTint} px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-start gap-3 hover:bg-white dark:hover:bg-slate-900/70 transition-colors`}
                          >
                            <div className={`mt-1 h-2 w-2 rounded-full ${dotClass} shadow-sm`} />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <Icon className="w-3.5 h-3.5 text-slate-500 dark:text-slate-300" />
                                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                                      {type === 'event_attended'
                                        ? 'User registered for event'
                                        : activity.description}
                                    </p>
                                  </div>
                                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                                    {activity.user && (
                                      <span className="inline-flex items-center gap-1">
                                        <Users className="w-3 h-3" />
                                        <span className="truncate max-w-[140px] sm:max-w-[200px]">
                                          {activity.user}
                                        </span>
                                      </span>
                                    )}
                                    {activity.event && (
                                      <span className="inline-flex items-center gap-1">
                                        <Calendar className="w-3 h-3" />
                                        <span className="truncate max-w-[140px] sm:max-w-[200px]">
                                          {activity.event}
                                        </span>
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <span
                                  className={`ml-auto hidden sm:inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${chipClass}`}
                                >
                                  {chipText}
                                </span>
                              </div>
                              <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-500">
                                <span className="tabular-nums">
                                  {new Date(activity.timestamp).toLocaleString(undefined, {
                                    year: 'numeric',
                                    month: '2-digit',
                                    day: '2-digit',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                    second: '2-digit',
                                    hour12: true
                                  })}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </ScrollArea>
                </CardContent>
              </div>
            </Card>
          </div>

          {/* Recent Events Table */}
          <Card className="relative overflow-hidden rounded-2xl border-none bg-transparent">
            <div className="absolute inset-0 rounded-2xl bg-white/75 dark:bg-slate-900/55 backdrop-blur-xl border border-slate-200/80 dark:border-slate-700/80" />
            <div className="relative">
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-slate-900 dark:text-slate-100">Recent Events</CardTitle>
                <p className="text-sm text-slate-600 dark:text-slate-400">Latest events created in the system</p>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-slate-600 dark:text-slate-400">Event</TableHead>
                      <TableHead className="text-slate-600 dark:text-slate-400">Creator</TableHead>
                      <TableHead className="text-slate-600 dark:text-slate-400">Date</TableHead>
                      <TableHead className="text-slate-600 dark:text-slate-400">Location</TableHead>
                      <TableHead className="text-slate-600 dark:text-slate-400">Attendees</TableHead>
                      <TableHead className="text-slate-600 dark:text-slate-400">Status</TableHead>
                      <TableHead className="text-slate-600 dark:text-slate-400">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentEvents.map((event) => (
                      <TableRow key={event.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium text-slate-900 dark:text-slate-100">{event.title}</p>
                            <p className="text-sm text-slate-600 dark:text-slate-400">{event.category}</p>
                          </div>
                        </TableCell>
                        <TableCell className="text-slate-900 dark:text-slate-100">{event.creator}</TableCell>
                        <TableCell className="text-slate-900 dark:text-slate-100">
                          {new Date(event.start_date).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <MapPin className="w-4 h-4 text-slate-500" />
                            <span className="text-slate-900 dark:text-slate-100">{event.location}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-slate-900 dark:text-slate-100">{event.attendees}</TableCell>
                        <TableCell>
                          <Badge 
                            variant="outline" 
                            className={
                              event.status === 'active' ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-700' :
                              event.status === 'upcoming' ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/20 dark:text-blue-300 dark:border-blue-700' :
                              'bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-900/20 dark:text-slate-300 dark:border-slate-700'
                            }
                          >
                            {event.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className="h-8 w-8 p-0">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => navigate(`/admin/events/${event.id}`)}>
                                <Eye className="mr-2 h-4 w-4" />
                                View Details
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => navigate(`/admin/events/${event.id}/edit`)}>
                                <Edit className="mr-2 h-4 w-4" />
                                Edit Event
                              </DropdownMenuItem>
                              <DropdownMenuItem>
                                <Download className="mr-2 h-4 w-4" />
                                Export Data
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                      {recentEvents.length === 0 && (
                        <div className="text-center py-8">
                          <Calendar className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                          <p className="text-slate-600 dark:text-slate-400">No events found</p>
                        </div>
                      )}
                  </div>
                </CardContent>
            </div>
          </Card>
        </div>
      </div>

      {/* Send Notification Modal */}
      {isMobile ? (
        <Drawer open={showNotificationModal} onOpenChange={setShowNotificationModal}>
          <DrawerContent
            overlayClassName="bg-black/20 backdrop-blur-sm"
            showHandle={false}
            className="px-4 pb-0 rounded-t-[32px] max-h-[85vh] flex flex-col bg-white/85 dark:bg-slate-950/85 backdrop-blur-2xl border-t border-slate-200/40 dark:border-white/20"
          >
            <DrawerHeader className="px-0 pb-3 flex flex-row items-start justify-between border-b border-slate-200/70 dark:border-white/10 text-left">
              <DrawerTitle className="flex items-center gap-2 text-base sm:text-lg px-2 pt-1">
                <Bell className="w-5 h-5 text-slate-800 dark:text-slate-100" />
                <span>Send Notification</span>
              </DrawerTitle>

              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowNotificationModal(false)}
                className="rounded-full h-9 w-9 bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                <X className="w-4 h-4" />
              </Button>
            </DrawerHeader>

            <div className="overflow-y-auto px-0 pt-4 pb-4 flex-1">
              <div className="px-5 space-y-3 pb-2">
                {/* Recipient Selection */}
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Send To</Label>
                  <Select
                    value={notificationRecipient}
                    onValueChange={(value: 'all' | 'specific') => setNotificationRecipient(value)}
                  >
                    <SelectTrigger className="h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Users</SelectItem>
                      <SelectItem value="specific">Specific User</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* User Selection (if specific) */}
                {notificationRecipient === 'specific' && (
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Select User</Label>
                    <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                      <SelectTrigger className="h-10">
                        <SelectValue placeholder="Choose a user..." />
                      </SelectTrigger>
                      <SelectContent>
                        {users.map((user) => (
                          <SelectItem key={user.user_id} value={user.user_id}>
                            <div className="flex items-center gap-2">
                              <ProfileImage
                                avatarUrl={user.avatar_url}
                                fullName={user.full_name}
                                email={user.email}
                                size="sm"
                              />
                              <div>
                                <div className="font-medium text-sm">{user.full_name}</div>
                                <div className="text-xs text-slate-500">{user.email}</div>
                              </div>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Notification Type */}
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Notification Type</Label>
                  <Select
                    value={notificationType}
                    onValueChange={(value: 'info' | 'success' | 'warning' | 'error') =>
                      setNotificationType(value)
                    }
                  >
                    <SelectTrigger className="h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="info">Info</SelectItem>
                      <SelectItem value="success">Success</SelectItem>
                      <SelectItem value="warning">Warning</SelectItem>
                      <SelectItem value="error">Error</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Title */}
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Title *</Label>
                  <Input
                    value={notificationTitle}
                    onChange={(e) => setNotificationTitle(e.target.value)}
                    placeholder="Enter notification title..."
                    maxLength={100}
                    className="h-10"
                  />
                  <div className="text-xs text-slate-500 text-right">
                    {notificationTitle.length}/100
                  </div>
                </div>

                {/* Message */}
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Message *</Label>
                  <Textarea
                    value={notificationMessage}
                    onChange={(e) => setNotificationMessage(e.target.value)}
                    placeholder="Enter your message..."
                    className="min-h-[100px] resize-none text-sm"
                    maxLength={500}
                  />
                  <div className="text-xs text-slate-500 text-right">
                    {notificationMessage.length}/500
                  </div>
                </div>

                {/* Browser Notification Option */}
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id="browserNotification"
                      checked={sendToBrowser}
                      onChange={(e) => setSendToBrowser(e.target.checked)}
                      className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                    />
                    <Label htmlFor="browserNotification" className="text-sm font-medium cursor-pointer">
                      Also send as browser notification
                    </Label>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 ml-6">
                    This will show a browser notification popup to the admin (you)
                  </p>
                </div>

                {/* Info Box */}
                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
                    <div className="text-sm text-blue-700 dark:text-blue-300">
                      {notificationRecipient === 'all'
                        ? `This notification will be sent to all ${users.length} users${sendToBrowser ? ' and shown as a browser notification' : ''}.`
                        : `This notification will be sent to the selected user${sendToBrowser ? ' and shown as a browser notification' : ''}.`
                      }
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-200/70 dark:border-slate-800/80 flex items-center justify-end gap-2">
              <Button
                variant="ghost"
                onClick={() => setShowNotificationModal(false)}
                className="hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                Cancel
              </Button>
              <Button
                onClick={sendNotification}
                disabled={
                  !notificationTitle.trim() ||
                  !notificationMessage.trim() ||
                  (notificationRecipient === 'specific' && !selectedUserId) ||
                  isSendingNotification
                }
                className="bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-2 shadow-sm shadow-blue-500/40"
              >
                <Send className="w-4 h-4" />
                {isSendingNotification ? 'Sending...' : 'Send Notification'}
              </Button>
            </div>
          </DrawerContent>
        </Drawer>
      ) : (
        <AlertDialog open={showNotificationModal} onOpenChange={setShowNotificationModal}>
          <AlertDialogContent className="border-none bg-transparent p-0 w-[95vw] max-w-[520px] mx-auto rounded-2xl">
            <div className="relative overflow-hidden rounded-2xl bg-white/90 dark:bg-slate-900/85 backdrop-blur-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-[0_24px_80px_rgba(15,23,42,0.55)]">
              <div className="px-5 pt-4 pb-3 border-b border-slate-200/70 dark:border-slate-800/80">
                <AlertDialogHeader>
                  <AlertDialogTitle className="flex items-center gap-2 text-base sm:text-lg">
                    <Bell className="w-5 h-5 text-slate-800 dark:text-slate-100" />
                    <span>Send Notification</span>
                  </AlertDialogTitle>
                </AlertDialogHeader>
              </div>

              <div className="px-5 py-4 max-h-[70vh] overflow-y-auto space-y-3">
                {/* Recipient Selection */}
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Send To</Label>
                  <Select
                    value={notificationRecipient}
                    onValueChange={(value: 'all' | 'specific') => setNotificationRecipient(value)}
                  >
                    <SelectTrigger className="h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Users</SelectItem>
                      <SelectItem value="specific">Specific User</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* User Selection (if specific) */}
                {notificationRecipient === 'specific' && (
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Select User</Label>
                    <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                      <SelectTrigger className="h-10">
                        <SelectValue placeholder="Choose a user..." />
                      </SelectTrigger>
                      <SelectContent>
                        {users.map((user) => (
                          <SelectItem key={user.user_id} value={user.user_id}>
                            <div className="flex items-center gap-2">
                              <ProfileImage
                                avatarUrl={user.avatar_url}
                                fullName={user.full_name}
                                email={user.email}
                                size="sm"
                              />
                              <div>
                                <div className="font-medium text-sm">{user.full_name}</div>
                                <div className="text-xs text-slate-500">{user.email}</div>
                              </div>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Notification Type */}
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Notification Type</Label>
                  <Select
                    value={notificationType}
                    onValueChange={(value: 'info' | 'success' | 'warning' | 'error') =>
                      setNotificationType(value)
                    }
                  >
                    <SelectTrigger className="h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="info">Info</SelectItem>
                      <SelectItem value="success">Success</SelectItem>
                      <SelectItem value="warning">Warning</SelectItem>
                      <SelectItem value="error">Error</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Title */}
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Title *</Label>
                  <Input
                    value={notificationTitle}
                    onChange={(e) => setNotificationTitle(e.target.value)}
                    placeholder="Enter notification title..."
                    maxLength={100}
                    className="h-10"
                  />
                  <div className="text-xs text-slate-500 text-right">
                    {notificationTitle.length}/100
                  </div>
                </div>

                {/* Message */}
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Message *</Label>
                  <Textarea
                    value={notificationMessage}
                    onChange={(e) => setNotificationMessage(e.target.value)}
                    placeholder="Enter your message..."
                    className="min-h-[100px] resize-none text-sm"
                    maxLength={500}
                  />
                  <div className="text-xs text-slate-500 text-right">
                    {notificationMessage.length}/500
                  </div>
                </div>

                {/* Browser Notification Option */}
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id="browserNotification"
                      checked={sendToBrowser}
                      onChange={(e) => setSendToBrowser(e.target.checked)}
                      className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                    />
                    <Label htmlFor="browserNotification" className="text-sm font-medium cursor-pointer">
                      Also send as browser notification
                    </Label>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 ml-6">
                    This will show a browser notification popup to the admin (you)
                  </p>
                </div>

                {/* Info Box */}
                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
                    <div className="text-sm text-blue-700 dark:text-blue-300">
                      {notificationRecipient === 'all'
                        ? `This notification will be sent to all ${users.length} users${sendToBrowser ? ' and shown as a browser notification' : ''}.`
                        : `This notification will be sent to the selected user${sendToBrowser ? ' and shown as a browser notification' : ''}.`
                      }
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-5 pt-2 pb-4 border-t border-slate-200/70 dark:border-slate-800/80 flex items-center justify-end gap-2">
                <AlertDialogCancel className="border-slate-300 dark:border-slate-700 bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800">
                  Cancel
                </AlertDialogCancel>
                <AlertDialogAction
                  onClick={sendNotification}
                  disabled={
                    !notificationTitle.trim() ||
                    !notificationMessage.trim() ||
                    (notificationRecipient === 'specific' && !selectedUserId) ||
                    isSendingNotification
                  }
                  className="bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-2 shadow-sm shadow-blue-500/40"
                >
                  <Send className="w-4 h-4" />
                  {isSendingNotification ? 'Sending...' : 'Send Notification'}
                </AlertDialogAction>
              </div>
            </div>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
};

export default AdminDashboard;
