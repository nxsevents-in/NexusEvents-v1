import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { 
  Users, 
  Search, 
  Filter, 
  MoreHorizontal, 
  Eye, 
  Calendar as CalendarIcon,
  Mail,
  Shield,
  ArrowLeft,
  Download,
  RefreshCw,
  AlertTriangle,
  Plus,
  Clock,
  Trash2,
  Key,
  XCircle,
  User as UserIcon,
  TrendingUp,
  LineChart as LineChartIcon,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  Phone,
  Globe,
  CalendarDays,
  Layers,
  Settings,
  ArrowUpRight,
  Check,
  MoreVertical,
  Briefcase,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Header } from '@/components/Header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ProfileImage } from '@/components/ProfileImage';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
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
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from "@/lib/utils";
import { Area, AreaChart, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis, YAxis, CartesianGrid } from 'recharts';
import { 
  Tooltip as UITooltip, 
  TooltipContent, 
  TooltipProvider, 
  TooltipTrigger 
} from "@/components/ui/tooltip";
import { Day, DayProps } from 'react-day-picker';
import { motion, AnimatePresence } from 'framer-motion';
import { format, subDays, isWithinInterval, startOfDay, endOfDay } from 'date-fns';


interface User {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  avatar_url?: string;
  role: string;
  is_suspended: boolean;
  suspended_reason?: string;
  suspended_at?: string;
  created_at: string;
  events_created: number;
  events_attended: number;
  last_sign_in_at?: string;
  auth_provider?: string;
  last_event_attended?: string;
}


const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/50 dark:border-slate-800/50 p-3 rounded-xl shadow-2xl ring-1 ring-black/5 dark:ring-white/5">
        <p className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-bold mb-1">{label}</p>
        <p className="text-sm font-bold text-blue-600 dark:text-blue-400">
          {payload[0].value.toLocaleString()} Users
        </p>
      </div>
    );
  }
  return null;
};
const UserDetailsContent = ({ 
  user, 
  onClose, 
  onSuspend, 
  onUnsuspend, 
  onViewEvents, 
  onRoleChange 
}: { 
  user: User, 
  onClose: () => void, 
  onSuspend: () => void,
  onUnsuspend: () => void,
  onViewEvents: () => void,
  onRoleChange: (uid: string, role: string) => void
}) => {
  const totalActivity = (user.events_created || 0) + (user.events_attended || 0);
  const engagementRate = totalActivity > 0 ? Math.min(Math.round(((user.events_attended + (user.events_created * 3)) / (totalActivity + 5)) * 100), 100) : 0;

  return (
    <div className="space-y-3 pt-1 pb-2">
      {/* Basic Identity Info */}
      <div className="flex items-center gap-4 px-2">
         <ProfileImage
          avatarUrl={user.avatar_url}
          fullName={user.full_name}
          email={user.email}
          size="lg"
          className="rounded-full border border-slate-200"
        />
        <div className="min-w-0">
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 leading-tight">
            {user.full_name}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 break-all">{user.email}</p>
        </div>
      </div>

      <Separator className="opacity-40" />

      {/* Simplified Details List - Optimized for Spacing */}
      <div className="px-2 space-y-3">
        <div className="space-y-1">
          <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">User ID</div>
          <div className="text-xs font-medium text-slate-700 dark:text-slate-300 break-all leading-relaxed">{user.user_id}</div>
        </div>
        
        <div className="grid grid-cols-2 gap-y-3 gap-x-6">
          <div className="space-y-1">
            <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Identity</div>
            <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {user.auth_provider?.toLowerCase() === 'google' ? 'Google' : 'Email'}
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Joined Date</div>
            <div className="text-xs font-medium text-slate-700 dark:text-slate-300">{format(new Date(user.created_at), 'MMM d, yyyy')}</div>
          </div>
          <div className="space-y-1 col-span-2">
            <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Last Sign In</div>
            <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {user.last_sign_in_at ? format(new Date(user.last_sign_in_at), 'MMM d, h:mm a | yyyy') : 'N/A'}
            </div>
          </div>
        </div>
      </div>

      <Separator className="opacity-40" />

      {/* Simplified Management Toggles - Enhanced Spacing */}
      <div className="space-y-3 px-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Shield className="w-4 h-4 text-slate-400" />
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">Administrative Access</span>
          </div>
          <Switch 
            checked={user.role === 'admin'} 
            onCheckedChange={(checked) => onRoleChange?.(user.id, checked ? 'admin' : 'user')}
          />
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
             <AlertTriangle className={cn("w-4 h-4", user.is_suspended ? "text-red-500" : "text-slate-400")} />
             <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">Suspend Account</span>
          </div>
          <Switch 
            checked={user.is_suspended} 
            onCheckedChange={(checked) => checked ? onSuspend?.() : onUnsuspend?.()}
          />
        </div>
      </div>

      {/* Simplified Footer Interface - Balanced Padding */}
      <div className="flex items-center justify-between pt-4 px-2">
         <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Status:</span>
            <Badge variant="outline" className={cn(
              "px-2 py-0.5 rounded-full text-[10px] font-bold border-none",
              user.is_suspended ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600"
            )}>
              {user.is_suspended ? 'Suspended' : 'Active'}
            </Badge>
         </div>
         
         <Button 
           variant="outline"
           size="sm"
           onClick={onViewEvents}
           className="h-8 px-3 rounded-lg text-[10px] font-bold gap-2 border-slate-200 dark:border-slate-800 text-slate-600 hover:text-slate-900"
         >
           <RefreshCw className="w-3 h-3" />
           View Activity
         </Button>
      </div>
    </div>
  );
};

