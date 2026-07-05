import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Shield, 
  CheckCircle, 
  XCircle, 
  Clock, 
  Search, 
  Filter, 
  ArrowLeft,
  RefreshCw,
  Building2,
  User,
  Calendar,
  Mail,
  FileText,
  AlertTriangle,
  Eye,
  MoreHorizontal,
  Download,
  Edit,
  Trash2,
  TrendingUp,
  Users,
  Activity,
  Settings,
  Bell,
  ChevronRight,
  ExternalLink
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';

interface VerificationRequest {
  id: string;
  organization_name: string;
  organization_type: string;
  contact_email: string;
  contact_phone?: string;
  website?: string;
  description: string;
  documents: string[];
  status: 'pending' | 'approved' | 'rejected';
  submitted_by: string;
  submitted_at: string;
  reviewed_by?: string;
  reviewed_at?: string;
  admin_notes?: string;
  user_profile: {
    full_name: string;
    email: string;
    avatar_url?: string;
  };
}

const AdminVerifications = () => {
  const [verifications, setVerifications] = useState<VerificationRequest[]>([]);
  const [filteredVerifications, setFilteredVerifications] = useState<VerificationRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [selectedVerification, setSelectedVerification] = useState<VerificationRequest | null>(null);
  const [showApproveDialog, setShowApproveDialog] = useState(false);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [adminNotes, setAdminNotes] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const navigate = useNavigate();

  useEffect(() => {
    loadVerifications();
  }, []);

  useEffect(() => {
    filterVerifications();
  }, [verifications, searchQuery, statusFilter]);

  const loadVerifications = async () => {
    try {
      setIsLoading(true);
      
      // For now, we'll create mock data since the verification system isn't implemented yet
      // In the future, this would query a verification_requests table
      const mockVerifications: VerificationRequest[] = [
        {
          id: '1',
          organization_name: 'TechCorp Solutions',
          organization_type: 'Technology',
          contact_email: 'admin@techcorp.com',
          contact_phone: '+1-555-0123',
          website: 'https://techcorp.com',
          description: 'Leading technology solutions provider specializing in enterprise software and consulting services.',
          documents: ['business_license.pdf', 'tax_certificate.pdf'],
          status: 'pending',
          submitted_by: 'user1',
          submitted_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
          user_profile: {
            full_name: 'John Smith',
            email: 'john@techcorp.com',
            avatar_url: undefined
          }
        },
        {
          id: '2',
          organization_name: 'Green Earth Foundation',
          organization_type: 'Non-Profit',
          contact_email: 'info@greenearth.org',
          contact_phone: '+1-555-0456',
          website: 'https://greenearth.org',
          description: 'Environmental conservation organization focused on sustainable practices and community education.',
          documents: ['non_profit_certificate.pdf', 'annual_report.pdf'],
          status: 'approved',
          submitted_by: 'user2',
          submitted_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
          reviewed_by: 'admin1',
          reviewed_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
          admin_notes: 'Valid non-profit organization with good track record.',
          user_profile: {
            full_name: 'Sarah Johnson',
            email: 'sarah@greenearth.org',
            avatar_url: undefined
          }
        },
        {
          id: '3',
          organization_name: 'Local Community Center',
          organization_type: 'Community',
          contact_email: 'contact@communitycenter.org',
          contact_phone: '+1-555-0789',
          website: 'https://communitycenter.org',
          description: 'Community center providing educational programs and social services to local residents.',
          documents: ['community_license.pdf'],
          status: 'rejected',
          submitted_by: 'user3',
          submitted_at: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
          reviewed_by: 'admin1',
          reviewed_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
          admin_notes: 'Insufficient documentation provided. Please submit additional verification documents.',
          user_profile: {
            full_name: 'Mike Davis',
            email: 'mike@communitycenter.org',
            avatar_url: undefined
          }
        }
      ];

      setVerifications(mockVerifications);
    } catch (error) {
      console.error('Error loading verifications:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const filterVerifications = () => {
    let filtered = verifications;

    // Search filter
    if (searchQuery) {
      filtered = filtered.filter(verification =>
        verification.organization_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        verification.contact_email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        verification.user_profile.full_name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(verification => verification.status === statusFilter);
    }

    setFilteredVerifications(filtered);
  };

  const handleApproveVerification = async () => {
    if (!selectedVerification) return;

    try {
      // In the future, this would update the verification_requests table
      setVerifications(verifications.map(verification =>
        verification.id === selectedVerification.id
          ? {
              ...verification,
              status: 'approved' as const,
              reviewed_by: 'admin1', // This would be the current admin's ID
              reviewed_at: new Date().toISOString(),
              admin_notes: adminNotes
            }
          : verification
      ));

      setShowApproveDialog(false);
      setSelectedVerification(null);
      setAdminNotes('');
    } catch (error) {
      console.error('Error approving verification:', error);
    }
  };

  const handleRejectVerification = async () => {
    if (!selectedVerification || !adminNotes.trim()) return;

    try {
      // In the future, this would update the verification_requests table
      setVerifications(verifications.map(verification =>
        verification.id === selectedVerification.id
          ? {
              ...verification,
              status: 'rejected' as const,
              reviewed_by: 'admin1', // This would be the current admin's ID
              reviewed_at: new Date().toISOString(),
              admin_notes: adminNotes
            }
          : verification
      ));

      setShowRejectDialog(false);
      setSelectedVerification(null);
      setAdminNotes('');
    } catch (error) {
      console.error('Error rejecting verification:', error);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/20 dark:text-amber-300 dark:border-amber-800';
      case 'approved':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-300 dark:border-emerald-800';
      case 'rejected':
        return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/20 dark:text-red-300 dark:border-red-800';
      default:
        return 'bg-gray-50 text-gray-700 border-gray-200 dark:bg-gray-950/20 dark:text-gray-300 dark:border-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending':
        return <Clock className="w-4 h-4" />;
      case 'approved':
        return <CheckCircle className="w-4 h-4" />;
      case 'rejected':
        return <XCircle className="w-4 h-4" />;
      default:
        return <Clock className="w-4 h-4" />;
    }
  };

  const pendingCount = verifications.filter(v => v.status === 'pending').length;
  const approvedCount = verifications.filter(v => v.status === 'approved').length;
  const rejectedCount = verifications.filter(v => v.status === 'rejected').length;
  const totalCount = verifications.length;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
        {/* Header is now rendered globally in App.tsx */}
        <div className="flex">
          {/* Sidebar Skeleton */}
          <div className="w-64 bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 h-screen pt-16">
            <div className="p-6 space-y-6">
              <div className="h-8 bg-slate-200 dark:bg-slate-700 rounded animate-pulse"></div>
              <div className="space-y-3">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-10 bg-slate-200 dark:bg-slate-700 rounded animate-pulse"></div>
                ))}
              </div>
            </div>
          </div>
          
          {/* Main Content Skeleton */}
          <div className="flex-1 px-4 sm:px-6 lg:px-8 py-8 pt-20">
            <div className="space-y-6">
              <div className="h-8 bg-slate-200 dark:bg-slate-700 rounded w-1/3 animate-pulse"></div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-32 bg-slate-200 dark:bg-slate-700 rounded-lg animate-pulse"></div>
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
      
      <div className="flex">
        {/* Sidebar */}
        <div className="w-64 bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 h-screen pt-16 fixed left-0">
          <div className="p-6">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
                <Shield className="w-5 h-5 text-white" />
              </div>
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Admin Panel</h2>
            </div>
            
            <nav className="space-y-2">
              <Button
                variant={activeTab === 'overview' ? 'default' : 'ghost'}
                className="w-full justify-start"
                onClick={() => setActiveTab('overview')}
              >
                <Activity className="w-4 h-4 mr-3" />
                Overview
              </Button>
              <Button
                variant={activeTab === 'verifications' ? 'default' : 'ghost'}
                className="w-full justify-start"
                onClick={() => setActiveTab('verifications')}
              >
                <Shield className="w-4 h-4 mr-3" />
                Verifications
              </Button>
              <Button
                variant={activeTab === 'users' ? 'default' : 'ghost'}
                className="w-full justify-start"
                onClick={() => setActiveTab('users')}
              >
                <Users className="w-4 h-4 mr-3" />
                Users
              </Button>
              <Button
                variant={activeTab === 'settings' ? 'default' : 'ghost'}
                className="w-full justify-start"
                onClick={() => setActiveTab('settings')}
              >
                <Settings className="w-4 h-4 mr-3" />
                Settings
              </Button>
            </nav>

            <Separator className="my-6" />

            <div className="space-y-4">
              <h3 className="text-sm font-medium text-slate-500 dark:text-slate-400">Quick Stats</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600 dark:text-slate-300">Pending</span>
                  <Badge variant="secondary" className="bg-amber-100 text-amber-700 dark:bg-amber-950/20 dark:text-amber-300">
                    {pendingCount}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600 dark:text-slate-300">Approved</span>
                  <Badge variant="secondary" className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-300">
                    {approvedCount}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600 dark:text-slate-300">Rejected</span>
                  <Badge variant="secondary" className="bg-red-100 text-red-700 dark:bg-red-950/20 dark:text-red-300">
                    {rejectedCount}
                  </Badge>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 ml-64 px-4 sm:px-6 lg:px-8 py-8 pt-20">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
            <TabsContent value="overview" className="space-y-6">
              {/* Header */}
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Dashboard Overview</h1>
                  <p className="text-slate-600 dark:text-slate-400 mt-2">
                    Monitor verification requests and system activity
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Button variant="outline" size="sm" onClick={loadVerifications}>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Refresh
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => navigate('/admin')}>
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to Admin
                  </Button>
                </div>
              </div>

              {/* Stats Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <Card className="bg-gradient-to-br from-blue-500 to-blue-600 text-white">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-blue-100 text-sm font-medium">Total Requests</p>
                        <p className="text-3xl font-bold">{totalCount}</p>
                        <p className="text-blue-100 text-xs mt-1">All time</p>
                      </div>
                      <div className="w-12 h-12 bg-white/20 rounded-lg flex items-center justify-center">
                        <Shield className="w-6 h-6" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-gradient-to-br from-amber-500 to-amber-600 text-white">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-amber-100 text-sm font-medium">Pending Review</p>
                        <p className="text-3xl font-bold">{pendingCount}</p>
                        <p className="text-amber-100 text-xs mt-1">Awaiting action</p>
                      </div>
                      <div className="w-12 h-12 bg-white/20 rounded-lg flex items-center justify-center">
                        <Clock className="w-6 h-6" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-gradient-to-br from-emerald-500 to-emerald-600 text-white">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-emerald-100 text-sm font-medium">Approved</p>
                        <p className="text-3xl font-bold">{approvedCount}</p>
                        <p className="text-emerald-100 text-xs mt-1">Successfully verified</p>
                      </div>
                      <div className="w-12 h-12 bg-white/20 rounded-lg flex items-center justify-center">
                        <CheckCircle className="w-6 h-6" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-gradient-to-br from-red-500 to-red-600 text-white">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-red-100 text-sm font-medium">Rejected</p>
                        <p className="text-3xl font-bold">{rejectedCount}</p>
                        <p className="text-red-100 text-xs mt-1">Failed verification</p>
                      </div>
                      <div className="w-12 h-12 bg-white/20 rounded-lg flex items-center justify-center">
                        <XCircle className="w-6 h-6" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Progress Overview */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <TrendingUp className="w-5 h-5 text-emerald-600" />
                      Verification Progress
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span>Approval Rate</span>
                        <span className="font-medium">{totalCount > 0 ? Math.round((approvedCount / totalCount) * 100) : 0}%</span>
                      </div>
                      <Progress value={totalCount > 0 ? (approvedCount / totalCount) * 100 : 0} className="h-2" />
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span>Processing Rate</span>
                        <span className="font-medium">{totalCount > 0 ? Math.round(((totalCount - pendingCount) / totalCount) * 100) : 0}%</span>
                      </div>
                      <Progress value={totalCount > 0 ? ((totalCount - pendingCount) / totalCount) * 100 : 0} className="h-2" />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Activity className="w-5 h-5 text-blue-600" />
                      Recent Activity
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {verifications.slice(0, 3).map((verification) => (
                        <div key={verification.id} className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center">
                            <Building2 className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                              {verification.organization_name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {verification.status} • {new Date(verification.submitted_at).toLocaleDateString()}
                            </p>
                          </div>
                          <Badge className={getStatusColor(verification.status)}>
                            {getStatusIcon(verification.status)}
                            <span className="ml-1 capitalize">{verification.status}</span>
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="verifications" className="space-y-6">
              {/* Header */}
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Verification Requests</h1>
                  <p className="text-slate-600 dark:text-slate-400 mt-2">
                    Review and manage organization verification requests
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Button variant="outline" size="sm" onClick={loadVerifications}>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Refresh
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => navigate('/admin')}>
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to Admin
                  </Button>
                </div>
              </div>

              {/* Filters */}
              <Card>
                <CardContent className="p-6">
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="flex-1">
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <Input
                          placeholder="Search by organization name, contact email, or applicant name..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="pl-10"
                        />
                      </div>
                    </div>
                    <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as any)}>
                      <SelectTrigger className="w-[180px]">
                        <SelectValue placeholder="Filter by status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Status</SelectItem>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="approved">Approved</SelectItem>
                        <SelectItem value="rejected">Rejected</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>

              {/* Verifications Table */}
              <Card>
                <CardHeader>
                  <CardTitle>Requests ({filteredVerifications.length})</CardTitle>
                </CardHeader>
                <CardContent>
                  {filteredVerifications.length === 0 ? (
                    <div className="text-center py-12">
                      <Shield className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                      <p className="text-slate-500 dark:text-slate-400">No verification requests found</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Organization</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Contact</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Submitted</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredVerifications.map((verification) => (
                          <TableRow key={verification.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                            <TableCell>
                              <div className="flex items-center space-x-3">
                                <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
                                  <Building2 className="w-5 h-5 text-white" />
                                </div>
                                <div>
                                  <div className="font-medium text-slate-900 dark:text-slate-100">
                                    {verification.organization_name}
                                  </div>
                                  <div className="text-sm text-slate-500 dark:text-slate-400">
                                    {verification.user_profile.full_name}
                                  </div>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">{verification.organization_type}</Badge>
                            </TableCell>
                            <TableCell>
                              <div className="text-sm">
                                <div className="text-slate-900 dark:text-slate-100">{verification.contact_email}</div>
                                {verification.contact_phone && (
                                  <div className="text-slate-500 dark:text-slate-400">{verification.contact_phone}</div>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge className={getStatusColor(verification.status)}>
                                {getStatusIcon(verification.status)}
                                <span className="ml-1 capitalize">{verification.status}</span>
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="text-sm text-slate-500 dark:text-slate-400">
                                {new Date(verification.submitted_at).toLocaleDateString()}
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end space-x-2">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setSelectedVerification(verification)}
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                                {verification.status === 'pending' && (
                                  <>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => {
                                        setSelectedVerification(verification);
                                        setShowApproveDialog(true);
                                      }}
                                      className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/20"
                                    >
                                      <CheckCircle className="h-4 w-4" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => {
                                        setSelectedVerification(verification);
                                        setShowRejectDialog(true);
                                      }}
                                      className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/20"
                                    >
                                      <XCircle className="h-4 w-4" />
                                    </Button>
                                  </>
                                )}
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="sm">
                                      <MoreHorizontal className="h-4 w-4" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem>
                                      <Download className="h-4 w-4 mr-2" />
                                      Download Documents
                                    </DropdownMenuItem>
                                    <DropdownMenuItem>
                                      <Edit className="h-4 w-4 mr-2" />
                                      Edit Notes
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem className="text-red-600">
                                      <Trash2 className="h-4 w-4 mr-2" />
                                      Delete Request
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="users" className="space-y-6">
              <div className="text-center py-12">
                <Users className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-slate-900 dark:text-slate-100 mb-2">User Management</h3>
                <p className="text-slate-500 dark:text-slate-400">User management features coming soon...</p>
              </div>
            </TabsContent>

            <TabsContent value="settings" className="space-y-6">
              <div className="text-center py-12">
                <Settings className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-slate-900 dark:text-slate-100 mb-2">Settings</h3>
                <p className="text-slate-500 dark:text-slate-400">Settings panel coming soon...</p>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Approve Dialog */}
      <AlertDialog open={showApproveDialog} onOpenChange={setShowApproveDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Approve Verification</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to approve the verification request for {selectedVerification?.organization_name}?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <label className="block text-sm font-medium mb-2">
              Admin Notes (Optional)
            </label>
            <Textarea
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              placeholder="Add any notes about this approval..."
              className="resize-none"
              rows={3}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleApproveVerification}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              Approve Request
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reject Dialog */}
      <AlertDialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reject Verification</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to reject the verification request for {selectedVerification?.organization_name}?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <label className="block text-sm font-medium mb-2">
              Reason for Rejection *
            </label>
            <Textarea
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              placeholder="Please provide a reason for rejection..."
              className="resize-none"
              rows={3}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRejectVerification}
              disabled={!adminNotes.trim()}
              className="bg-red-600 hover:bg-red-700"
            >
              Reject Request
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AdminVerifications;
