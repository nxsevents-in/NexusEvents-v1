import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Flag, 
  AlertTriangle, 
  CheckCircle, 
  XCircle, 
  Clock, 
  Search, 
  Filter,
  Eye,
  Shield,
  User,
  Calendar,
  MapPin,
  ArrowRight,
  ArrowLeft,
  RefreshCw
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Header } from '@/components/Header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/components/ui/use-toast';

import { useNotificationsContext } from '@/contexts/NotificationsContext';

interface EventReport {
  id: string;
  event_id: string;
  reported_by: string;
  report_reason: string;
  report_details: string;
  status: 'pending' | 'investigating' | 'resolved' | 'dismissed';
  created_at: string;
  resolved_by?: string;
  resolved_at?: string;
  admin_notes?: string;
  action_taken: 'none' | 'warning' | 'event_removed' | 'user_suspended';
  event?: {
    title: string;
    creator_id: string;
    location?: string;
    start_date?: string;
  };
  reporter?: {
    full_name: string;
    email: string;
  };
  resolver?: {
    full_name: string;
  };
  host?: {
    full_name: string;
    email: string;
  };
}

const AdminReports = () => {
  const [reports, setReports] = useState<EventReport[]>([]);
  const [filteredReports, setFilteredReports] = useState<EventReport[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [reasonFilter, setReasonFilter] = useState<string>('all');
  const [selectedReport, setSelectedReport] = useState<EventReport | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [adminNotes, setAdminNotes] = useState('');
  const [actionTaken, setActionTaken] = useState<string>('none');
  const [isUpdating, setIsUpdating] = useState(false);
  
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    loadReports();
  }, []);

  useEffect(() => {
    filterReports();
  }, [reports, searchTerm, statusFilter, reasonFilter]);

  const loadReports = async () => {
    try {
      setIsLoading(true);

      // First, try to load just the basic reports data
      const { data: reportsData, error: reportsError } = await (supabase as any)
        .from('event_reports')
        .select('*')
        .order('created_at', { ascending: false });

      if (reportsError) {
        console.error('Error loading basic reports:', reportsError);
        throw reportsError;
      }

      // If we have reports, try to load related data
      if (reportsData && reportsData.length > 0) {
        const enrichedReports = await Promise.all(
          reportsData.map(async (report) => {
            try {
              // Load event data
              const { data: eventData } = await supabase
                .from('events')
                .select('title, creator_id, location, start_date')
                .eq('id', report.event_id)
                .single();

              // Load reporter data
              const { data: reporterData } = await supabase
                .from('profiles')
                .select('full_name, email')
                .eq('user_id', report.reported_by)
                .single();

              // Load host data if event exists
              let hostData = null;
              if (eventData?.creator_id) {
                const { data: host } = await supabase
                  .from('profiles')
                  .select('full_name, email')
                  .eq('user_id', eventData.creator_id)
                  .single();
                hostData = host;
              }

              // Load resolver data if exists
              let resolverData = null;
              if (report.resolved_by) {
                const { data: resolver } = await supabase
                  .from('profiles')
                  .select('full_name')
                  .eq('user_id', report.resolved_by)
                  .single();
                resolverData = resolver;
              }

              return {
                ...report,
                event: eventData || null,
                reporter: reporterData || null,
                host: hostData || null,
                resolver: resolverData || null
              };
            } catch (error) {
              console.error('Error loading related data for report:', report.id, error);
              // Return report with null related data if there's an error
              return {
                ...report,
                event: null,
                reporter: null,
                host: null,
                resolver: null
              };
            }
          })
        );

        setReports(enrichedReports);
      } else {
        setReports([]);
      }
    } catch (error) {
      console.error('Error loading reports:', error);
      
      let errorMessage = "Failed to load reports.";
      
      if (error instanceof Error) {
        if (error.message.includes('permission')) {
          errorMessage = "Permission denied. Please make sure you have admin access.";
        } else if (error.message.includes('relation') && error.message.includes('does not exist')) {
          errorMessage = "Event reports table does not exist. Please run the database setup script.";
        } else {
          errorMessage = error.message;
        }
      }
      
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const filterReports = () => {
    let filtered = reports;

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(report =>
        report.event?.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        report.reporter?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        report.reporter?.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        report.report_details.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(report => report.status === statusFilter);
    }

    // Reason filter
    if (reasonFilter !== 'all') {
      filtered = filtered.filter(report => report.report_reason === reasonFilter);
    }

    setFilteredReports(filtered);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending':
        return <Clock className="w-4 h-4 text-yellow-500" />;
      case 'investigating':
        return <AlertTriangle className="w-4 h-4 text-orange-500" />;
      case 'resolved':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'dismissed':
        return <XCircle className="w-4 h-4 text-gray-500" />;
      default:
        return <Clock className="w-4 h-4 text-gray-500" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const variants = {
      pending: 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/20 dark:text-yellow-300 dark:border-yellow-700',
      investigating: 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/20 dark:text-orange-300 dark:border-orange-700',
      resolved: 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/20 dark:text-green-300 dark:border-green-700',
      dismissed: 'bg-gray-100 text-gray-800 border-gray-200 dark:bg-gray-900/20 dark:text-gray-300 dark:border-gray-700'
    };

    return (
      <Badge variant="outline" className={variants[status as keyof typeof variants]}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    );
  };

  const getReasonLabel = (reason: string) => {
    const reasonLabels: { [key: string]: string } = {
      inappropriate_content: 'Inappropriate Content',
      spam_or_misleading: 'Spam or Misleading',
      fake_event: 'Fake Event',
      harassment: 'Harassment',
      illegal_activity: 'Illegal Activity',
      copyright_violation: 'Copyright Violation',
      privacy_violation: 'Privacy Violation',
      other: 'Other'
    };
    return reasonLabels[reason] || reason;
  };

  const handleUpdateReport = async () => {
    if (!selectedReport) return;

    setIsUpdating(true);
    try {
      // Get current admin user
      const { data: { user: adminUser } } = await supabase.auth.getUser();
      const adminUserId = adminUser?.id;

      // Update the report
      const { error } = await (supabase as any)
        .from('event_reports')
        .update({
          status: actionTaken === 'none' ? 'dismissed' : 'resolved',
              admin_notes: adminNotes,
          action_taken: actionTaken,
          resolved_by: adminUserId,
          resolved_at: new Date().toISOString()
        })
        .eq('id', selectedReport.id);

      if (error) throw error;

            // Note: Database triggers will automatically create notifications when the report is updated

      toast({
        title: "Report Updated",
        description: "The report has been successfully updated and the user has been notified.",
      });

      setShowDetailsModal(false);
      setSelectedReport(null);
      setAdminNotes('');
      setActionTaken('none');
      loadReports(); // Reload reports
    } catch (error) {
      console.error('Error updating report:', error);
      toast({
        title: "Error",
        description: "Failed to update report.",
        variant: "destructive",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const openReportDetails = (report: EventReport) => {
    setSelectedReport(report);
    setAdminNotes(report.admin_notes || '');
    setActionTaken(report.action_taken);
    setShowDetailsModal(true);
  };

  const stats = {
    total: reports.length,
    pending: reports.filter(r => r.status === 'pending').length,
    investigating: reports.filter(r => r.status === 'investigating').length,
    resolved: reports.filter(r => r.status === 'resolved').length,
    dismissed: reports.filter(r => r.status === 'dismissed').length
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
        {/* Header is now rendered globally in App.tsx */}
              <div className="pt-16 pb-8">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="animate-pulse">
              <div className="h-8 bg-slate-200 dark:bg-slate-700 rounded w-1/4 mb-8"></div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-32 bg-slate-200 dark:bg-slate-700 rounded-lg"></div>
                ))}
              </div>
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
          {/* Back Button */}
          <div className="mb-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/admin')}
              className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Button>
          </div>

          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
                <div>
              <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">
                    Event Reports
                  </h1>
              <p className="text-slate-600 dark:text-slate-400 mt-2">
                Manage and review reported events
                  </p>
                </div>
            <div className="flex gap-2">
              <Button onClick={loadReports} variant="outline" className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4" />
                  Refresh
                </Button>
              </div>
            </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mb-8">
            <Card className="bg-gradient-to-br from-blue-500 to-blue-600 text-white">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-blue-100 text-sm font-medium">Total Reports</p>
                    <p className="text-3xl font-bold">{stats.total}</p>
          </div>
                  <div className="w-12 h-12 bg-white/20 rounded-lg flex items-center justify-center">
                    <Flag className="w-6 h-6" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-yellow-500 to-yellow-600 text-white">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-yellow-100 text-sm font-medium">Pending</p>
                    <p className="text-3xl font-bold">{stats.pending}</p>
                  </div>
                  <div className="w-12 h-12 bg-white/20 rounded-lg flex items-center justify-center">
                    <Clock className="w-6 h-6" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-orange-500 to-orange-600 text-white">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-orange-100 text-sm font-medium">Investigating</p>
                    <p className="text-3xl font-bold">{stats.investigating}</p>
                  </div>
                  <div className="w-12 h-12 bg-white/20 rounded-lg flex items-center justify-center">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-green-500 to-green-600 text-white">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-green-100 text-sm font-medium">Resolved</p>
                    <p className="text-3xl font-bold">{stats.resolved}</p>
                  </div>
                  <div className="w-12 h-12 bg-white/20 rounded-lg flex items-center justify-center">
                    <CheckCircle className="w-6 h-6" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-gray-500 to-gray-600 text-white">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-100 text-sm font-medium">Dismissed</p>
                    <p className="text-3xl font-bold">{stats.dismissed}</p>
                  </div>
                  <div className="w-12 h-12 bg-white/20 rounded-lg flex items-center justify-center">
                    <XCircle className="w-6 h-6" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Filters */}
          <Card className="mb-8 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
            <CardContent className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
                    Search
                  </label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <Input
                      placeholder="Search reports..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
                    Status
                  </label>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger>
                      <SelectValue placeholder="All statuses" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="investigating">Investigating</SelectItem>
                      <SelectItem value="resolved">Resolved</SelectItem>
                      <SelectItem value="dismissed">Dismissed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
                    Reason
                  </label>
                  <Select value={reasonFilter} onValueChange={setReasonFilter}>
                    <SelectTrigger>
                      <SelectValue placeholder="All reasons" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Reasons</SelectItem>
                      <SelectItem value="inappropriate_content">Inappropriate Content</SelectItem>
                      <SelectItem value="spam_or_misleading">Spam or Misleading</SelectItem>
                      <SelectItem value="fake_event">Fake Event</SelectItem>
                      <SelectItem value="harassment">Harassment</SelectItem>
                      <SelectItem value="illegal_activity">Illegal Activity</SelectItem>
                      <SelectItem value="copyright_violation">Copyright Violation</SelectItem>
                      <SelectItem value="privacy_violation">Privacy Violation</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-end">
                  <Button 
                    onClick={() => {
                      setSearchTerm('');
                      setStatusFilter('all');
                      setReasonFilter('all');
                    }}
                    variant="outline"
                    className="w-full"
                  >
                    Clear Filters
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Reports Table */}
          <Card className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
            <CardHeader>
              <CardTitle className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Event Reports ({filteredReports.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-slate-600 dark:text-slate-400">Event</TableHead>
                      <TableHead className="text-slate-600 dark:text-slate-400">Reporter</TableHead>
                      <TableHead className="text-slate-600 dark:text-slate-400">Reason</TableHead>
                      <TableHead className="text-slate-600 dark:text-slate-400">Status</TableHead>
                      <TableHead className="text-slate-600 dark:text-slate-400">Date</TableHead>
                      <TableHead className="text-slate-600 dark:text-slate-400">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                  {filteredReports.map((report) => (
                      <TableRow key={report.id}>
                        <TableCell>
                            <div>
                            <p className="font-medium text-slate-900 dark:text-slate-100">
                              {report.event?.title || 'Unknown Event'}
                            </p>
                            {report.event?.location && (
                              <p className="text-sm text-slate-600 dark:text-slate-400 flex items-center gap-1">
                                <MapPin className="w-3 h-3" />
                                {report.event.location}
                              </p>
                            )}
                              </div>
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium text-slate-900 dark:text-slate-100">
                              {report.reporter?.full_name || 'Unknown User'}
                            </p>
                            <p className="text-sm text-slate-600 dark:text-slate-400">
                              {report.reporter?.email}
                              </p>
                            </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">
                            {getReasonLabel(report.report_reason)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {getStatusBadge(report.status)}
                        </TableCell>
                        <TableCell>
                          <div className="text-sm text-slate-900 dark:text-slate-100">
                            {new Date(report.created_at).toLocaleDateString()}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-400">
                            {new Date(report.created_at).toLocaleTimeString()}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Button
                            onClick={() => openReportDetails(report)}
                            variant="outline"
                            size="sm"
                            className="flex items-center gap-2"
                          >
                            <Eye className="w-4 h-4" />
                            View
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                
                {filteredReports.length === 0 && (
                  <div className="text-center py-8">
                    <Flag className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                    <p className="text-slate-600 dark:text-slate-400">
                      {reports.length === 0 ? 'No reports found' : 'No reports match your filters'}
                    </p>
                              </div>
                )}
                              </div>
            </CardContent>
          </Card>
                              </div>
                            </div>

      {/* Report Details Modal */}
      {showDetailsModal && selectedReport && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-1 sm:p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg max-w-2xl w-full max-h-[98vh] sm:max-h-[90vh] overflow-y-auto overflow-x-hidden">
            <div className="p-4 sm:p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                  Report Details
                </h2>
                <Button
                  onClick={() => setShowDetailsModal(false)}
                  variant="ghost"
                  size="sm"
                >
                  <XCircle className="w-5 h-5" />
                </Button>
              </div>

              <div className="space-y-6">
                {/* Event Information */}
                            <div>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
                    <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100">
                      Event Information
                    </h3>
                    <Button
                      onClick={() => navigate(`/event/${selectedReport.event_id}`)}
                      variant="outline"
                      size="sm"
                      className="text-blue-600 border-blue-600 hover:bg-blue-50 w-full sm:w-auto"
                    >
                      <Eye className="w-4 h-4 mr-1" />
                      View Event
                    </Button>
                  </div>
                  <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 space-y-3">
                    <div>
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        Event Title
                      </label>
                      <p className="font-medium text-gray-900 dark:text-gray-100">
                        {selectedReport.event?.title || 'Unknown Event'}
                              </p>
                            </div>
                    
                    <div>
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        Event ID
                      </label>
                      <p className="text-sm text-gray-600 dark:text-gray-400 font-mono">
                        {selectedReport.event_id}
                      </p>
                          </div>

                    {selectedReport.event?.location && (
                      <div>
                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          Location
                        </label>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          📍 {selectedReport.event.location}
                        </p>
                            </div>
                          )}

                    {selectedReport.event?.start_date && (
                      <div>
                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          Event Date
                        </label>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          📅 {new Date(selectedReport.event.start_date).toLocaleDateString()}
                        </p>
                            </div>
                          )}
                  </div>
                        </div>

                {/* Event Host Information */}
                <div>
                  <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-3">
                    Event Host Details
                  </h3>
                  <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                    {selectedReport.event?.creator_id ? (
                          <div className="space-y-4">
                        <div className="flex flex-col gap-3">
                          <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
                              <User className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                            </div>
                                <div>
                              <p className="font-medium text-gray-900 dark:text-gray-100">
                                {selectedReport.host?.full_name || 'Event Host'}
                                  </p>
                              <p className="text-sm text-gray-500 dark:text-gray-400">
                                {selectedReport.host?.email || 'No email available'}
                                  </p>
                                </div>
                              </div>
                          <Button
                            onClick={() => navigate(`/admin/users?search=${selectedReport.host?.email || selectedReport.event.creator_id}`)}
                            variant="outline"
                            size="sm"
                            className="w-full text-blue-600 border-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                          >
                            <User className="w-4 h-4 mr-2" />
                            View Profile
                          </Button>
                            </div>

                        <div className="border-t border-gray-200 dark:border-gray-600 pt-3">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                              <label className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                                Full User ID
                              </label>
                              <p className="text-sm text-gray-600 dark:text-gray-400 font-mono bg-white dark:bg-gray-600 px-2 py-1 rounded border mt-1 break-all">
                                {selectedReport.event.creator_id}
                                  </p>
                                </div>
                            <div>
                              <label className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                                Account Type
                              </label>
                              <div className="mt-1">
                                <Badge variant="secondary" className="text-xs">
                                  Regular User
                                </Badge>
                              </div>
                                </div>
                              </div>
                            </div>

                        <div className="flex flex-col gap-2 pt-2">
                                <Button
                            onClick={() => navigate(`/admin/users?search=${selectedReport.host?.email || selectedReport.event.creator_id}`)}
                            variant="outline"
                                  size="sm"
                            className="w-full text-blue-600 border-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                                >
                            <User className="w-4 h-4 mr-2" />
                            View Full Profile
                                </Button>
                                <Button
                            onClick={() => navigate(`/admin/events?creator=${selectedReport.event.creator_id}`)}
                                  variant="outline"
                                  size="sm"
                            className="w-full text-green-600 border-green-600 hover:bg-green-50 dark:hover:bg-green-900/20"
                                >
                            <Calendar className="w-4 h-4 mr-2" />
                            View Their Events
                                </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-6">
                        <div className="w-12 h-12 bg-gray-100 dark:bg-gray-600 rounded-full flex items-center justify-center mx-auto mb-3">
                          <User className="w-6 h-6 text-gray-400" />
                        </div>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          Host information not available
                        </p>
                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                          The event creator data could not be loaded
                        </p>
                              </div>
                            )}
                  </div>
                </div>

                {/* Report Information */}
                <div>
                  <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-3">
                    Report Information
                  </h3>
                  <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          Reporter Name
                        </label>
                        <p className="text-gray-900 dark:text-gray-100">
                          {selectedReport.reporter?.full_name || 'Unknown User'}
                        </p>
                              </div>
                      <div>
                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          Reporter Email
                        </label>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          {selectedReport.reporter?.email || 'No email available'}
                        </p>
                      </div>
                    </div>
                    
                    <div>
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        Report Reason
                      </label>
                      <div className="mt-1">
                        <Badge variant="outline" className="text-red-600 border-red-600">
                          {getReasonLabel(selectedReport.report_reason)}
                        </Badge>
                              </div>
                          </div>
                    
                    <div>
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        Report Details
                      </label>
                      <div className="mt-1 p-3 bg-white dark:bg-gray-600 rounded-lg border">
                        <p className="text-gray-900 dark:text-gray-100 whitespace-pre-wrap text-sm">
                          {selectedReport.report_details || 'No details provided'}
                        </p>
                        </div>
                      </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          Report Status
                        </label>
                        <div className="mt-1">
                          {getStatusBadge(selectedReport.status)}
                    </div>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          Reported On
                        </label>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          {new Date(selectedReport.created_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    
                    {selectedReport.resolved_by && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                            Resolved By
                          </label>
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            {selectedReport.resolver?.full_name || 'Unknown Admin'}
                          </p>
                        </div>
                        <div>
                          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                            Resolved On
                          </label>
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            {selectedReport.resolved_at ? new Date(selectedReport.resolved_at).toLocaleString() : 'Not specified'}
                          </p>
                        </div>
                </div>
              )}
        </div>
      </div>

                {/* Admin Actions */}
            <div>
                  <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-3">
                    Admin Actions
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Action Taken
              </label>
                      <Select value={actionTaken} onValueChange={setActionTaken}>
                        <SelectTrigger className="mt-1">
                          <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No Action</SelectItem>
                          <SelectItem value="warning">Warning Sent</SelectItem>
                          <SelectItem value="event_removed">Event Removed</SelectItem>
                          <SelectItem value="user_suspended">User Suspended</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Admin Notes
              </label>
                      <textarea
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                        className="mt-1 w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                rows={4}
                        placeholder="Add notes about the action taken..."
              />
            </div>
          </div>
          </div>
              </div>

              <div className="flex flex-col sm:flex-row justify-end gap-3 mt-6">
                <Button
                  onClick={() => setShowDetailsModal(false)}
                  variant="outline"
                  className="w-full sm:w-auto"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleUpdateReport}
                  disabled={isUpdating}
                  className="bg-blue-600 hover:bg-blue-700 w-full sm:w-auto"
                >
                  {isUpdating ? "Updating..." : "Update Report"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminReports;
