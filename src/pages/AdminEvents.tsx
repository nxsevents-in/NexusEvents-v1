import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  Search,
  Filter,
  MoreHorizontal,
  Eye,
  Edit,
  Trash2,
  Pause,
  Play,
  Users,
  MapPin,
  Clock,
  ArrowLeft,
  RefreshCw,
  Download,
  BarChart3,
  TrendingUp,
  TrendingDown,
  Tag,
  AlertTriangle,
  Mail,
  Star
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';

interface Event {
  id: string;
  title: string;
  description: string;
  start_date: string;
  end_date: string;
  location: string;
  image_url?: string;
  capacity: number;
  current_attendees: number;
  status: 'active' | 'paused' | 'deleted';
  pause_reason?: string;
  created_at: string;
  creator_id: string;
  creator: {
    full_name: string;
    email: string;
    avatar_url?: string;
  };
  category: string;
  is_online: boolean;
  registration_deadline?: string;
  ticket_price?: number;
  is_featured?: boolean;
}

const AdminEvents = () => {
  const [events, setEvents] = useState<Event[]>([]);
  const [filteredEvents, setFilteredEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused' | 'deleted'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showPauseDialog, setShowPauseDialog] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [pauseReason, setPauseReason] = useState('');
  const [isPausing, setIsPausing] = useState(false);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();

  useEffect(() => {
    loadEvents();
  }, []);

  // Initialize filters from URL parameters
  useEffect(() => {
    const searchFromUrl = searchParams.get('search');
    const creatorFromUrl = searchParams.get('creator');

    if (searchFromUrl) {
      setSearchQuery(searchFromUrl);
    }

    if (creatorFromUrl) {
      setSearchQuery(creatorFromUrl);
    }
  }, []);

  useEffect(() => {
    filterEvents();
  }, [events, searchQuery, statusFilter, categoryFilter]);

  const loadEvents = async () => {
    try {
      setIsLoading(true);

      // Get all events
      const { data: eventsData, error } = await supabase
        .from('events')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Get attendee counts and creator information for each event
      const eventsWithDetails = await Promise.all(
        eventsData.map(async (event) => {
          // Get attendee count
          const { count: attendeeCount } = await supabase
            .from('event_attendees')
            .select('*', { count: 'exact', head: true })
            .eq('event_id', event.id);

          // Get creator profile
          const { data: creatorData } = await supabase
            .from('profiles')
            .select('full_name, email, avatar_url')
            .eq('user_id', event.creator_id)
            .single();

          return {
            id: event.id,
            title: event.title,
            description: event.description,
            start_date: event.start_date,
            end_date: event.end_date,
            location: event.location,
            image_url: event.image_url,
            capacity: event.capacity || 0,
            current_attendees: attendeeCount || 0,
            status: event.registration_paused ? 'paused' as const : 'active' as const,
            pause_reason: (event as any).pause_reason,
            created_at: event.created_at,
            creator_id: event.creator_id,
            creator: creatorData || {
              full_name: 'Unknown User',
              email: 'unknown@example.com',
              avatar_url: undefined
            },
            category: event.category || 'General',
            is_online: event.is_virtual || false,
            registration_deadline: (event as any).registration_deadline,
            ticket_price: event.ticket_price || 0,
            is_featured: (event as any).is_featured === true
          };
        })
      );

      setEvents(eventsWithDetails);
    } catch (error) {
      console.error('Error loading events:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const filterEvents = () => {
    let filtered = events;

    // Search filter
    if (searchQuery) {
      // Check if searchQuery is a creator ID (UUID format)
      const isCreatorId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(searchQuery);

      if (isCreatorId) {
        // Filter by creator ID
        filtered = filtered.filter(event => event.creator_id === searchQuery);
      } else {
        // Regular search filter
        filtered = filtered.filter(event =>
          event.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          event.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
          event.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
          event.creator.full_name.toLowerCase().includes(searchQuery.toLowerCase())
        );
      }
    }

    // Status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(event => event.status === statusFilter);
    }

    // Category filter
    if (categoryFilter !== 'all') {
      filtered = filtered.filter(event => event.category === categoryFilter);
    }

    setFilteredEvents(filtered);
  };

  const handleDeleteEvent = async () => {
    if (!selectedEvent) return;

    try {
      // For now, just update local state since status field doesn't exist in schema
      setEvents(events.map(event =>
        event.id === selectedEvent.id
          ? { ...event, status: 'deleted' as const }
          : event
      ));

      setShowDeleteDialog(false);
      setSelectedEvent(null);
    } catch (error) {
      console.error('Error deleting event:', error);
    }
  };

  const handlePauseEvent = async () => {
    if (!selectedEvent) return;

    try {
      setIsPausing(true);

      // Get current admin user
      const { data: { user: adminUser } } = await supabase.auth.getUser();
      if (!adminUser) {
        throw new Error('Admin user not found');
      }

      if (!selectedEvent.status || selectedEvent.status === 'active') {
        // Pause the event registration
        if (!pauseReason.trim() || pauseReason.trim().length < 10) {
          toast({
            title: "Error",
            description: "Please provide a detailed reason (minimum 10 characters) for pausing the event.",
            variant: "destructive",
          });
          return;
        }

        const { data, error } = await (supabase as any).rpc('pause_event_registration', {
          p_event_id: selectedEvent.id,
          p_pause_reason: pauseReason.trim(),
          p_admin_id: adminUser.id
        });

        if (error) {
          console.error('Pause function error:', error);
          throw error;
        }

        toast({
          title: "Event Registration Paused",
          description: `"${selectedEvent.title}" registration has been paused successfully. The event creator has been notified.`,
        });
      } else {
        // Resume the event registration
        const { data, error } = await (supabase as any).rpc('resume_event_registration', {
          p_event_id: selectedEvent.id,
          p_admin_id: adminUser.id
        });

        if (error) {
          console.error('Resume function error:', error);
          throw error;
        }

        toast({
          title: "Event Registration Resumed",
          description: `"${selectedEvent.title}" registration has been resumed successfully. The event creator has been notified.`,
        });
      }

      setShowPauseDialog(false);
      setSelectedEvent(null);
      setPauseReason('');
      loadEvents(); // Reload events to get updated data
    } catch (error) {
      console.error('Error updating event status:', error);

      let errorMessage = "Failed to update event status. Please try again.";

      if (error instanceof Error) {
        errorMessage = error.message;
      } else if (typeof error === 'object' && error !== null) {
        errorMessage = JSON.stringify(error);
      }

      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsPausing(false);
    }
  };


  const handleToggleFeatured = async (event: Event) => {
    try {
      const nextFeatured = !event.is_featured;
      const { error } = await supabase
        .from('events')
        .update({ is_featured: nextFeatured })
        .eq('id', event.id);

      if (error) throw error;
      setEvents((prev) =>
        prev.map((e) => (e.id === event.id ? { ...e, is_featured: nextFeatured } : e))
      );
      toast({
        title: nextFeatured ? "Event set as featured" : "Event removed from featured",
        description: nextFeatured
          ? `"${event.title}" will appear in the Featured section on Explore.`
          : `"${event.title}" is no longer featured.`,
      });
    } catch (err) {
      console.error(err);
      toast({
        title: "Error",
        description: "Failed to update featured status.",
        variant: "destructive",
      });
    }
  };

  const exportEvents = () => {
    const csvContent = [
      ['Title', 'Creator', 'Date', 'Location', 'Capacity', 'Attendees', 'Status', 'Category'],
      ...filteredEvents.map(event => [
        event.title,
        event.creator.full_name,
        new Date(event.start_date).toLocaleDateString(),
        event.location,
        event.capacity.toString(),
        event.current_attendees.toString(),
        event.status,
        event.category
      ])
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `events-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 dark:bg-green-900/20 text-green-800 dark:text-green-200 border-green-200 dark:border-green-700';
      case 'paused':
        return 'bg-slate-100 dark:bg-slate-900/20 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700';
      case 'deleted':
        return 'bg-red-100 dark:bg-red-900/20 text-red-800 dark:text-red-200 border-red-200 dark:border-red-700';
      default:
        return 'bg-slate-100 dark:bg-slate-900/20 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700';
    }
  };

  const getCapacityPercentage = (current: number, capacity: number) => {
    return Math.round((current / capacity) * 100);
  };

  const getCapacityColor = (percentage: number, capacity: number = 0) => {
    if (capacity === 0) return 'text-green-600 dark:text-green-400'; // Unlimited events are green
    if (percentage >= 90) return 'text-red-600 dark:text-red-400';
    if (percentage >= 75) return 'text-slate-600 dark:text-slate-400';
    return 'text-green-600 dark:text-green-400';
  };

  const categories = Array.from(new Set(events.map(event => event.category))).filter(Boolean);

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
          <Card className="mb-8 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
            <CardContent className="p-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <CardTitle className="text-3xl text-slate-900 dark:text-slate-100">
                    Event Management
                  </CardTitle>
                  <p className="text-slate-600 dark:text-slate-400 mt-2">
                    View all events, manage content, and monitor analytics
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={exportEvents}
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Export
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={loadEvents}
                  >
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Refresh
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 mb-6 sm:mb-8">
            <Card className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
              <CardContent className="p-3 sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400">Total Events</p>
                    <p className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-slate-100">{events.length}</p>
                  </div>
                  <div className="w-8 h-8 sm:w-12 sm:h-12 bg-blue-100 dark:bg-blue-900/20 rounded-lg flex items-center justify-center">
                    <Calendar className="w-4 h-4 sm:w-6 sm:h-6 text-blue-600 dark:text-blue-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
              <CardContent className="p-3 sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400">Active Events</p>
                    <p className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
                      {events.filter(e => e.status === 'active').length}
                    </p>
                  </div>
                  <div className="w-8 h-8 sm:w-12 sm:h-12 bg-green-100 dark:bg-green-900/20 rounded-lg flex items-center justify-center">
                    <Play className="w-4 h-4 sm:w-6 sm:h-6 text-green-600 dark:text-green-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
              <CardContent className="p-3 sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400">Total Attendees</p>
                    <p className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
                      {events.reduce((sum, event) => sum + event.current_attendees, 0)}
                    </p>
                  </div>
                  <div className="w-8 h-8 sm:w-12 sm:h-12 bg-purple-100 dark:bg-purple-900/20 rounded-lg flex items-center justify-center">
                    <Users className="w-4 h-4 sm:w-6 sm:h-6 text-purple-600 dark:text-purple-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
              <CardContent className="p-3 sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400">Avg. Capacity</p>
                    <p className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
                      {events.length > 0 ? Math.round(events.reduce((sum, event) => sum + getCapacityPercentage(event.current_attendees, event.capacity), 0) / events.length) : 0}%
                    </p>
                  </div>
                  <div className="w-8 h-8 sm:w-12 sm:h-12 bg-slate-100 dark:bg-slate-700 rounded-lg flex items-center justify-center">
                    <BarChart3 className="w-4 h-4 sm:w-6 sm:h-6 text-slate-600 dark:text-slate-400" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Filters */}
          <Card className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 mb-6">
            <CardContent className="p-6">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <Input
                      placeholder="Search events by title, description, location, or creator..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as any)}>
                    <SelectTrigger className="w-[140px]">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="paused">Paused</SelectItem>
                      <SelectItem value="deleted">Deleted</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={categoryFilter} onValueChange={(value) => setCategoryFilter(value)}>
                    <SelectTrigger className="w-[160px]">
                      <SelectValue placeholder="Category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Categories</SelectItem>
                      {categories.map(category => (
                        <SelectItem key={category} value={category}>{category}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Events List */}
          <Card className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
            <CardHeader>
              <CardTitle className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Events ({filteredEvents.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {filteredEvents.length === 0 ? (
                <div className="text-center py-12">
                  <Calendar className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                  <p className="text-slate-500 dark:text-slate-400">No events found</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredEvents.map((event) => {
                    const capacityPercentage = getCapacityPercentage(event.current_attendees, event.capacity);
                    return (
                      <div
                        key={event.id}
                        className="bg-slate-50/50 dark:bg-slate-700/50 rounded-lg border border-slate-200 dark:border-slate-600 overflow-hidden"
                      >
                        {/* Mobile Layout */}
                        <div className="block lg:hidden">
                          {/* Image and Status Row */}
                          <div className="flex items-start gap-3 p-3">
                            {/* Fixed Size Image */}
                            <div className="w-20 h-20 flex-shrink-0">
                              {event.image_url ? (
                                <img
                                  src={event.image_url}
                                  alt={event.title}
                                  className="w-full h-full object-cover rounded-lg"
                                />
                              ) : (
                                <div className="w-full h-full bg-slate-200 dark:bg-slate-600 rounded-lg flex items-center justify-center">
                                  <Calendar className="w-6 h-6 text-slate-400" />
                                </div>
                              )}
                            </div>

                            {/* Title and Status */}
                            <div className="flex-1 min-w-0">
                              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2 leading-relaxed">
                                {event.title}
                              </h3>
                              <div className="flex items-center gap-1 flex-wrap">
                                <Badge variant="outline" className={`text-xs ${getStatusColor(event.status)}`}>
                                  {event.status}
                                </Badge>
                                {event.is_featured && (
                                  <Badge variant="outline" className="text-xs bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-700">
                                    <Star className="w-3 h-3 mr-0.5 fill-current" />
                                    Featured
                                  </Badge>
                                )}
                                {event.is_online && (
                                  <Badge variant="outline" className="text-xs bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-700">
                                    Online
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Basic Info and Details Button */}
                          <div className="px-3 pb-3 space-y-2">
                            <div className="flex items-center gap-2 text-xs">
                              <Users className="w-3 h-3 text-slate-400 flex-shrink-0" />
                              <span className={`font-medium ${getCapacityColor(capacityPercentage, event.capacity)}`}>
                                {event.capacity === 0
                                  ? `${event.current_attendees} / Unlimited`
                                  : `${event.current_attendees}/${event.capacity} (${capacityPercentage}%)`
                                }
                              </span>
                            </div>
                          </div>

                          {/* Actions */}
                          <div className="flex items-center justify-between px-3 pb-3">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSelectedEvent(event);
                                setShowDetailsModal(true);
                              }}
                              className="h-7 text-xs border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:text-blue-600 dark:hover:text-blue-400"
                            >
                              View Details
                            </Button>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => navigate(`/event/${event.id}`)}
                                className="h-8 px-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                              >
                                <Eye className="w-3 h-3" />
                              </Button>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="sm" className="h-8 px-2">
                                    <MoreHorizontal className="w-3 h-3" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onClick={() => navigate(`/event/${event.id}`)}>
                                    <Eye className="w-4 h-4 mr-2" />
                                    View Event
                                  </DropdownMenuItem>
                                  {event.status === 'active' ? (
                                    <DropdownMenuItem
                                      onClick={() => {
                                        setSelectedEvent(event);
                                        setShowPauseDialog(true);
                                      }}
                                    >
                                      <Pause className="w-4 h-4 mr-2" />
                                      Pause Event
                                    </DropdownMenuItem>
                                  ) : event.status === 'paused' ? (
                                    <DropdownMenuItem
                                      onClick={() => {
                                        setSelectedEvent(event);
                                        setShowPauseDialog(true);
                                      }}
                                    >
                                      <Play className="w-4 h-4 mr-2" />
                                      Activate Event
                                    </DropdownMenuItem>
                                  ) : null}
                                  <DropdownMenuItem onClick={() => handleToggleFeatured(event)}>
                                    <Star className={`w-4 h-4 mr-2 ${event.is_featured ? 'fill-amber-500 text-amber-500' : ''}`} />
                                    {event.is_featured ? 'Remove from featured' : 'Set as featured'}
                                  </DropdownMenuItem>
                                  {event.status !== 'deleted' && (
                                    <DropdownMenuItem
                                      onClick={() => {
                                        setSelectedEvent(event);
                                        setShowDeleteDialog(true);
                                      }}
                                      className="text-red-600 dark:text-red-400"
                                    >
                                      <Trash2 className="w-4 h-4 mr-2" />
                                      Delete Event
                                    </DropdownMenuItem>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </div>
                        </div>

                        {/* Desktop Layout */}
                        <div className="hidden lg:flex lg:items-center gap-4 p-4">
                          {/* Event Image */}
                          <div className="w-24 h-24 flex-shrink-0">
                            {event.image_url ? (
                              <img
                                src={event.image_url}
                                alt={event.title}
                                className="w-full h-full object-cover rounded-lg"
                              />
                            ) : (
                              <div className="w-full h-full bg-slate-200 dark:bg-slate-600 rounded-lg flex items-center justify-center">
                                <Calendar className="w-8 h-8 text-slate-400" />
                              </div>
                            )}
                          </div>

                          {/* Event Info */}
                          <div className="flex-1 min-w-0">
                            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2 leading-relaxed">
                              {event.title}
                            </h3>
                            <div className="flex items-center gap-2 flex-wrap mb-2">
                              <Badge variant="outline" className={getStatusColor(event.status)}>
                                {event.status}
                              </Badge>
                              {event.is_featured && (
                                <Badge variant="outline" className="bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-700">
                                  <Star className="w-3 h-3 mr-0.5 fill-current" />
                                  Featured
                                </Badge>
                              )}
                              {event.is_online && (
                                <Badge variant="outline" className="bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-700">
                                  Online
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-sm">
                              <Users className="w-4 h-4 text-slate-400" />
                              <span className={`font-medium ${getCapacityColor(capacityPercentage, event.capacity)}`}>
                                {event.capacity === 0
                                  ? `${event.current_attendees} / Unlimited`
                                  : `${event.current_attendees}/${event.capacity} (${capacityPercentage}%)`
                                }
                              </span>
                            </div>
                          </div>

                          {/* Actions */}
                          <div className="flex items-center gap-2 lg:flex-shrink-0">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSelectedEvent(event);
                                setShowDetailsModal(true);
                              }}
                              className="text-xs border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:text-blue-600 dark:hover:text-blue-400"
                            >
                              View Details
                            </Button>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm">
                                  <MoreHorizontal className="w-4 h-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => navigate(`/event/${event.id}`)}>
                                  <Eye className="w-4 h-4 mr-2" />
                                  View Event
                                </DropdownMenuItem>
                                {event.status === 'active' ? (
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setSelectedEvent(event);
                                      setShowPauseDialog(true);
                                    }}
                                  >
                                    <Pause className="w-4 h-4 mr-2" />
                                    Pause Event
                                  </DropdownMenuItem>
                                ) : event.status === 'paused' ? (
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setSelectedEvent(event);
                                      setShowPauseDialog(true);
                                    }}
                                  >
                                    <Play className="w-4 h-4 mr-2" />
                                    Activate Event
                                  </DropdownMenuItem>
                                ) : null}
                                <DropdownMenuItem onClick={() => handleToggleFeatured(event)}>
                                  <Star className={`w-4 h-4 mr-2 ${event.is_featured ? 'fill-amber-500 text-amber-500' : ''}`} />
                                  {event.is_featured ? 'Remove from featured' : 'Set as featured'}
                                </DropdownMenuItem>
                                {event.status !== 'deleted' && (
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setSelectedEvent(event);
                                      setShowDeleteDialog(true);
                                    }}
                                    className="text-red-600 dark:text-red-400"
                                  >
                                    <Trash2 className="w-4 h-4 mr-2" />
                                    Delete Event
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Delete Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Event</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{selectedEvent?.title}"? This action cannot be undone.
              {selectedEvent?.ticket_price && selectedEvent.ticket_price > 0 && (
                <>
                  <br /><br />
                  <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3 mt-3">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 mt-0.5 flex-shrink-0" />
                      <div className="text-sm text-red-800 dark:text-red-200">
                        <p className="font-medium mb-1">⚠️ Paid Event Warning</p>
                        <p className="text-xs">
                          This is a paid event (₹{selectedEvent.ticket_price}). Deleting it will affect all paid attendees.
                          Consider contacting the event creator about refund arrangements before deletion.
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteEvent}
              className="bg-red-600 hover:bg-red-700"
            >
              Delete Event
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Pause/Activate Dialog */}
      <AlertDialog open={showPauseDialog} onOpenChange={setShowPauseDialog}>
        <AlertDialogContent className="w-[95vw] max-w-[500px] mx-auto rounded-xl">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {selectedEvent?.status === 'paused' ? 'Resume Event Registration' : 'Pause Event Registration'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {selectedEvent?.status === 'paused' ? (
                `Are you sure you want to activate "${selectedEvent?.title}"? The event will be live again and the creator will be notified.`
              ) : (
                `Are you sure you want to pause "${selectedEvent?.title}"? Please provide a reason for pausing the event.`
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {(!selectedEvent?.status || selectedEvent?.status === 'active') && (
            <div className="space-y-6 py-4">
              <div className="space-y-3">
                <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-orange-500" />
                  Reason for Pausing *
                </label>
                <Textarea
                  value={pauseReason}
                  onChange={(e) => setPauseReason(e.target.value)}
                  placeholder="Please provide a detailed reason for pausing this event. This will be shared with the event creator..."
                  className="min-h-[120px] resize-none border-gray-300 dark:border-gray-600 focus:border-orange-500 dark:focus:border-orange-400"
                  required
                />
                <div className="flex justify-between items-center">
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Minimum 10 characters required
                  </p>
                  <p className={`text-xs ${pauseReason.length >= 10 ? 'text-green-600 dark:text-green-400' : 'text-gray-500 dark:text-gray-400'}`}>
                    {pauseReason.length}/10 characters
                  </p>
                </div>
              </div>

              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border border-blue-200 dark:border-blue-700 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0">
                    <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center">
                      <Mail className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    </div>
                  </div>
                  <div className="flex-1">
                    <h4 className="font-medium text-blue-800 dark:text-blue-200 mb-2">
                      Notification will be sent to event creator
                    </h4>
                    <div className="space-y-2 text-sm text-blue-700 dark:text-blue-300">
                      <p>• The event creator will receive an immediate notification</p>
                      <p>• Your name and the reason will be included in the message</p>
                      <p>• They can contact support at <span className="font-mono bg-blue-100 dark:bg-blue-900/30 px-1 rounded text-xs">team@nxsevents.in</span></p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          <AlertDialogFooter className="flex-col sm:flex-row gap-2 pt-4">
            <AlertDialogCancel onClick={() => setPauseReason('')} className="w-full sm:w-auto">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handlePauseEvent}
              disabled={(!selectedEvent?.status || selectedEvent?.status === 'active') && (!pauseReason.trim() || pauseReason.trim().length < 10) || isPausing}
              className={(selectedEvent?.status === 'paused' ? 'bg-green-600 hover:bg-green-700' : 'bg-slate-600 hover:bg-slate-700') + ' w-full sm:w-auto'}
            >
              {isPausing ? 'Processing...' : selectedEvent?.status === 'paused' ? 'Resume' : 'Pause'} Event Registration
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Event Details Modal */}
      <AlertDialog open={showDetailsModal} onOpenChange={setShowDetailsModal}>
        <AlertDialogContent className="w-[95vw] max-w-[600px] mx-auto rounded-xl max-h-[90vh] overflow-y-auto overflow-x-hidden">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-semibold">
              Event Details
            </AlertDialogTitle>
          </AlertDialogHeader>

          {selectedEvent && (
            <div className="space-y-6 py-4 overflow-x-hidden">
              {/* Event Image */}
              {selectedEvent.image_url && (
                <div className="w-full h-48 rounded-lg overflow-hidden">
                  <img
                    src={selectedEvent.image_url}
                    alt={selectedEvent.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {/* Title and Status */}
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    {selectedEvent.title}
                  </h2>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className={getStatusColor(selectedEvent.status)}>
                      {selectedEvent.status}
                    </Badge>
                    {selectedEvent.is_online && (
                      <Badge variant="outline" className="bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-700">
                        Online
                      </Badge>
                    )}
                  </div>
                </div>
                <div
                  className="text-slate-600 dark:text-slate-400 leading-relaxed prose prose-sm max-w-none prose-gray dark:prose-invert [&_p]:text-slate-600 [&_p]:dark:text-slate-400 [&_strong]:text-slate-600 [&_strong]:dark:text-slate-400 [&_em]:text-slate-600 [&_em]:dark:text-slate-400 [&_ul]:text-slate-600 [&_ul]:dark:text-slate-400 [&_ol]:text-slate-600 [&_ol]:dark:text-slate-400 [&_li]:text-slate-600 [&_li]:dark:text-slate-400 [&_blockquote]:text-slate-600 [&_blockquote]:dark:text-slate-400"
                  dangerouslySetInnerHTML={{ __html: selectedEvent.description }}
                />
              </div>

              {/* Event Information Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {/* Date & Time */}
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Clock className="w-4 h-4" />
                    Date & Time
                  </h3>
                  <div className="space-y-2 text-sm">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">Start:</span>
                      <span className="ml-2 text-slate-700 dark:text-slate-300">
                        {new Date(selectedEvent.start_date).toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">End:</span>
                      <span className="ml-2 text-slate-700 dark:text-slate-300">
                        {new Date(selectedEvent.end_date).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Location */}
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <MapPin className="w-4 h-4" />
                    Location
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-slate-300">
                    {selectedEvent.location}
                  </p>
                </div>

                {/* Capacity */}
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Users className="w-4 h-4" />
                    Capacity
                  </h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Current:</span>
                      <span className={`font-medium ${getCapacityColor(getCapacityPercentage(selectedEvent.current_attendees, selectedEvent.capacity), selectedEvent.capacity)}`}>
                        {selectedEvent.capacity === 0
                          ? `${selectedEvent.current_attendees} / Unlimited`
                          : `${selectedEvent.current_attendees}/${selectedEvent.capacity}`
                        }
                      </span>
                    </div>
                    {selectedEvent.capacity > 0 && (
                      <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
                        <div
                          className={`h-2 rounded-full ${getCapacityColor(getCapacityPercentage(selectedEvent.current_attendees, selectedEvent.capacity), selectedEvent.capacity).includes('red') ? 'bg-red-500' : getCapacityColor(getCapacityPercentage(selectedEvent.current_attendees, selectedEvent.capacity), selectedEvent.capacity).includes('yellow') ? 'bg-yellow-500' : 'bg-green-500'}`}
                          style={{ width: `${getCapacityPercentage(selectedEvent.current_attendees, selectedEvent.capacity)}%` }}
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Category */}
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Tag className="w-4 h-4" />
                    Category
                  </h3>
                  <Badge variant="secondary" className="w-fit">
                    {selectedEvent.category}
                  </Badge>
                </div>
              </div>

              {/* Admin Pause Reason (if applicable) */}
              {selectedEvent.status === 'paused' && selectedEvent.pause_reason && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-orange-500" />
                    Pause Reason
                  </h3>
                  <div className="p-3 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-lg">
                    <p className="text-sm text-orange-700 dark:text-orange-300">
                      {selectedEvent.pause_reason}
                    </p>
                  </div>
                </div>
              )}

              {/* Event Creator */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Event Creator
                </h3>
                <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                  <ProfileImage
                    avatarUrl={selectedEvent.creator.avatar_url}
                    fullName={selectedEvent.creator.full_name}
                    email={selectedEvent.creator.email}
                    size="md"
                  />
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">
                      {selectedEvent.creator.full_name}
                    </p>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      {selectedEvent.creator.email}
                    </p>
                  </div>
                </div>
              </div>

              {/* Event Stats */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Event Statistics
                </h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="text-center p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                    <div className="text-lg font-bold text-slate-900 dark:text-slate-100">
                      {selectedEvent.current_attendees}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400">Attendees</div>
                  </div>
                  <div className="text-center p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                    <div className="text-lg font-bold text-slate-900 dark:text-slate-100">
                      {selectedEvent.capacity === 0
                        ? 'Unlimited'
                        : `${getCapacityPercentage(selectedEvent.current_attendees, selectedEvent.capacity)}%`
                      }
                    </div>
                    <div className="text-slate-500 dark:text-slate-400">Capacity</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel>Close</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => navigate(`/event/${selectedEvent?.id}`)}
              className="bg-blue-600 hover:bg-blue-700"
            >
              View Full Event
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AdminEvents;