const AdminUsers = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | 'user' | 'admin'>('all');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [showUserDetailsModal, setShowUserDetailsModal] = useState(false);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [showSuspendDialog, setShowSuspendDialog] = useState(false);
  const [showUnsuspendDialog, setShowUnsuspendDialog] = useState(false);
  const [suspendReason, setSuspendReason] = useState('');
  const [activeTab, setActiveTab] = useState('users');
  const { toast } = useToast();
  const isMobile = useIsMobile();

  // Sort State
  const [sortConfig, setSortConfig] = useState<{ key: keyof User; direction: 'asc' | 'desc' } | null>({
    key: 'created_at',
    direction: 'desc'
  });


  // Chart Date Range Filter State
  const [chartRange, setChartRange] = useState<'7d'|'30d'|'90d'|'365d'|'all'|'custom'>('30d');
  const [customRange, setCustomRange] = useState<{ from: Date; to: Date }>({
    from: subDays(new Date(), 7),
    to: new Date()
  });
  const [showCustomPicker, setShowCustomPicker] = useState(false);

  
  // Computed chart data
  const chartData = React.useMemo(() => {
    if (!users.length) return [];
    
    const sortedUsers = [...users].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    
    const grouped = sortedUsers.reduce((acc: any, user: User) => {
      // Use short month format
      const dateStr = new Date(user.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const fullDate = new Date(user.created_at).toDateString(); // For sorting/comparing
      
      const key = `${fullDate}|${dateStr}`;
      if (!acc[key]) acc[key] = 0;
      acc[key]++;
      return acc;
    }, {});
    
    let runningTotal = 0;
    const fullData = Object.keys(grouped).map(key => {
      const [fullDate, displayDate] = key.split('|');
      runningTotal += grouped[key];
      return {
        timestamp: new Date(fullDate).getTime(),
        date: displayDate,
        totalUsers: runningTotal,
        newUsers: grouped[key]
      };
    });
    
    if (chartRange === 'all') return fullData;
    
    let startDate: number;
    if (chartRange === 'custom') {
      startDate = startOfDay(customRange.from).getTime();
      const endDate = endOfDay(customRange.to).getTime();
      return fullData.filter(d => d.timestamp >= startDate && d.timestamp <= endDate);
    } else {
      const days = parseInt(chartRange);
      startDate = subDays(new Date(), days).getTime();
      return fullData.filter(d => d.timestamp >= startDate);
    }
  }, [users, chartRange, customRange]);



  useEffect(() => {
    // Check URL parameters for tab
    const urlParams = new URLSearchParams(window.location.search);
    const tabParam = urlParams.get('tab');
    
    // Initialize search from URL parameters
    const searchFromUrl = searchParams.get('search');
    if (searchFromUrl) {
      setSearchQuery(searchFromUrl);
    }
    
    loadUsers();
  }, []);

  useEffect(() => {
    processUsers();
  }, [users, searchQuery, statusFilter, roleFilter, sortConfig]);


  const loadUsers = async () => {
    try {
      setIsLoading(true);
      
      // Get all users with their profiles
      const { data: profiles, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Get event counts for each user
      const usersWithStats = await Promise.all(
        profiles.map(async (profile) => {
          // Get events created by user
          const { count: eventsCreated } = await supabase
            .from('events')
            .select('*', { count: 'exact', head: true })
            .eq('creator_id', profile.user_id)
            .is('deleted_at', null);

          // Get events attended by user
          const { data: attendance, count: eventsAttended } = await supabase
            .from('event_attendees')
            .select('event_id, events(title), created_at', { count: 'exact' })
            .eq('user_id', profile.user_id)
            .order('created_at', { ascending: false })
            .limit(1);

          return {
            id: profile.id,
            user_id: profile.user_id,
            full_name: profile.full_name || 'Unknown User',
            email: profile.email || '',
            avatar_url: profile.avatar_url,
            role: (profile as any).is_admin ? 'admin' : 'user',
            is_suspended: (profile as any).is_suspended || false,
            suspended_reason: (profile as any).suspended_reason,
            suspended_at: (profile as any).suspended_at,
            created_at: profile.created_at,
            events_created: eventsCreated || 0,
            events_attended: eventsAttended || 0,
            last_sign_in_at: (profile as any).last_sign_in_at || profile.updated_at,
            auth_provider: (profile as any).auth_provider || 'Email',
            last_event_attended: (attendance?.[0]?.events as any)?.title
          };
        })
      );

      setUsers(usersWithStats);
    } catch (error) {
      console.error('Error loading users:', error);
    } finally {
      setIsLoading(false);
    }
  };



  const processUsers = () => {
    let result = [...users];

    // Search filter
    if (searchQuery) {
      result = result.filter(user =>
        user.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        user.email.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Status filter
    if (statusFilter !== 'all') {
      result = result.filter(user =>
        statusFilter === 'suspended' ? user.is_suspended : !user.is_suspended
      );
    }

    // Role filter
    if (roleFilter !== 'all') {
      result = result.filter(user => user.role === roleFilter);
    }

    // Sorting
    if (sortConfig) {
      result.sort((a, b) => {
        const aValue = a[sortConfig.key];
        const bValue = b[sortConfig.key];

        if (aValue === undefined || bValue === undefined) return 0;

        if (aValue < bValue) {
          return sortConfig.direction === 'asc' ? -1 : 1;
        }
        if (aValue > bValue) {
          return sortConfig.direction === 'asc' ? 1 : -1;
        }
        return 0;
      });
    }

    setFilteredUsers(result);
  };

  const handleSort = (key: keyof User) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const getSortIcon = (key: keyof User) => {
    if (!sortConfig || sortConfig.key !== key) {
      return <ChevronsUpDown className="w-3.5 h-3.5 ml-1 opacity-50" />;
    }
    return sortConfig.direction === 'asc' 
      ? <ChevronUp className="w-3.5 h-3.5 ml-1 text-blue-500" />
      : <ChevronDown className="w-3.5 h-3.5 ml-1 text-blue-500" />;
  };


  const handleSuspendUser = async () => {
    if (!selectedUser || !suspendReason.trim()) return;

    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          is_suspended: true,
          suspended_reason: suspendReason,
          suspended_at: new Date().toISOString()
        } as any)
        .eq('user_id', selectedUser.user_id);

      if (error) throw error;

      // Update local state
      setUsers(users.map(user =>
        user.user_id === selectedUser.user_id
          ? {
              ...user,
              is_suspended: true,
              suspended_reason: suspendReason,
              suspended_at: new Date().toISOString()
            }
          : user
      ));

      setShowSuspendDialog(false);
      setSelectedUser(null);
      setSuspendReason('');
    } catch (error) {
      console.error('Error suspending user:', error);
    }
  };

  const handleUnsuspendUser = async () => {
    if (!selectedUser) return;

    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          is_suspended: false,
          suspended_reason: null,
          suspended_at: null
        } as any)
        .eq('user_id', selectedUser.user_id);

      if (error) throw error;

      // Update local state
      setUsers(users.map(user =>
        user.user_id === selectedUser.user_id
          ? {
              ...user,
              is_suspended: false,
              suspended_reason: undefined,
              suspended_at: undefined
            }
          : user
      ));

      setShowUnsuspendDialog(false);
      setSelectedUser(null);
    } catch (error) {
      console.error('Error unsuspending user:', error);
    }
  };

  const handleRoleChange = async (userId: string, currentRole: string) => {
    const newRole = currentRole === 'admin' ? 'user' : 'admin';
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ is_admin: newRole === 'admin' } as any)
        .eq('user_id', userId);

      if (error) throw error;

      setUsers(users.map(u => 
        u.user_id === userId ? { ...u, role: newRole } : u
      ));
      
      toast({
        title: "Access Level Updated",
        description: `${users.find(u => u.user_id === userId)?.full_name} is now an ${newRole}.`
      });
    } catch (error) {
      console.error('Error changing role:', error);
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: "Could not update administrative privileges."
      });
    }
  };

  const exportUsers = () => {
    const csvContent = [
      ['Name', 'Email', 'Role', 'Status', 'Events Created', 'Events Attended', 'Joined Date'],
      ...filteredUsers.map(user => [
        user.full_name,
        user.email,
        user.role,
        user.is_suspended ? 'Suspended' : 'Active',
        user.events_created.toString(),
        user.events_attended.toString(),
        new Date(user.created_at).toLocaleDateString()
      ])
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `users-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
        {/* Header is now rendered globally in App.tsx */}
        <div className="pt-16 pb-8">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="animate-pulse">
              <div className="h-8 bg-slate-200 dark:bg-slate-700 rounded w-1/4 mb-8"></div>
              <div className="h-12 bg-slate-200 dark:bg-slate-700 rounded mb-6"></div>
              <div className="space-y-4">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="h-20 bg-slate-200 dark:bg-slate-700 rounded-lg"></div>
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
          {/* Back Button */}
          <div className="mb-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/admin')}
              className="text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-transparent p-0 flex items-center gap-2 transition-all font-medium"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Dashboard
            </Button>
          </div>

          {/* Header */}
          <Card className="mb-8 relative overflow-hidden rounded-2xl border-none bg-transparent shadow-none">
            <div className="absolute inset-0 rounded-2xl bg-white/80 dark:bg-slate-900/55 backdrop-blur-xl border border-slate-200/80 dark:border-slate-700/80 shadow-[0_18px_45px_rgba(15,23,42,0.45)]" />
            <div className="relative rounded-2xl">
              <CardContent className="p-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <CardTitle className="text-3xl text-slate-900 dark:text-slate-100">
                      User Management
                    </CardTitle>
                    <p className="text-slate-600 dark:text-slate-400 mt-2">
                      Manage user accounts, view profiles, and handle suspensions
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={exportUsers}
                      className="h-10 px-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 hover:text-slate-950 dark:hover:text-white transition-all font-bold text-xs shadow-sm flex items-center gap-2"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={loadUsers}
                      className="h-10 px-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 hover:text-slate-950 dark:hover:text-white transition-all font-bold text-xs shadow-sm flex items-center gap-2"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Refresh
                    </Button>
                  </div>
                </div>
              </CardContent>
            </div>
          </Card>

          {/* User Growth Chart */}
          <Card className="mb-8 relative overflow-hidden rounded-2xl border-none bg-transparent shadow-none">
            <div className="absolute inset-0 rounded-2xl bg-white/75 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200/80 dark:border-slate-700/80 shadow-[0_18px_45px_rgba(15,23,42,0.45)]" />
            <div className="relative rounded-2xl h-full flex flex-col">
              <CardHeader className="pb-3 px-5 pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <LineChartIcon className="w-5 h-5 text-blue-500" />
                    User Growth
                  </CardTitle>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    Cumulative platform users over time
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 bg-slate-100/50 dark:bg-slate-800/50 p-1 rounded-xl border border-slate-200/50 dark:border-slate-700/50 relative min-w-fit">
                    {(['7d', '30d', '90d', '365d', 'all'] as const).map(range => (
                      <button
                        key={range}
                        onClick={() => setChartRange(range)}
                        className={`relative px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors z-10 ${
                          chartRange === range 
                            ? 'text-slate-900 dark:text-slate-100' 
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {chartRange === range && (
                          <motion.div
                            layoutId="activeRange"
                            className="absolute inset-0 bg-white dark:bg-slate-700 shadow-sm rounded-lg"
                            transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                          />
                        )}
                        <span className="relative z-10">
                          {range === 'all' ? 'All' : range.toUpperCase()}
                        </span>
                      </button>
                    ))}
                  </div>

                  <Popover>
                    <PopoverTrigger asChild>
                      <button
                        onClick={() => setChartRange('custom')}
                        className={`p-2.5 rounded-xl border transition-all ${
                          chartRange === 'custom'
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'bg-slate-100/50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                        title="Custom Range"
                      >
                        <CalendarIcon className="w-4 h-4" />
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border-slate-200/80 dark:border-slate-800/80 shadow-[0_20px_50px_rgba(0,0,0,0.2)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.5)] rounded-2xl" align="end">
                      <Calendar
                        initialFocus
                        mode="range"
                        defaultMonth={customRange.from}
                        selected={{
                          from: customRange.from,
                          to: customRange.to
                        }}
                        onSelect={(range: any) => {
                          if (range?.from && range?.to) {
                            setCustomRange({ from: range.from, to: range.to });
                          } else if (range?.from) {
                            setCustomRange({ from: range.from, to: range.from });
                          }
                        }}
                        numberOfMonths={1}
                        disabled={(date) => date > new Date()}
                        className="p-3 border-none"
                        components={{
                          IconLeft: () => <ChevronLeft className="h-4 w-4" />,
                          IconRight: () => <ChevronRight className="h-4 w-4" />,
                          Day: (props: DayProps) => {
                            const isFuture = props.date > new Date();
                            if (isFuture) {
                              return (
                                <TooltipProvider delayDuration={0}>
                                  <UITooltip>
                                    <TooltipTrigger asChild>
                                      <div className="w-full h-full flex items-center justify-center">
                                        <Day {...props} />
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" sideOffset={8} className="text-[10px] font-bold py-1 px-2 whitespace-nowrap">
                                      Future dates are disabled
                                    </TooltipContent>
                                  </UITooltip>
                                </TooltipProvider>
                              );
                            }
                            return <Day {...props} />;
                          }
                        }}
                      />

                    </PopoverContent>

                  </Popover>
                </div>
              </CardHeader>


              <CardContent className="px-5 pb-5 pt-2">
                <div className="h-[300px] w-full mt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorUsers" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#3B82F6" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148, 163, 184, 0.2)" />
                      <XAxis 
                        dataKey="date" 
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fill: '#64748b' }}
                        dy={10}
                      />
                      <YAxis 
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fill: '#64748b' }}
                        dx={-10}
                      />
                      <RechartsTooltip content={<CustomTooltip />} />

                      <Area 
                        type="monotone" 
                        dataKey="totalUsers" 
                        name="Total Users"
                        stroke="#3B82F6" 
                        strokeWidth={3}
                        fillOpacity={1} 
                        fill="url(#colorUsers)" 
                        animationDuration={1000}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </div>
          </Card>



          {/* Main Table Content (No Tabs) */}
          <div className="space-y-6">


            <div className="space-y-6">
              {/* Users List Table Container */}
              <div className="relative overflow-hidden rounded-2xl w-full">
                <div className="absolute inset-0 bg-white/75 dark:bg-slate-900/50 backdrop-blur-xl border border-slate-200/80 dark:border-slate-700/80 shadow-[0_20px_50px_rgba(15,23,42,0.45)] rounded-2xl" />
                <div className="relative z-10">
                {/* Header with Integrated Filters */}
                <div className="px-6 py-6 border-b border-slate-100/50 dark:border-slate-800/50 mx-[1px]">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">


                    <div className="flex items-center gap-3">
                      <h2 className="text-xl font-bold text-gray-900 dark:text-slate-100">Users</h2>
                      <Badge variant="secondary" className="bg-blue-100/50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border-none">
                        {filteredUsers.length} total
                      </Badge>
                    </div>

                    <div className="flex flex-col sm:flex-row items-center gap-4 flex-1 lg:max-w-3xl">
                      <div className="relative flex-1 w-full group">
                        <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-blue-500 transition-colors z-10 pointer-events-none" strokeWidth={1.5} />
                        <Input
                          placeholder="Search users..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="pl-11 border-slate-300/60 dark:border-slate-600/60 bg-white/40 dark:bg-slate-800/40 backdrop-blur-md text-slate-900 dark:text-slate-100 h-11 focus-visible:!ring-0 focus-visible:!ring-offset-0 focus-visible:!border-blue-500/50 transition-all rounded-xl"
                        />
                        {searchQuery && (
                          <button
                            onClick={() => setSearchQuery('')}
                            className="absolute right-3.5 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      
                      <div className="flex items-center gap-3 w-full sm:w-auto">
                        <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as any)}>
                          <SelectTrigger className="w-full sm:w-[140px] border-slate-300/60 dark:border-slate-600/60 bg-white/40 dark:bg-slate-800/40 backdrop-blur-md h-11 rounded-xl focus:!ring-0 focus:!ring-offset-0 focus:!border-slate-300/60 dark:focus:!border-slate-600/60 outline-none transition-none cursor-pointer">
                            <SelectValue placeholder="Status" />
                          </SelectTrigger>
                          <SelectContent className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border-slate-200/50 dark:border-slate-800/50 rounded-xl shadow-2xl ring-1 ring-black/5 dark:ring-white/5">
                            <SelectItem value="all">All Status</SelectItem>
                            <SelectItem value="active">Active</SelectItem>
                            <SelectItem value="suspended">Suspended</SelectItem>
                          </SelectContent>
                        </Select>

                        <Select value={roleFilter} onValueChange={(value) => setRoleFilter(value as any)}>
                          <SelectTrigger className="w-full sm:w-[120px] border-slate-300/60 dark:border-slate-600/60 bg-white/40 dark:bg-slate-800/40 backdrop-blur-md h-11 rounded-xl focus:!ring-0 focus:!ring-offset-0 focus:!border-slate-300/60 dark:focus:!border-slate-600/60 outline-none transition-none cursor-pointer">
                            <SelectValue placeholder="Role" />
                          </SelectTrigger>
                          <SelectContent className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border-slate-200/50 dark:border-slate-800/50 rounded-xl shadow-2xl ring-1 ring-black/5 dark:ring-white/5">
                            <SelectItem value="all">All Roles</SelectItem>
                            <SelectItem value="user">User</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                          </SelectContent>
                        </Select>


                        {(searchQuery || statusFilter !== 'all' || roleFilter !== 'all') && (
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => {
                              setSearchQuery('');
                              setStatusFilter('all');
                              setRoleFilter('all');
                            }}
                            className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 px-2 h-10"
                          >
                            Reset
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {filteredUsers.length === 0 ? (
                  <div className="text-center py-20">
                    <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800/50 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Users className="w-8 h-8 text-slate-400" />
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">No users found</h3>
                    <p className="text-slate-500 dark:text-slate-400 mt-2">Try adjusting your filters or search terms.</p>
                    {(searchQuery || statusFilter !== 'all' || roleFilter !== 'all') && (
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="mt-6 border-slate-200 dark:border-slate-700"
                        onClick={() => {
                          setSearchQuery('');
                          setStatusFilter('all');
                          setRoleFilter('all');
                        }}
                      >
                        Clear all filters
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto overflow-y-auto max-h-[750px] w-full custom-scrollbar px-[1px]">
                    {isMobile ? (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800/50">
                        {filteredUsers.map((user) => (
                          <div
                            key={user.id}
                            onClick={() => {
                              setSelectedUser(user);
                              setShowUserDetailsModal(true);
                            }}
                            className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 active:bg-slate-100 dark:active:bg-slate-800/60 transition-colors cursor-pointer group"
                          >
                            <ProfileImage
                              avatarUrl={user.avatar_url}
                              fullName={user.full_name}
                              email={user.email}
                              size="sm"
                              className="rounded-full flex-shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                                  {user.full_name}
                                </p>
                                {user.is_suspended && (
                                  <div className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse" />
                                )}
                              </div>
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {user.email}
                              </p>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-400 transition-colors" />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="min-w-[1000px]">
                        <table className="w-full text-left border-collapse">
                          <thead className="sticky top-0 z-30">
                            <tr className="text-[10px] uppercase tracking-[0.15em] text-slate-500 dark:text-slate-400/90 font-bold bg-white/70 dark:bg-[#0f172a]/70 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-700/80">
                              <th 
                                className="px-6 py-4 cursor-pointer hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors group"
                                onClick={() => handleSort('full_name')}
                              >
                                <div className="flex items-center gap-1.5 transition-colors group-hover:text-blue-500">
                                  Name {getSortIcon('full_name')}
                                </div>
                              </th>
                              <th 
                                className="px-6 py-4 cursor-pointer hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors group"
                                onClick={() => handleSort('is_suspended')}
                              >
                                <div className="flex items-center gap-1.5 transition-colors group-hover:text-blue-500">
                                  Status {getSortIcon('is_suspended')}
                                </div>
                              </th>
                              <th 
                                className="px-6 py-4 cursor-pointer hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors group"
                                onClick={() => handleSort('role')}
                              >
                                <div className="flex items-center gap-1.5 transition-colors group-hover:text-blue-500">
                                  Role {getSortIcon('role')}
                                </div>
                              </th>
                              <th 
                                className="px-6 py-4 cursor-pointer hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors group"
                                onClick={() => handleSort('email')}
                              >
                                <div className="flex items-center gap-1.5 transition-colors group-hover:text-blue-500">
                                  Email {getSortIcon('email')}
                                </div>
                              </th>
                              <th 
                                className="px-6 py-4 cursor-pointer hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors group"
                                onClick={() => handleSort('last_sign_in_at')}
                              >
                                <div className="flex items-center gap-1.5 transition-colors group-hover:text-blue-500">
                                  Last Sign In {getSortIcon('last_sign_in_at')}
                                </div>
                              </th>
                              <th 
                                className="px-6 py-4 cursor-pointer hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors group text-right"
                                onClick={() => handleSort('created_at')}
                              >
                                <div className="flex items-center justify-end gap-1.5 transition-colors group-hover:text-blue-500">
                                  Joined {getSortIcon('created_at')}
                                </div>
                              </th>
                              <th className="px-6 py-4 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            <AnimatePresence mode="popLayout">
                              {filteredUsers.map((user) => (
                                <motion.tr
                                  key={user.id}
                                  layout
                                  initial={{ opacity: 0, y: 10 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, scale: 0.95 }}
                                  transition={{ duration: 0.2 }}
                                  className="border-b border-slate-100 dark:border-slate-800/50 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors"
                                >
                                {/* Name */}
                                <td className="px-6 py-3.5">
                                  <div className="flex items-center gap-3.5 group">
                                    <ProfileImage
                                      avatarUrl={user.avatar_url}
                                      fullName={user.full_name}
                                      email={user.email}
                                      size="sm"
                                      className="rounded-full ring-2 ring-transparent group-hover:ring-blue-500/20 transition-all duration-300"
                                    />
                                    <div className="flex flex-col">
                                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-blue-500 transition-colors">
                                        {user.full_name}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                {/* Status */}
                                <td className="px-6 py-3.5">
                                  {user.is_suspended ? (
                                    <div className="flex items-center gap-2 text-[11px] text-red-600 dark:text-red-400 bg-red-500/5 dark:bg-red-500/10 px-2.5 py-1 rounded-full w-fit font-bold border border-red-200/50 dark:border-red-500/20">
                                      <div className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse"></div>
                                      Suspended
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-2 text-[11px] text-emerald-700 dark:text-emerald-400 bg-emerald-500/5 dark:bg-emerald-500/10 px-2.5 py-1 rounded-full w-fit font-bold border border-emerald-200/50 dark:border-emerald-500/20">
                                      <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></div>
                                      Active
                                    </div>
                                  )}
                                </td>
                                {/* Role */}
                                <td className="px-6 py-3.5 text-sm text-gray-600 dark:text-slate-300 capitalize">
                                  {user.role === 'admin' ? 'Admin' : 'User'}
                                </td>
                                {/* Email */}
                                <td className="px-6 py-3.5 text-sm text-gray-500 dark:text-slate-400 font-medium">
                                  {user.email}
                                </td>
                                {/* Stats / Badges */}
                                <td className="px-6 py-3.5">
                                  <div className="flex flex-col gap-0.5">
                                    <span className="text-[13px] font-medium text-slate-900 dark:text-slate-200 leading-tight">
                                      {user.last_sign_in_at ? format(new Date(user.last_sign_in_at), 'MMM d, yyyy') : 'N/A'}
                                    </span>
                                    <span className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                                      <Clock className="w-3 h-3 opacity-70" />
                                      {user.last_sign_in_at ? format(new Date(user.last_sign_in_at), 'h:mm a') : '--:--'}
                                    </span>
                                  </div>
                                </td>
                                {/* Created At */}
                                <td className="px-6 py-3.5 text-right">
                                  <div className="flex flex-col gap-0.5 items-end">
                                    <span className="text-[13px] font-medium text-slate-900 dark:text-slate-200 leading-tight">
                                      {format(new Date(user.created_at), 'MMM d, yyyy')}
                                    </span>
                                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                                      {format(new Date(user.created_at), 'h:mm a')}
                                    </span>
                                  </div>
                                </td>
                                {/* Actions */}
                                <td className="px-6 py-3.5 text-right">
                                  <div className="flex justify-end gap-1">
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className={`h-8 w-8 text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-all rounded-lg ${user.is_suspended ? 'text-red-500 bg-red-500/5' : ''}`}
                                      onClick={() => {
                                        setSelectedUser(user);
                                        if (user.is_suspended) {
                                          setShowUnsuspendDialog(true);
                                        } else {
                                          setShowSuspendDialog(true);
                                        }
                                      }}
                                      title={user.is_suspended ? "Unsuspend" : "Suspend"}
                                    >
                                      <Trash2 className="w-[17px] h-[17px]" />
                                    </Button>
                                    <Button 
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 text-slate-400 hover:text-blue-500 hover:bg-blue-500/10 transition-all rounded-lg"
                                      onClick={() => {
                                        setSelectedUser(user);
                                        setShowUserDetailsModal(true);
                                      }}
                                      title="View details"
                                    >
                                      <Eye className="w-[17px] h-[17px]" />
                                    </Button>
                                  </div>
                                </td>
                                </motion.tr>
                              ))}
                            </AnimatePresence>
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>


                )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Suspend User Dialog */}
      <AlertDialog open={showSuspendDialog} onOpenChange={setShowSuspendDialog}>
        <AlertDialogContent className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-slate-900 dark:text-slate-100">Suspend User</AlertDialogTitle>
            <AlertDialogDescription className="text-slate-600 dark:text-slate-400">
              Are you sure you want to suspend {selectedUser?.full_name}? They will not be able to access the platform until unsuspended.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4 space-y-2">
            <Label htmlFor="suspend-reason" className="text-slate-700 dark:text-slate-300">Reason for suspension</Label>
            <Textarea
              id="suspend-reason"
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="Enter reason for suspension..."
              className="resize-none border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              rows={3}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleSuspendUser}
              disabled={!suspendReason.trim()}
              className="bg-red-600 hover:bg-red-700"
            >
              Suspend User
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Unsuspend User Dialog */}
      <AlertDialog open={showUnsuspendDialog} onOpenChange={setShowUnsuspendDialog}>
        <AlertDialogContent className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-slate-900 dark:text-slate-100">Unsuspend User</AlertDialogTitle>
            <AlertDialogDescription className="text-slate-600 dark:text-slate-400">
              Are you sure you want to unsuspend {selectedUser?.full_name}? They will be able to access the platform again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleUnsuspendUser}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              Unsuspend User
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>


      {/* Responsive User Details Modal */}
      {selectedUser && (
        isMobile ? (
          <Sheet open={showUserDetailsModal} onOpenChange={setShowUserDetailsModal}>
            <SheetContent side="bottom" className="h-auto max-h-[75vh] p-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border-t border-slate-200/50 dark:border-slate-800/50 rounded-t-[24px] overflow-hidden focus:outline-none">
              <div className="w-10 h-1 bg-slate-200 dark:bg-slate-700 rounded-full mx-auto mt-3 mb-2 opacity-50" />
              <SheetHeader className="px-6 pt-1 pb-1 text-left border-none">
                <SheetTitle className="text-lg font-bold flex items-center gap-2 text-slate-900 dark:text-slate-100 uppercase tracking-tight">
                  <UserIcon className="w-4 h-4 text-blue-500" strokeWidth={2} />
                  User Profile
                </SheetTitle>
              </SheetHeader>
              <div className="px-6 pb-4 pt-0">
                <UserDetailsContent 
                  user={selectedUser} 
                  onClose={() => setShowUserDetailsModal(false)}
                  onSuspend={() => {
                    setShowUserDetailsModal(false);
                    setShowSuspendDialog(true);
                  }}
                  onUnsuspend={() => {
                    setShowUserDetailsModal(false);
                    setShowUnsuspendDialog(true);
                  }}
                  onViewEvents={() => navigate(`/admin/events?creator=${selectedUser.user_id}`)}
                  onRoleChange={handleRoleChange}
                />
              </div>
            </SheetContent>
          </Sheet>
        ) : (
          <Dialog open={showUserDetailsModal} onOpenChange={setShowUserDetailsModal}>
            <DialogContent className="max-w-md p-0 overflow-hidden bg-white dark:bg-slate-900 border-slate-200/60 dark:border-slate-800/60 shadow-2xl rounded-3xl">
              <DialogHeader className="px-8 pt-4 pb-2 text-left border-none">
                <DialogTitle className="text-lg font-bold flex items-center gap-2 text-slate-900 dark:text-slate-100 uppercase tracking-tight">
                  <UserIcon className="w-4 h-4 text-blue-500" strokeWidth={2} />
                  User Profile Details
                </DialogTitle>
              </DialogHeader>
              <div className="px-8 pt-0 pb-3">
                <UserDetailsContent 
                  user={selectedUser} 
                  onClose={() => setShowUserDetailsModal(false)}
                  onSuspend={() => {
                    setShowUserDetailsModal(false);
                    setShowSuspendDialog(true);
                  }}
                  onUnsuspend={() => {
                    setShowUserDetailsModal(false);
                    setShowUnsuspendDialog(true);
                  }}
                  onViewEvents={() => navigate(`/admin/events?creator=${selectedUser.user_id}`)}
                  onRoleChange={handleRoleChange}
                />
              </div>
            </DialogContent>
          </Dialog>
        )
      )}
    </div>
  );
};

export default AdminUsers;
