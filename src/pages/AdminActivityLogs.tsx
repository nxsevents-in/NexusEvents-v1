import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { logError } from '@/utils/secureLogging';
import { 
  ArrowLeft, 
  Search, 
  Filter, 
  Download, 
  Calendar,
  User,
  UserX,
  UserCheck,
  Shield,
  Flag,
  Settings,
  Trash2,
  Edit,
  Plus,
  Eye,
  Clock,
  AlertTriangle,
  CheckCircle,
  XCircle,
  RefreshCw,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Header } from '@/components/Header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/components/ui/use-toast';

interface ActivityLog {
  id: string;
  timestamp: string;
  action_type: 'user_suspended' | 'user_unsuspended' | 'report_resolved' | 'event_approved' | 'event_rejected' | 'event_deleted' | 'user_registered' | 'event_created' | 'event_attended' | 'admin_login' | 'system_change';
  description: string;
  admin_user_id?: string;
  admin_name?: string;
  target_user_id?: string;
  target_user_name?: string;
  event_id?: string;
  event_title?: string;
  report_id?: string;
  details?: any;
  ip_address?: string;
  user_agent?: string;
}

interface ActivityFilters {
  searchTerm: string;
  actionType: string;
  dateRange: string;
  adminUser: string;
  targetUser: string;
}

const AdminActivityLogs = () => {
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [filteredActivities, setFilteredActivities] = useState<ActivityLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filters, setFilters] = useState<ActivityFilters>({
    searchTerm: '',
    actionType: 'all',
    dateRange: 'all',
    adminUser: 'all',
    targetUser: 'all'
  });
  const [showFilters, setShowFilters] = useState(false);
  const [adminUsers, setAdminUsers] = useState<{id: string, name: string}[]>([]);
  const [targetUsers, setTargetUsers] = useState<{id: string, name: string}[]>([]);
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    loadActivityLogs();
    loadFilterOptions();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [activities, filters]);

  const loadActivityLogs = async () => {
    try {
      setIsLoading(true);
      const allActivities: ActivityLog[] = [];

      // User suspensions/unsuspensions: profiles where updated_at differs from created_at
      // Requires profiles.is_suspended column (added by migration 20251018000100)
      const { data: profileRows, error: profileErr } = await supabase
        .from('profiles')
        .select('user_id, full_name, is_suspended, updated_at, created_at')
        .order('updated_at', { ascending: false })
        .limit(100);

      if (!profileErr && profileRows) {
        (profileRows as any[])
          .filter((p: any) => p.updated_at && p.created_at && p.updated_at !== p.created_at)
          .forEach((profile: any) => {
            allActivities.push({
              id: `profile-${profile.user_id}-${profile.updated_at}`,
              timestamp: profile.updated_at,
              action_type: profile.is_suspended ? 'user_suspended' : 'user_unsuspended',
              description: profile.is_suspended ? 'User account suspended' : 'User account unsuspended',
              target_user_id: profile.user_id,
              target_user_name: profile.full_name || 'Unknown User',
              details: { is_suspended: profile.is_suspended }
            });
          });
      }
      // If profileErr (e.g. column is_suspended does not exist), skip suspension activities and continue

      // Report resolutions
      const { data: reportResolutions, error: reportsErr } = await supabase
        .from('event_reports')
        .select('id, status, action_taken, resolved_by, resolved_at, event_id')
        .not('resolved_at', 'is', null)
        .order('resolved_at', { ascending: false })
        .limit(100);

      if (reportsErr) throw reportsErr;
      for (const report of reportResolutions || []) {
        const [{ data: adminData }, { data: eventData }] = await Promise.all([
          supabase.from('profiles').select('full_name').eq('user_id', report.resolved_by).limit(1),
          supabase.from('events').select('title').eq('id', report.event_id).limit(1)
        ]);
        allActivities.push({
          id: `report-${report.id}`,
          timestamp: report.resolved_at,
          action_type: 'report_resolved',
          description: `Report ${report.status} - ${report.action_taken ?? 'resolved'}`,
          admin_user_id: report.resolved_by,
          admin_name: (adminData?.[0] as any)?.full_name || 'Unknown Admin',
          event_id: report.event_id,
          event_title: (eventData?.[0] as any)?.title || 'Unknown Event',
          report_id: report.id,
          details: { status: report.status, action_taken: report.action_taken }
        });
      }

      // User registrations
      const { data: newUsers, error: usersErr } = await supabase
        .from('profiles')
        .select('user_id, full_name, created_at')
        .order('created_at', { ascending: false })
        .limit(50);

      if (usersErr) throw usersErr;
      (newUsers || []).forEach((user: any) => {
        allActivities.push({
          id: `user-${user.user_id}`,
          timestamp: user.created_at,
          action_type: 'user_registered',
          description: 'New user registered',
          target_user_id: user.user_id,
          target_user_name: user.full_name || 'Unknown User'
        });
      });

      // Event creations
      const { data: newEvents, error: eventsErr } = await supabase
        .from('events')
        .select('id, title, creator_id, created_at')
        .order('created_at', { ascending: false })
        .limit(50);

      if (eventsErr) throw eventsErr;
      for (const event of newEvents || []) {
        const { data: creatorData } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('user_id', event.creator_id)
          .limit(1);
        allActivities.push({
          id: `event-${event.id}`,
          timestamp: event.created_at,
          action_type: 'event_created',
          description: 'New event created',
          target_user_id: event.creator_id,
          target_user_name: (creatorData?.[0] as any)?.full_name || 'Unknown User',
          event_id: event.id,
          event_title: event.title
        });
      }

      const sortedActivities = allActivities.sort((a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
      setActivities(sortedActivities);
    } catch (error) {
      const err = error as Error & { message?: string; error_description?: string };
      const message = err?.message || err?.error_description || 'Unknown error occurred';
      logError('Error loading activity logs', { message, code: (error as any)?.code }, ['admin', 'activity-logs']);
      toast({
        title: 'Error Loading Activity Logs',
        description: `${message}. Please try again or contact support if the issue persists.`,
        variant: 'destructive'
      });
      setActivities([]);
    } finally {
      setIsLoading(false);
    }
  };

  const loadFilterOptions = async () => {
    try {
      const [{ data: admins, error: adminsErr }, { data: users, error: usersErr }] = await Promise.all([
        supabase.from('profiles').select('user_id, full_name').eq('is_admin', true),
        supabase.from('profiles').select('user_id, full_name').order('created_at', { ascending: false }).limit(100)
      ]);
      if (adminsErr) throw adminsErr;
      if (usersErr) throw usersErr;
      setAdminUsers((admins || []).map((a: any) => ({ id: a.user_id, name: a.full_name || 'Unknown Admin' })));
      setTargetUsers((users || []).map((u: any) => ({ id: u.user_id, name: u.full_name || 'Unknown User' })));
    } catch (error) {
      const err = error as Error & { message?: string };
      const message = err?.message || 'Unknown error occurred';
      logError('Error loading filter options', { message, code: (error as any)?.code }, ['admin', 'filters']);
      toast({
        title: 'Error Loading Filters',
        description: `${message}. Filter options may be incomplete.`,
        variant: 'destructive'
      });
      setAdminUsers([]);
      setTargetUsers([]);
    }
  };

  const applyFilters = () => {
    let filtered = [...activities];

    // Search term filter
    if (filters.searchTerm) {
      const searchLower = filters.searchTerm.toLowerCase();
      filtered = filtered.filter(activity =>
        activity.description.toLowerCase().includes(searchLower) ||
        activity.admin_name?.toLowerCase().includes(searchLower) ||
        activity.target_user_name?.toLowerCase().includes(searchLower) ||
        activity.event_title?.toLowerCase().includes(searchLower)
      );
    }

    // Action type filter
    if (filters.actionType !== 'all') {
      filtered = filtered.filter(activity => activity.action_type === filters.actionType);
    }

    // Date range filter
    if (filters.dateRange !== 'all') {
      const now = new Date();
      let cutoffDate: Date;
      
      switch (filters.dateRange) {
        case 'today':
          cutoffDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          break;
        case 'week':
          cutoffDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case 'month':
          cutoffDate = new Date(now.getFullYear(), now.getMonth(), 1);
          break;
        default:
          cutoffDate = new Date(0);
      }
      
      filtered = filtered.filter(activity => new Date(activity.timestamp) >= cutoffDate);
    }

    // Admin user filter
    if (filters.adminUser !== 'all') {
      filtered = filtered.filter(activity => activity.admin_user_id === filters.adminUser);
    }

    // Target user filter
    if (filters.targetUser !== 'all') {
      filtered = filtered.filter(activity => activity.target_user_id === filters.targetUser);
    }

    // Calculate total pages
    const totalItems = filtered.length;
    const calculatedTotalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
    setTotalPages(calculatedTotalPages);
    
    // Reset to first page when filters change
    if (currentPage > calculatedTotalPages) {
      setCurrentPage(1);
    }

    setFilteredActivities(filtered);
  };

  const getActionIcon = (actionType: string) => {
    switch (actionType) {
      case 'user_suspended':
        return <UserX className="w-4 h-4 text-red-500" />;
      case 'user_unsuspended':
        return <UserCheck className="w-4 h-4 text-green-500" />;
      case 'report_resolved':
        return <Flag className="w-4 h-4 text-blue-500" />;
      case 'event_approved':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'event_rejected':
        return <XCircle className="w-4 h-4 text-red-500" />;
      case 'event_deleted':
        return <Trash2 className="w-4 h-4 text-red-500" />;
      case 'user_registered':
        return <User className="w-4 h-4 text-blue-500" />;
      case 'event_created':
        return <Plus className="w-4 h-4 text-green-500" />;
      case 'event_attended':
        return <Eye className="w-4 h-4 text-purple-500" />;
      case 'admin_login':
        return <Settings className="w-4 h-4 text-gray-500" />;
      case 'system_change':
        return <AlertTriangle className="w-4 h-4 text-orange-500" />;
      default:
        return <Clock className="w-4 h-4 text-gray-500" />;
    }
  };

  const getActionBadge = (actionType: string) => {
    const variants: { [key: string]: string } = {
      'user_suspended': 'destructive',
      'user_unsuspended': 'default',
      'report_resolved': 'secondary',
      'event_approved': 'default',
      'event_rejected': 'destructive',
      'event_deleted': 'destructive',
      'user_registered': 'secondary',
      'event_created': 'default',
      'event_attended': 'secondary',
      'admin_login': 'outline',
      'system_change': 'outline'
    };

    return variants[actionType] || 'outline';
  };
  
  // Get current page items
  const getCurrentPageItems = (): ActivityLog[] => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return filteredActivities.slice(startIndex, endIndex);
  };

  const exportActivityLogs = () => {
    const csvContent = [
      ['Timestamp', 'Action Type', 'Description', 'Admin', 'Target User', 'Event', 'Details'].join(','),
      ...filteredActivities.map(activity => [
        new Date(activity.timestamp).toISOString(),
        activity.action_type,
        activity.description,
        activity.admin_name || '',
        activity.target_user_name || '',
        activity.event_title || '',
        JSON.stringify(activity.details || {})
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `activity-logs-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);

    toast({
      title: "Export Complete",
      description: "Activity logs exported successfully.",
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
        {/* Header is now rendered globally in App.tsx */}
        <div className="pt-16 pb-8">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="animate-pulse">
              <div className="h-8 bg-slate-200 dark:bg-slate-700 rounded w-1/4 mb-8"></div>
              <div className="h-96 bg-slate-200 dark:bg-slate-700 rounded-lg"></div>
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
          {/* Back to Dashboard Button */}
          <div className="mb-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/admin')}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Dashboard
            </Button>
          </div>

          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
            <div>
              <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">
                Activity Logs
              </h1>
              <p className="text-slate-600 dark:text-slate-400 mt-2">
                Comprehensive audit trail of all system activities and admin actions
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                onClick={loadActivityLogs}
                variant="outline"
                size="sm"
                className="flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                Refresh
              </Button>
              <Button
                onClick={exportActivityLogs}
                variant="outline"
                size="sm"
                className="flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Export
              </Button>
            </div>
          </div>

          {/* Filters */}
          <Card className="mb-6 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Filters
                </CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowFilters(!showFilters)}
                  className="flex items-center gap-2"
                >
                  <Filter className="w-4 h-4" />
                  {showFilters ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </Button>
              </div>
            </CardHeader>
            {showFilters && (
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                  <div>
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
                      Search
                    </label>
                    <Input
                      placeholder="Search activities..."
                      value={filters.searchTerm}
                      onChange={(e) => setFilters({ ...filters, searchTerm: e.target.value })}
                      className="w-full"
                    />
                  </div>
                  
                  <div>
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
                      Action Type
                    </label>
                    <Select value={filters.actionType} onValueChange={(value) => setFilters({ ...filters, actionType: value })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Actions</SelectItem>
                        <SelectItem value="user_suspended">User Suspended</SelectItem>
                        <SelectItem value="user_unsuspended">User Unsuspended</SelectItem>
                        <SelectItem value="report_resolved">Report Resolved</SelectItem>
                        <SelectItem value="event_created">Event Created</SelectItem>
                        <SelectItem value="user_registered">User Registered</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
                      Date Range
                    </label>
                    <Select value={filters.dateRange} onValueChange={(value) => setFilters({ ...filters, dateRange: value })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Time</SelectItem>
                        <SelectItem value="today">Today</SelectItem>
                        <SelectItem value="week">Last 7 Days</SelectItem>
                        <SelectItem value="month">This Month</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
                      Admin User
                    </label>
                    <Select value={filters.adminUser} onValueChange={(value) => setFilters({ ...filters, adminUser: value })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Admins</SelectItem>
                        {adminUsers.map(admin => (
                          <SelectItem key={admin.id} value={admin.id}>{admin.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
                      Target User
                    </label>
                    <Select value={filters.targetUser} onValueChange={(value) => setFilters({ ...filters, targetUser: value })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Users</SelectItem>
                        {targetUsers.map(user => (
                          <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-end">
                    <Button
                      onClick={() => setFilters({
                        searchTerm: '',
                        actionType: 'all',
                        dateRange: 'all',
                        adminUser: 'all',
                        targetUser: 'all'
                      })}
                      variant="outline"
                      size="sm"
                      className="w-full"
                    >
                      Clear Filters
                    </Button>
                  </div>
                </div>
              </CardContent>
            )}
          </Card>

          {/* Activity Logs Table */}
          <Card className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
            <CardHeader>
              <CardTitle className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Activity Logs ({filteredActivities.length} entries)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[600px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-slate-600 dark:text-slate-400">Timestamp</TableHead>
                      <TableHead className="text-slate-600 dark:text-slate-400">Action</TableHead>
                      <TableHead className="text-slate-600 dark:text-slate-400">Description</TableHead>
                      <TableHead className="text-slate-600 dark:text-slate-400">Admin</TableHead>
                      <TableHead className="text-slate-600 dark:text-slate-400">Target User</TableHead>
                      <TableHead className="text-slate-600 dark:text-slate-400">Event</TableHead>
                      <TableHead className="text-slate-600 dark:text-slate-400">Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {getCurrentPageItems().map((activity) => (
                      <TableRow key={activity.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {getActionIcon(activity.action_type)}
                            <div>
                              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                {new Date(activity.timestamp).toLocaleDateString()}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-500">
                                {new Date(activity.timestamp).toLocaleTimeString()}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={getActionBadge(activity.action_type) as any}>
                            {activity.action_type.replace('_', ' ')}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <p className="text-sm text-slate-900 dark:text-slate-100">
                            {activity.description}
                          </p>
                        </TableCell>
                        <TableCell>
                          {activity.admin_name ? (
                            <p className="text-sm text-slate-900 dark:text-slate-100">
                              {activity.admin_name}
                            </p>
                          ) : (
                            <p className="text-sm text-slate-500 dark:text-slate-500">
                              System
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          {activity.target_user_name ? (
                            <p className="text-sm text-slate-900 dark:text-slate-100">
                              {activity.target_user_name}
                            </p>
                          ) : (
                            <p className="text-sm text-slate-500 dark:text-slate-500">
                              -
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          {activity.event_title ? (
                            <p className="text-sm text-slate-900 dark:text-slate-100">
                              {activity.event_title}
                            </p>
                          ) : (
                            <p className="text-sm text-slate-500 dark:text-slate-500">
                              -
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          {activity.details ? (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm">
                                  <Eye className="w-4 h-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent>
                                <div className="p-2 max-w-xs">
                                  <pre className="text-xs text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                                    {JSON.stringify(activity.details, null, 2)}
                                  </pre>
                                </div>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          ) : (
                            <p className="text-sm text-slate-500 dark:text-slate-500">-</p>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {filteredActivities.length === 0 && (
                  <div className="text-center py-8">
                    <Clock className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                    <p className="text-slate-600 dark:text-slate-400">No activity logs found</p>
                  </div>
                )}
              </ScrollArea>
              
              {/* Pagination */}
              {filteredActivities.length > 0 && (
                <div className="mt-4 flex items-center justify-between">
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, filteredActivities.length)} of {filteredActivities.length} entries
                  </div>
                  
                  <Pagination>
                    <PaginationContent>
                      <PaginationItem>
                        <PaginationPrevious 
                          onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                          className={currentPage === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'} 
                        />
                      </PaginationItem>
                      
                      {/* First page */}
                      {currentPage > 2 && (
                        <PaginationItem>
                          <PaginationLink onClick={() => setCurrentPage(1)}>1</PaginationLink>
                        </PaginationItem>
                      )}
                      
                      {/* Ellipsis */}
                      {currentPage > 3 && (
                        <PaginationItem>
                          <PaginationEllipsis />
                        </PaginationItem>
                      )}
                      
                      {/* Previous page */}
                      {currentPage > 1 && (
                        <PaginationItem>
                          <PaginationLink onClick={() => setCurrentPage(currentPage - 1)}>
                            {currentPage - 1}
                          </PaginationLink>
                        </PaginationItem>
                      )}
                      
                      {/* Current page */}
                      <PaginationItem>
                        <PaginationLink isActive>{currentPage}</PaginationLink>
                      </PaginationItem>
                      
                      {/* Next page */}
                      {currentPage < totalPages && (
                        <PaginationItem>
                          <PaginationLink onClick={() => setCurrentPage(currentPage + 1)}>
                            {currentPage + 1}
                          </PaginationLink>
                        </PaginationItem>
                      )}
                      
                      {/* Ellipsis */}
                      {currentPage < totalPages - 2 && (
                        <PaginationItem>
                          <PaginationEllipsis />
                        </PaginationItem>
                      )}
                      
                      {/* Last page */}
                      {currentPage < totalPages - 1 && (
                        <PaginationItem>
                          <PaginationLink onClick={() => setCurrentPage(totalPages)}>
                            {totalPages}
                          </PaginationLink>
                        </PaginationItem>
                      )}
                      
                      <PaginationItem>
                        <PaginationNext 
                          onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                          className={currentPage === totalPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'} 
                        />
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                  
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-slate-500 dark:text-slate-400">Items per page:</span>
                    <Select value={itemsPerPage.toString()} onValueChange={(value) => {
                      setItemsPerPage(Number(value));
                      setCurrentPage(1); // Reset to first page when changing items per page
                    }}>
                      <SelectTrigger className="w-16">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="10">10</SelectItem>
                        <SelectItem value="20">20</SelectItem>
                        <SelectItem value="50">50</SelectItem>
                        <SelectItem value="100">100</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default AdminActivityLogs;
