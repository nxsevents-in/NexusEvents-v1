import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { trackEventShare } from '@/utils/analyticsTracking';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from '@/components/ui/drawer';
import { Switch } from '@/components/ui/switch';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  Share2,
  Edit,
  Trash2,
  Settings,
  Check,
  X,
  Search,
  Filter,
  Music,
  Download,
  ExternalLink,
  User,
  QrCode,
  Ticket,
  TicketX,
  Copy,
  Eye,
  EyeOff,
  Pause,
  Play,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Mail,
  MessageSquare,
  Share,
  CheckSquare,
  List,
  Plus,
  Camera,
  Monitor,
  FileSpreadsheet,
  FileText,
  ChevronDown,
  TrendingUp,
  ArrowUpRight,
  Info,
  ScanLine,
  Trophy,
  Files,
  Tag
} from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import TimelineManager from '@/components/TimelineManager';
import WaitlistManager from '@/components/WaitlistManager';
import { FileTypeIcon } from '@/icons/fileTypes';
import { User as UserType } from "@supabase/supabase-js";
import { QRCodeCanvas } from "qrcode.react";
import QRScanner from "@/components/QRScanner";
import { HostManagement } from "@/components/HostManagement";
import html2canvas from 'html2canvas';
import QRCodeComponent from '@/components/QRCode';
import * as XLSX from 'xlsx';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import EnhancedQRScanner from "@/components/EnhancedQRScanner";
import { Skeleton } from "@/components/ui/skeleton";
import { ProfileImage } from "@/components/ProfileImage";
import PaymentVerificationTab from "@/components/PaymentVerificationTab";
import PaymentHistoryTab from "@/components/PaymentHistoryTab";
import ImageViewerModal from "@/components/ImageViewerModal";
import { Loader } from "@/components/ui/loader";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { FeedbackReminderService } from "@/utils/feedbackReminders";
import EventTicketView from "@/components/EventTicketView";
import { getStoragePublicUrl } from "@/utils/supabaseUrl";
import FeedbackFormBuilderModal from "@/components/FeedbackFormBuilderModal";
import { useNotificationsContext } from "@/contexts/NotificationsContext";
import EventAnalytics from "@/components/EventAnalytics";
import CouponManagement from "@/components/CouponManagement";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useHaptics } from '@/hooks/useHaptics';
import { toast as sonner } from 'sonner';
import { getEventBySlugOrId, getEventShareUrl, isUuid } from '@/utils/eventSlug';
import { fetchWithCSRF } from '@/utils/csrfProtection';
import { NotificationService } from '@/utils/notificationService';
import { copyToClipboard as copyAction } from '@/utils/clipboard';
import { isMultiDayEvent, getEventDayDates, getCurrentEventDay, type EventDay } from '@/utils/multiDayUtils';
import { cn } from '@/lib/utils';

const EventManage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [user, setUser] = useState<UserType | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'attendees' | 'resources' | 'certificates' | 'payments' | 'feedback' | 'analytics' | 'timeline' | 'waitlist'>(
    (searchParams.get('tab') as any) || 'overview'
  );
  const [paymentSubTab, setPaymentSubTab] = useState<'verification' | 'history'>(() => {
    const saved = localStorage.getItem('nx_payment_subtab');
    return (saved as 'verification' | 'history') || 'verification';
  });
  const [eventData, setEventData] = useState<any>(null);
  const [attendees, setAttendees] = useState<any[]>([]);
  const [filteredAttendees, setFilteredAttendees] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [hostData, setHostData] = useState<any>(null);
  const [copied, setCopied] = useState(false);
  const [eventIdCopied, setEventIdCopied] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isPauseLoading, setIsPauseLoading] = useState(false);
  const [showCheckInModal, setShowCheckInModal] = useState(false);
  const [checkedInGuests, setCheckedInGuests] = useState<Set<string>>(new Set());
  const [checkInTimestamps, setCheckInTimestamps] = useState<Record<string, string>>({});
  const [earlyCheckIns, setEarlyCheckIns] = useState<Set<string>>(new Set());
  // Multi-day check-in support
  const [selectedCheckInDay, setSelectedCheckInDay] = useState<number>(1);
  const [allCheckInsData, setAllCheckInsData] = useState<any[]>([]);
  const [showQRScanner, setShowQRScanner] = useState(false);
  const [showQRCode, setShowQRCode] = useState(false);
  const [showQRScanResult, setShowQRScanResult] = useState(false);
  const [scannedAttendee, setScannedAttendee] = useState<any>(null);
  const [isInvalidTicket, setIsInvalidTicket] = useState(false);
  const [scannedTicketId, setScannedTicketId] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [showAttendeeModal, setShowAttendeeModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [selectedAttendee, setSelectedAttendee] = useState<any>(null);
  const [attendeeCustomFields, setAttendeeCustomFields] = useState<any[]>([]);
  const [lastCheckedInAttendee, setLastCheckedInAttendee] = useState<{ name: string, time: string } | null>(null);
  const attendeeModalCleanupTimerRef = useRef<number | null>(null);
  const ATTENDEE_MODAL_EXIT_ANIMATION_MS = 260;

  const scheduleAttendeeModalCleanup = () => {
    if (attendeeModalCleanupTimerRef.current) {
      window.clearTimeout(attendeeModalCleanupTimerRef.current);
      attendeeModalCleanupTimerRef.current = null;
    }
    attendeeModalCleanupTimerRef.current = window.setTimeout(() => {
      setSelectedAttendee(null);
      setAttendeeCustomFields([]);
      attendeeModalCleanupTimerRef.current = null;
    }, ATTENDEE_MODAL_EXIT_ANIMATION_MS);
  };
  const [showFeedbackBuilder, setShowFeedbackBuilder] = useState(false);
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);
  const { loadNotifications } = useNotificationsContext();
  const [downloadFormat, setDownloadFormat] = useState<'csv' | 'xlsx' | 'google'>('csv');
  const [filterStatus, setFilterStatus] = useState<'all' | 'checked-in' | 'not-checked-in' | 'early-check-in'>('all');
  const [sortBy, setSortBy] = useState<'name' | 'email' | 'registration-time' | 'check-in-time'>('registration-time');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackRows, setFeedbackRows] = useState<Array<{ id: string; user_id: string; created_at: string; answers: number; full_name?: string; email?: string; avatar_url?: string }>>([]);
  const [showResponseModal, setShowResponseModal] = useState(false);
  const [responseDetails, setResponseDetails] = useState<{ id: string; user_id: string; created_at: string; items: Array<{ question: string; answer: string }> } | null>(null);
  type ResourceVisibility = 'logged_in' | 'registered';
  type ResourceFile = {
    name: string;
    url: string;
    key: string;
    size: number;
    lastModified: string | null;
    displayName?: string | null;
    visibility?: ResourceVisibility;
    metaId?: string;
  };

  const attendeesRef = useRef<any[]>([]);
  useEffect(() => { attendeesRef.current = attendees; }, [attendees]);

  const [resourceFiles, setResourceFiles] = useState<ResourceFile[]>([]);
  const [isLoadingResources, setIsLoadingResources] = useState(false);
  const [isUploadingResources, setIsUploadingResources] = useState(false);
  const [resourceUploadMessage, setResourceUploadMessage] = useState<string | null>(null);
  const navigate = useNavigate();
  const { eventId } = useParams();
  const haptics = useHaptics();
  const { toast } = useToast();
  const resourceEventId = (eventData as any)?.slug || eventData?.id || eventId || '';
  const [certConfig, setCertConfig] = useState<any>(null);
  const [loadingCertConfig, setLoadingCertConfig] = useState(true);
  const [isUpdatingCertVisibility, setIsUpdatingCertVisibility] = useState(false);
  const [newCertRecipient, setNewCertRecipient] = useState('');
  const [newCertFile, setNewCertFile] = useState<File | null>(null);
  const [isAddingAttendeeCert, setIsAddingAttendeeCert] = useState<string | null>(null);
  const [attendeeCertsMap, setAttendeeCertsMap] = useState<Record<string, any[]>>({});

  const [isPaidTickets, setIsPaidTickets] = useState(false);
  const [ticketPrice, setTicketPrice] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<"upi" | "offline" | "both">("upi");
  const [upiId, setUpiId] = useState("");
  const [offlineInstructions, setOfflineInstructions] = useState("");
  const [isCancellable, setIsCancellable] = useState(true);
  const [isSavingPaymentConfig, setIsSavingPaymentConfig] = useState(false);
  const [showCouponConflictDialog, setShowCouponConflictDialog] = useState(false);
  const [conflictingCouponsList, setConflictingCouponsList] = useState<any[]>([]);

  const handleUpdatePaymentConfiguration = async () => {
    if (!eventData?.id) return;

    setIsSavingPaymentConfig(true);
    haptics.tap();
    console.log('Starting payment configuration update...');

    let conflictDetected = false;
    try {
      const currentPrice = isPaidTickets ? parseFloat(ticketPrice) || 0 : 0;

      // Check for conflicting coupons first (Method 2)
      if (isPaidTickets) {
        let activeCoupons = [];
        const { data, error: fetchErr } = await supabase
          .from('coupons')
          .select('code, discount_type, discount_value, is_active')
          .eq('event_id', eventData.id)
          .eq('is_active', true);

        if (fetchErr) {
          console.warn('Coupon conflict check skipped (migration missing or DB error):', fetchErr);
        } else {
          activeCoupons = data || [];
          const conflicts = activeCoupons.filter((c: any) =>
            c.discount_type === 'rs' && c.discount_value > currentPrice
          );

          if (conflicts.length > 0 && !showCouponConflictDialog) {
            setConflictingCouponsList(conflicts);
            setShowCouponConflictDialog(true);
            conflictDetected = true;
            setIsSavingPaymentConfig(false);
            return;
          }
        }
      }

      console.log('Proceeding to update events table...');
      const upiIdToSave = isPaidTickets && (paymentMethod === "upi" || paymentMethod === "both") ? upiId : null;
      const offlineInstructionsToSave = isPaidTickets && (paymentMethod === "offline" || paymentMethod === "both") ? offlineInstructions : null;

      const { error } = await supabase
        .from('events')
        .update({
          ticket_price: isPaidTickets ? parseFloat(ticketPrice) || 0 : 0,
          upi_id: upiIdToSave,
          payment_method: isPaidTickets ? paymentMethod : "upi",
          offline_instructions: offlineInstructionsToSave,
          is_cancellable: isCancellable,
          payment_verification_required: isPaidTickets,
          is_free: !isPaidTickets,
        })
        .eq('id', eventData.id);

      if (error) throw error;

      // Update local event data
      setEventData((prev: any) => ({
        ...prev,
        ticket_price: isPaidTickets ? parseFloat(ticketPrice) || 0 : 0,
        upi_id: upiIdToSave,
        payment_method: isPaidTickets ? paymentMethod : "upi",
        offline_instructions: offlineInstructionsToSave,
        is_cancellable: isCancellable,
        payment_verification_required: isPaidTickets,
        is_free: !isPaidTickets,
      }));

      haptics.success();
      toast({
        title: "Configuration updated",
        description: "Payment settings have been saved successfully.",
      });
    } catch (error: any) {
      console.error('Error updating payment config:', error);
      haptics.error();
      toast({
        title: "Update failed",
        description: error.message || "Failed to save payment settings.",
        variant: "destructive",
      });
    } finally {
      setIsSavingPaymentConfig(false);
      if (conflictDetected) {
        // Keep the dialog open, loading already set to false
      } else if (showCouponConflictDialog) {
        // We just successfully saved AFTER the user confirmed the conflict
        setShowCouponConflictDialog(false);
      }
    }
  };

  const getResourceIconSrc = (fileName: string) => {
    const ext = (fileName.split('.').pop() || '').toLowerCase();
    if (ext === 'pdf') return '/assets/icons/file-types/pdf.svg';
    if (ext === 'png') return '/assets/icons/file-types/png.svg';
    if (['jpg', 'jpeg', 'webp', 'gif', 'heic', 'heif'].includes(ext)) return '/assets/icons/file-types/jpg.svg';
    if (ext === 'svg') return '/assets/icons/file-types/svg.svg';
    if (ext === 'csv') return '/assets/icons/file-types/csv.svg';
    if (['xls', 'xlsx'].includes(ext)) return '/assets/icons/file-types/xls.svg';
    if (['mp4', 'mov', 'webm', 'mkv'].includes(ext)) return '/assets/icons/file-types/mp4.svg';
    if (['doc', 'docx'].includes(ext)) return '/assets/icons/file-types/doc.svg';
    if (['ppt', 'pptx'].includes(ext)) return '/assets/icons/file-types/ppt.svg';
    if (['txt', 'md'].includes(ext)) return '/assets/icons/file-types/txt.svg';
    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return '/assets/icons/file-types/zip.svg';
    return '/assets/icons/file-types/file.svg';
  };

  const getResourceDisplayName = (rawName: string) => {
    const stripped = rawName.replace(/^\d+_[a-z0-9]+_/, '');
    return stripped || rawName;
  };

  const getEffectiveVisibility = (file: ResourceFile): ResourceVisibility => {
    if (file.visibility === 'logged_in' || file.visibility === 'registered') {
      return file.visibility;
    }
    return (eventData as any)?.resources_registered_only ? 'registered' : 'logged_in';
  };

  const isSupportedResourceFile = (file: File) => {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const supportedExts = [
      'pdf',
      'png',
      'jpg',
      'jpeg',
      'webp',
      'gif',
      'svg',
      'heic',
      'heif',
      'csv',
      'xls',
      'xlsx',
      'mp4',
      'mov',
      'webm',
      'mkv',
      'doc',
      'docx',
      'ppt',
      'pptx',
      'txt',
      'md',
      'zip',
      'rar',
      '7z',
      'tar',
      'gz',
    ];
    if (supportedExts.includes(ext)) return true;
    const mime = (file.type || '').toLowerCase();
    const supportedMimePrefixes = [
      'image/',
      'application/pdf',
      'text/',
      'application/vnd.openxmlformats-officedocument',
      'application/vnd.ms-excel',
      'application/vnd.ms-powerpoint',
      'application/zip',
      'video/',
    ];
    return supportedMimePrefixes.some((prefix) => mime.startsWith(prefix));
  };


  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        const newUser = session?.user ?? null;
        setUser(prev => (prev?.id === newUser?.id ? prev : newUser));
        if (!session) {
          navigate("/auth");
        }
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      const newUser = session?.user ?? null;
      setUser(prev => (prev?.id === newUser?.id ? prev : newUser));
      if (!session) {
        navigate("/auth");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  // Mobile detection
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);

    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Load feedback rows when feedback tab active
  useEffect(() => {
    const loadFeedback = async () => {
      try {
        if (activeTab !== 'feedback' || !eventData?.id) return;
        setFeedbackLoading(true);
        const { data: form } = await (supabase as any)
          .from('feedback_forms')
          .select('id')
          .eq('event_id', eventData.id)
          .single();
        if (!form?.id) { setFeedbackRows([]); return; }
        const { data: responses } = await (supabase as any)
          .from('feedback_responses')
          .select('id, user_id, created_at')
          .eq('form_id', form.id)
          .order('created_at', { ascending: false });
        const respIds = (responses || []).map((r: any) => r.id);
        let answers: any[] = [];
        if (respIds.length) {
          const { data: ans } = await (supabase as any)
            .from('feedback_answers')
            .select('response_id')
            .in('response_id', respIds);
          answers = ans || [];
        }
        // Load profile data for responders
        const userIds = Array.from(new Set(((responses || []) as any[]).map(r => r.user_id).filter(Boolean)));
        let profilesByUser: Record<string, any> = {};
        if (userIds.length) {
          const { data: profs } = await (supabase as any)
            .from('profiles')
            .select('user_id, full_name, email, avatar_url')
            .in('user_id', userIds);
          (profs || []).forEach((p: any) => { profilesByUser[p.user_id] = p; });
        }
        const countByResp: Record<string, number> = {};
        answers.forEach((a: any) => { countByResp[a.response_id] = (countByResp[a.response_id] || 0) + 1; });
        setFeedbackRows((responses || []).map((r: any) => ({
          id: r.id,
          user_id: r.user_id,
          created_at: r.created_at,
          answers: countByResp[r.id] || 0,
          full_name: profilesByUser[r.user_id]?.full_name,
          email: profilesByUser[r.user_id]?.email,
          avatar_url: profilesByUser[r.user_id]?.avatar_url
        })));
      } finally {
        setFeedbackLoading(false);
      }
    };
    loadFeedback();
  }, [activeTab, eventData?.id]);

  useEffect(() => {
    const refreshCertConfig = async () => {
      const id = eventData?.id || eventId;
      if (activeTab === 'certificates' && id) {
        try {
          const { data } = await supabase
            .from('event_certificates')
            .select('*')
            .eq('event_id', id)
            .maybeSingle();
          setCertConfig(data);
        } catch (err) {
          console.error('Error refreshing cert config:', err);
        } finally {
          setLoadingCertConfig(false);
        }
      }
    };

    const fetchAttendeeAdditionalCerts = async () => {
      const id = eventData?.id || eventId;
      if (activeTab === 'certificates' && id) {
        try {
          const { data, error } = await supabase
            .from('event_additional_certificates')
            .select('*')
            .eq('event_id', id);

          if (!error && data) {
            const map: Record<string, any[]> = {};
            data.forEach(cert => {
              const key = cert.attendee_id || 'unlinked';
              if (!map[key]) map[key] = [];
              map[key].push(cert);
            });
            setAttendeeCertsMap(map);
          }
        } catch (err) {
          console.error('Error fetching certificates:', err);
        }
      }
    };

    refreshCertConfig();
    fetchAttendeeAdditionalCerts();
  }, [activeTab, eventData?.id, eventId]);

  const openResponseDetails = async (respId: string) => {
    try {
      const row = feedbackRows.find(r => r.id === respId);
      if (!row) return;
      const { data: ans } = await (supabase as any)
        .from('feedback_answers')
        .select('question_id, answer_text, answer_options, feedback_questions!inner(question_text)')
        .eq('response_id', respId);
      const items = (ans || []).map((a: any) => ({
        question: a.feedback_questions?.question_text || '',
        answer: a.answer_text || (a.answer_options || []).join(', ')
      }));
      setResponseDetails({ id: row.id, user_id: row.user_id, created_at: row.created_at, items });
      setShowResponseModal(true);
    } catch { }
  };

  // Download helpers for Feedback tab
  const downloadFeedbackExcel = async () => {
    const { data: formData } = await (supabase as any)
      .from('feedback_forms')
      .select('id')
      .eq('event_id', eventData.id)
      .single();
    const formId = formData?.id;
    if (!formId) return;

    // Get questions to map question_id to question text
    const { data: questions } = await (supabase as any)
      .from('feedback_questions')
      .select('id, question_text, question_type, display_order')
      .eq('form_id', formId)
      .order('display_order');

    // Get responses
    const { data: responses } = await (supabase as any)
      .from('feedback_responses')
      .select('id, user_id, created_at')
      .eq('form_id', formId)
      .order('created_at');

    // Get user profiles for all response users
    const userIds = responses?.map((r: any) => r.user_id) || [];
    const { data: profiles } = await (supabase as any)
      .from('profiles')
      .select('user_id, full_name, email, avatar_url')
      .in('user_id', userIds);

    // Create profile map
    const profileMap = new Map(profiles?.map((p: any) => [p.user_id, p]) || []);

    // Add profile data to responses
    const responsesWithProfiles = responses?.map((response: any) => {
      const profile = profileMap.get(response.user_id);
      return {
        ...response,
        profile
      };
    }) || [];

    // Get all answers
    const { data: answers } = await (supabase as any)
      .from('feedback_answers')
      .select('response_id, question_id, answer_text, answer_options')
      .in('response_id', responses?.map((r: any) => r.id) || []);

    // Create question map
    const questionMap = new Map(questions?.map((q: any) => [q.id, q]) || []);

    // Create response map
    const responseMap = new Map(responses?.map((r: any) => [r.id, r]) || []);

    // Group answers by response
    const answersByResponse = new Map();
    answers?.forEach((a: any) => {
      if (!answersByResponse.has(a.response_id)) {
        answersByResponse.set(a.response_id, []);
      }
      answersByResponse.get(a.response_id).push(a);
    });

    // Create CSV rows
    const headers = ['Serial No', 'Name', 'Phone', 'Email', 'Time Submitted'];
    questions?.forEach((q: any) => {
      headers.push(`Question ${q.display_order + 1}: ${q.question_text}`);
    });

    const rows = [headers];
    responsesWithProfiles?.forEach((response: any, index: number) => {
      const userAnswers = answersByResponse.get(response.id) || [];
      const row = [
        index + 1,
        response.profile?.full_name || 'N/A',
        'N/A', // Phone number not available in profiles table
        response.profile?.email || 'N/A',
        new Date(response.created_at).toLocaleString()
      ];

      questions?.forEach((q: any) => {
        const answer = userAnswers.find((a: any) => a.question_id === q.id);
        let answerText = 'N/A';
        if (answer) {
          if (q.question_type === 'text') {
            answerText = answer.answer_text || 'N/A';
          } else if (q.question_type === 'mcq') {
            answerText = answer.answer_options?.join(', ') || 'N/A';
          } else if (q.question_type === 'checkbox') {
            answerText = answer.answer_options?.join(', ') || 'N/A';
          }
        }
        row.push(answerText);
      });

      rows.push(row);
    });

    const ws = XLSX.utils.aoa_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Feedback');
    XLSX.writeFile(wb, 'feedback.xlsx');
  };

  const downloadFeedbackCSV = async () => {
    try {
      const { data: formData, error: formError } = await (supabase as any)
        .from('feedback_forms')
        .select('id')
        .eq('event_id', eventData.id)
        .single();

      if (formError) {
        toast.error('Error fetching feedback form');
        return;
      }

      const formId = formData?.id;
      if (!formId) {
        toast.error('No feedback form found for this event');
        return;
      }

      // Get questions
      const { data: questions, error: questionsError } = await (supabase as any)
        .from('feedback_questions')
        .select('id, question_text, question_type, display_order')
        .eq('form_id', formId)
        .order('display_order');

      if (questionsError) {
        toast.error('Error fetching questions');
        return;
      }

      // Get responses
      const { data: responses, error: responsesError } = await (supabase as any)
        .from('feedback_responses')
        .select('id, user_id, created_at')
        .eq('form_id', formId)
        .order('created_at');

      if (responsesError) {
        toast.error('Error fetching responses');
        return;
      }

      if (!responses || responses.length === 0) {
        toast.error('No feedback responses found');
        return;
      }

      // Get user profiles for all response users
      const userIds = responses.map((r: any) => r.user_id);
      const { data: profiles, error: profilesError } = await (supabase as any)
        .from('profiles')
        .select('user_id, full_name, email, avatar_url')
        .in('user_id', userIds);

      if (profilesError) {
        toast.error('Error fetching user profiles');
        return;
      }

      // Create profile map
      const profileMap = new Map(profiles?.map((p: any) => [p.user_id, p]) || []);

      // Add profile data to responses
      const responsesWithProfiles = responses.map((response: any) => ({
        ...response,
        profile: profileMap.get(response.user_id)
      }));

      // Get all answers
      const responseIds = responses.map((r: any) => r.id);
      const { data: answers, error: answersError } = await (supabase as any)
        .from('feedback_answers')
        .select('response_id, question_id, answer_text, answer_options')
        .in('response_id', responseIds);

      if (answersError) {
        toast.error('Error fetching answers');
        return;
      }

      // Group answers by response
      const answersByResponse = new Map();
      answers?.forEach((a: any) => {
        if (!answersByResponse.has(a.response_id)) {
          answersByResponse.set(a.response_id, []);
        }
        answersByResponse.get(a.response_id).push(a);
      });

      // Create CSV rows
      const headers = ['Serial No', 'Name', 'Phone', 'Email', 'Time Submitted'];
      questions?.forEach((q: any) => {
        headers.push(`Question ${q.display_order + 1}: ${q.question_text}`);
      });

      const rows = [headers];
      responsesWithProfiles?.forEach((response: any, index: number) => {
        const userAnswers = answersByResponse.get(response.id) || [];
        const row = [
          index + 1,
          response.profile?.full_name || 'N/A',
          'N/A', // Phone number not available in profiles table
          response.profile?.email || 'N/A',
          new Date(response.created_at).toLocaleString()
        ];

        questions?.forEach((q: any) => {
          const answer = userAnswers.find((a: any) => a.question_id === q.id);
          let answerText = 'N/A';
          if (answer) {
            if (q.question_type === 'text') {
              answerText = answer.answer_text || 'N/A';
            } else if (q.question_type === 'mcq') {
              answerText = answer.answer_options?.join(', ') || 'N/A';
            } else if (q.question_type === 'checkbox') {
              answerText = answer.answer_options?.join(', ') || 'N/A';
            }
          }
          row.push(answerText);
        });

        rows.push(row);
      });

      const csv = rows.map(row =>
        row.map(cell =>
          typeof cell === 'string' && cell.includes(',') ? `"${cell}"` : cell
        ).join(',')
      ).join('\n');

      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'feedback.csv';
      a.click();
      URL.revokeObjectURL(url);

      toast.success('Feedback CSV downloaded successfully');
    } catch (error) {
      console.error('CSV download error:', error);
      toast.error('Error downloading CSV');
    }
  };

  // Prevent background scrolling when modal is open
  useEffect(() => {
    if (showCheckInModal || showQRScanner || showQRScanResult) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }

    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [showCheckInModal, showQRScanner, showQRScanResult]);



  // Keyboard shortcuts for check-in modal
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Only handle shortcuts when check-in modal is open
      if (!showCheckInModal) return;

      // Add any future keyboard shortcuts here
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showCheckInModal]);

  // Load event resources from Cloudflare R2
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    const loadResources = async () => {
      if (!resourceEventId) return;
      try {
        setIsLoadingResources(true);
        const res = await fetch(
          `/.netlify/functions/list-resources?eventId=${encodeURIComponent(resourceEventId)}`,
          { signal: controller.signal }
        );
        if (cancelled) return;
        if (!res.ok) {
          console.error('Failed to load resources:', await res.text());
          toast.error('Failed to load resources');
          return;
        }
        const data = await res.json();

        let metaMap = new Map<string, any>();
        try {
          const { data: metaRows } = await (supabase as any)
            .from('event_resource_meta')
            .select('id, event_identifier, r2_key, display_name, visibility')
            .eq('event_identifier', resourceEventId);
          if (Array.isArray(metaRows)) {
            metaMap = new Map(metaRows.map((m: any) => [m.r2_key, m]));
          }
        } catch (metaError) {
          console.error('Failed to load resource metadata:', metaError);
        }

        if (cancelled) return;
        setResourceFiles(
          Array.isArray(data)
            ? data.map((f: any) => {
              const meta = metaMap.get(f.key);
              return {
                name: f.name,
                url: f.url,
                key: f.key,
                size: f.size ?? 0,
                lastModified: f.lastModified ?? null,
                displayName: meta?.display_name ?? null,
                visibility: meta?.visibility ?? undefined,
                metaId: meta?.id ?? undefined,
              } as ResourceFile;
            })
            : []
        );
      } catch (error: any) {
        if (error?.name === 'AbortError') return;
        console.error('Error loading resources:', error);
        toast.error('Failed to load resources');
      } finally {
        if (!cancelled) setIsLoadingResources(false);
      }
    };

    loadResources();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [resourceEventId]);

  const handleUploadResources = async (files: FileList | File[]) => {
    if (!resourceEventId) {
      toast.error('Event not loaded yet');
      return;
    }

    const fileArray: File[] = Array.isArray(files)
      ? (files as File[])
      : Array.from(files as FileList);
    if (!fileArray.length) return;

    const MAX_MB = import.meta.env.DEV ? 50 : 200;
    setResourceUploadMessage(null);

    setIsUploadingResources(true);
    try {
      let uploadedCount = 0;
      let skippedCount = 0;
      const skippedFiles = new Set<string>();
      const successfulUploads: string[] = [];

      for (const file of fileArray) {
        const sizeMb = file.size / (1024 * 1024);
        if (sizeMb > MAX_MB) {
          const msg = `"${file.name}" is too large. Max ${MAX_MB} MB per file.`;
          toast.error(msg);
          setResourceUploadMessage(msg);
          skippedCount++;
          skippedFiles.add(file.name);
          continue;
        }

        if (!isSupportedResourceFile(file)) {
          const msg = `"${file.name}" is not a supported file type for resources.`;
          toast.error(msg);
          setResourceUploadMessage(msg);
          skippedCount++;
          skippedFiles.add(file.name);
          continue;
        }

        await new Promise<void>((resolve, reject) => {
          (async () => {
            try {
              const {
                data: { session: uploadSession },
              } = await supabase.auth.getSession();

              const createUrlRes = await fetchWithCSRF('/.netlify/functions/create-upload-url', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  ...(uploadSession?.access_token
                    ? { Authorization: `Bearer ${uploadSession.access_token}` }
                    : {}),
                } as any,
                body: JSON.stringify({
                  fileName: file.name,
                  mimeType: file.type || 'application/octet-stream',
                  eventId: resourceEventId,
                  size: file.size,
                }),
              });

              if (!createUrlRes.ok) {
                const text = await createUrlRes.text();
                console.error('Failed to create upload URL:', text);
                toast.error(`Failed to start upload for ${file.name}`);
                return resolve();
              }

              const createUrlData = await createUrlRes.json();
              const uploadUrl = createUrlData.uploadUrl as string | undefined;
              if (!uploadUrl) {
                console.error('Missing uploadUrl in response:', createUrlData);
                toast.error(`Failed to start upload for ${file.name}`);
                return resolve();
              }

              const putRes = await fetch(uploadUrl, {
                method: 'PUT',
                headers: {
                  'Content-Type': file.type || 'application/octet-stream',
                },
                body: file,
              });

              if (!putRes.ok) {
                const text = await putRes.text();
                console.error('Direct upload failed:', text);
                toast.error(`Failed to upload ${file.name}`);
                return resolve();
              }

              let metaId: string | undefined = undefined;
              const defaultVisibility: ResourceVisibility = (eventData as any)?.resources_registered_only
                ? 'registered'
                : 'logged_in';
              try {
                const { data: inserted, error } = await (supabase as any)
                  .from('event_resource_meta')
                  .insert({
                    event_identifier: resourceEventId,
                    r2_key: createUrlData.key,
                    display_name: file.name,
                    visibility: defaultVisibility,
                  })
                  .select()
                  .single();
                if (error) {
                  throw error;
                }
                if (inserted) {
                  metaId = inserted.id;
                }
              } catch (metaError) {
                console.error('Failed to save resource metadata:', metaError);
              }

              const newFile: ResourceFile = {
                name: createUrlData.name || file.name,
                url: createUrlData.url,
                key: createUrlData.key,
                size: file.size,
                lastModified: new Date().toISOString(),
                displayName: file.name,
                visibility: defaultVisibility,
                metaId,
              };
              setResourceFiles((prev) => [
                newFile,
                ...prev.filter((f) => f.key !== createUrlData.key),
              ]);
              uploadedCount++;
              successfulUploads.push(file.name);
              resolve();
            } catch (error) {
              console.error('Upload error:', error);
              toast.error(`Error uploading ${file.name}`);
              reject(error);
            }
          })();
        });
      }

      if (uploadedCount > 0) {
        toast.success(
          skippedCount > 0
            ? `Uploaded ${uploadedCount} file(s). ${skippedCount} skipped.`
            : 'Resources uploaded'
        );

        // Notify attendees about new resources
        const uploadedNames = successfulUploads;

        if (uploadedNames.length > 0) {
          NotificationService.notifyEventAttendeesOnNewResources(eventData.id, uploadedNames);
        }
      } else if (skippedCount > 0) {
        toast.error('All selected files were skipped due to size or type limits.');
      }
    } finally {
      setIsUploadingResources(false);
    }
  };

  const handleRenameResource = async (file: ResourceFile, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;

    try {
      let metaId = file.metaId;
      if (metaId) {
        const { error } = await (supabase as any)
          .from('event_resource_meta')
          .update({ display_name: trimmed })
          .eq('id', metaId);
        if (error) throw error;
      } else {
        const { data: inserted, error } = await (supabase as any)
          .from('event_resource_meta')
          .insert({
            event_identifier: resourceEventId,
            r2_key: file.key,
            display_name: trimmed,
            visibility: getEffectiveVisibility(file),
          })
          .select()
          .single();
        if (error) throw error;
        metaId = inserted?.id;
      }

      setResourceFiles((prev) =>
        prev.map((f) =>
          f.key === file.key
            ? { ...f, displayName: trimmed, metaId: metaId ?? file.metaId }
            : f
        )
      );
      toast.success('Resource name updated');
    } catch (error) {
      console.error('Failed to rename resource:', error);
      toast.error('Failed to update resource name');
    }
  };

  const handleChangeResourceVisibility = async (file: ResourceFile, visibility: ResourceVisibility) => {
    // Optimistically update UI immediately
    setResourceFiles((prev) =>
      prev.map((f) =>
        f.key === file.key ? { ...f, visibility } : f
      )
    );
    try {
      let metaId = file.metaId;
      if (metaId) {
        const { error } = await (supabase as any)
          .from('event_resource_meta')
          .update({ visibility })
          .eq('id', metaId);
        if (error) throw error;
      } else {
        const { data: inserted, error } = await (supabase as any)
          .from('event_resource_meta')
          .insert({
            event_identifier: resourceEventId,
            r2_key: file.key,
            display_name: file.displayName || getResourceDisplayName(file.name),
            visibility,
          })
          .select()
          .single();
        if (error) throw error;
        metaId = inserted?.id;
      }

      setResourceFiles((prev) =>
        prev.map((f) =>
          f.key === file.key
            ? { ...f, visibility, metaId: metaId ?? file.metaId }
            : f
        )
      );
      toast.success('Resource visibility updated');
    } catch (error) {
      console.error('Failed to update resource visibility:', error);
      // Revert on failure
      setResourceFiles((prev) =>
        prev.map((f) =>
          f.key === file.key ? { ...f, visibility: file.visibility } : f
        )
      );
      toast.error('Failed to update resource visibility');
    }
  };

  const EventResourcesManager: React.FC<{
    files: ResourceFile[];
    isLoading: boolean;
    isUploading: boolean;
  }> = ({ files, isLoading, isUploading }) => {
    const inputRef = useRef<HTMLInputElement | null>(null);
    const [editingKey, setEditingKey] = useState<string | null>(null);
    const [editingName, setEditingName] = useState<string>('');

    const onSelectFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!e.target.files) return;
      handleUploadResources(e.target.files);
      e.target.value = '';
    };

    const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (!e.dataTransfer.files?.length) return;
      handleUploadResources(e.dataTransfer.files);
    };

    const onDragOver = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
    };

    return (
      <div className="space-y-4">
        <div
          onDrop={onDrop}
          onDragOver={onDragOver}
          className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-4 sm:p-6 flex flex-col items-center justify-center text-center cursor-pointer hover:border-blue-400 dark:hover:border-blue-400 transition-colors"
          onClick={() => inputRef.current?.click()}
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            className="hidden"
            accept="image/*,.heic,.heif,.pdf,.csv,.xls,.xlsx,.mp4,.mov,.webm,.mkv,.doc,.docx,.ppt,.pptx,.txt,.md,.zip,.rar,.7z,.tar,.gz"
            onChange={onSelectFiles}
          />
          <FileText className="w-8 h-8 text-gray-400 mb-2" />
          <p className="text-sm font-medium text-gray-800 dark:text-gray-100">
            Drag & drop files here, or click to browse
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            PDFs, images, and documents up to {import.meta.env.DEV ? '8' : '50'}MB each
          </p>
          {isUploading && (
            <div className="mt-3 flex items-center gap-2 text-xs text-blue-600 dark:text-blue-400">
              <Loader className="w-3 h-3" />
              Uploading resources…
            </div>
          )}
        </div>

        {resourceUploadMessage && (
          <div className="text-xs text-red-600 dark:text-red-400">
            {resourceUploadMessage}
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-gray-800 dark:text-gray-100">Uploaded Resources</h4>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {files.length} file{files.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="max-h-[70vh] sm:max-h-[none] sm:overflow-visible overflow-auto">
            {isLoading && (
              <div className="p-4 text-sm text-gray-500 dark:text-gray-400">
                Loading resources…
              </div>
            )}
            {!isLoading && files.length === 0 && (
              <div className="p-4 text-sm text-gray-500 dark:text-gray-400">
                No resources uploaded yet. Share your first file to get started.
              </div>
            )}
            {!isLoading && files.length > 0 && (
              <ul className="space-y-2 p-2 sm:p-0 sm:space-y-1">
                {files.map((file) => {
                  return (
                    <li
                      key={file.key}
                      className="flex gap-3 p-3 text-sm rounded-lg bg-blue-50/90 dark:bg-blue-950/40 border border-blue-100/80 dark:border-blue-900/70 hover:bg-blue-100 dark:hover:bg-blue-950 transition-colors"
                    >
                      <span className="flex items-center justify-center w-10 h-10 flex-shrink-0">
                        <img
                          src={getResourceIconSrc(file.name)}
                          alt=""
                          className="w-8 h-8 dark:brightness-110 dark:contrast-125"
                          loading="lazy"
                        />
                      </span>
                      <div className="min-w-0 flex-1 flex flex-col gap-2">
                        {/* Row 1: icon + name + edit (same line via parent flex) — row 2 below */}
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          {editingKey === file.key ? (
                            <>
                              <input
                                className="flex-1 min-w-0 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-2 py-1.5 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                value={editingName}
                                onChange={(e) => setEditingName(e.target.value)}
                                onKeyDown={async (e) => {
                                  if (e.key === 'Enter') {
                                    await handleRenameResource(file, editingName);
                                    setEditingKey(null);
                                  } else if (e.key === 'Escape') {
                                    setEditingKey(null);
                                  }
                                }}
                                autoFocus
                              />
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 shrink-0 text-green-600 hover:text-green-700 hover:bg-green-50 dark:hover:bg-green-900/20"
                                onClick={async () => {
                                  haptics.tap();
                                  await handleRenameResource(file, editingName);
                                  setEditingKey(null);
                                }}
                              >
                                <Check className="w-4 h-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 shrink-0 text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                                onClick={() => { haptics.tap(); setEditingKey(null); }}
                              >
                                <X className="w-4 h-4" />
                              </Button>
                            </>
                          ) : (
                            <>
                              <a
                                href={file.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="truncate text-blue-600 dark:text-blue-400 hover:underline flex-1 min-w-0"
                              >
                                {file.displayName || getResourceDisplayName(file.name)}
                              </a>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 shrink-0 text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                                onClick={() => {
                                  haptics.tap();
                                  setEditingKey(file.key);
                                  setEditingName(file.displayName || getResourceDisplayName(file.name));
                                }}
                                aria-label="Rename resource"
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                            </>
                          )}
                        </div>
                        {/* Row 2: size, visibility, delete — one line */}
                        <div className="flex items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400 min-h-8">
                          <div className="flex items-center gap-1.5 min-w-0 shrink-0">
                            {file.size > 0 && (
                              <span className="shrink-0">
                                {(file.size / 1024 / 1024 >= 0.1
                                  ? (file.size / 1024 / 1024).toFixed(1)
                                  : (file.size / 1024).toFixed(0)
                                )}{' '}
                                {file.size / 1024 / 1024 >= 0.1 ? 'MB' : 'KB'}
                              </span>
                            )}
                            {file.lastModified && (
                              <span className="hidden sm:inline shrink-0">
                                {new Date(file.lastModified).toLocaleDateString()}
                              </span>
                            )}
                            <Select
                              value={getEffectiveVisibility(file)}
                              onValueChange={(val: string) =>
                                handleChangeResourceVisibility(file, val as ResourceVisibility)
                              }
                            >
                              <SelectTrigger className="h-8 w-[128px] sm:w-[140px] shrink-0 text-xs [&>span]:line-clamp-none [&>span]:whitespace-nowrap">
                                <SelectValue placeholder="Visibility" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="logged_in">Logged-in users</SelectItem>
                                <SelectItem value="registered">Registered only</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <button
                                type="button"
                                className="h-8 min-w-[32px] px-2 rounded-md text-gray-400 hover:text-red-500 dark:text-gray-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center justify-center touch-manipulation shrink-0 transition-colors"
                                aria-label="Remove resource"
                                onClick={() => haptics.warning()}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete resource?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  This will permanently delete "{file.displayName || getResourceDisplayName(file.name)}". This action cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel onClick={() => haptics.tap()}>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  className="bg-red-600 hover:bg-red-700 text-white"
                                  onClick={async () => {
                                    haptics.tap();
                                    try {
                                      const { data: { session: delSession } } = await supabase.auth.getSession();
                                      const res = await fetchWithCSRF('/.netlify/functions/delete-resource', {
                                        method: 'POST',
                                        headers: {
                                          'Content-Type': 'application/json',
                                          ...(delSession?.access_token ? { 'Authorization': `Bearer ${delSession.access_token}` } : {}),
                                        } as any,
                                        body: JSON.stringify({ key: file.key }),
                                      });
                                      if (!res.ok) {
                                        const text = await res.text();
                                        console.error('Delete failed:', text);
                                        toast.error('Failed to delete resource');
                                        return;
                                      }
                                      setResourceFiles((prev) => prev.filter((f) => f.key !== file.key));
                                      toast.success('Resource removed');
                                    } catch (error) {
                                      console.error('Delete error:', error);
                                      toast.error('Error deleting resource');
                                    }
                                  }}
                                >
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    );
  };

  // Reset payment sub-tab when switching to payments tab
  useEffect(() => {
    if (activeTab === 'payments') {
      const saved = localStorage.getItem('nx_payment_subtab');
      if (!saved) {
        setPaymentSubTab('verification');
        localStorage.setItem('nx_payment_subtab', 'verification');
      }
    }
  }, [activeTab]);

  const loadEventData = async () => {
    if (eventId) {
      if (!eventData) {
        setIsLoading(true);
      }
      try {
        const { data: event, error } = await getEventBySlugOrId(eventId);

        if (!error && event) {
          // Get analytics data
          try {
            // Fetch event view count using REST API to avoid type issues
            const viewsResponse = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/analytics_event_views?event_id=eq.${event.id}`, {
              headers: {
                'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`
              }
            });

            if (viewsResponse.ok) {
              const viewsData = await viewsResponse.json();
              // Calculate total views from view_count
              const totalViews = Array.isArray(viewsData) ?
                viewsData.reduce((sum, item) => sum + (item.view_count || 1), 0) : 0;

              // Calculate unique visitors
              const uniqueVisitors = Array.isArray(viewsData) ?
                new Set(viewsData.map(item => item.visitor_id || item.user_id || item.id)).size : 0;

              // Add analytics data to event object
              (event as any).analytics_views = totalViews;
              (event as any).analytics_unique_visitors = uniqueVisitors;
            }
          } catch (analyticsError) {
            // Silently fail if analytics data can't be fetched
            (event as any).analytics_views = 0;
            (event as any).analytics_unique_visitors = 0;
          }

          setEventData(event);

          // Initialize payment config states
          setIsPaidTickets(!!event.ticket_price && event.ticket_price > 0);
          setTicketPrice(event.ticket_price?.toString() || "0");
          setPaymentMethod((event.payment_method as any) || "upi");
          setUpiId(event.upi_id || "");
          setOfflineInstructions((event as any).offline_instructions || "");
          setIsCancellable((event as any).is_cancellable !== false);

          // Check if user is the creator or a host
          const isCreator = event.creator_id === user?.id;
          let isAuthorizedHost = false;
          let hostPermissions = null;

          if (!isCreator) {
            // Check if user is a host
            try {
              const { data: hostData, error: hostError } = await (supabase as any)
                .from('event_hosts')
                .select('*')
                .eq('event_id', event.id)
                .eq('user_id', user?.id)
                .single();

              if (!hostError && hostData) {
                isAuthorizedHost = true;
                hostPermissions = hostData.permissions;
              } else {
              }
            } catch (hostCheckError) {
            }

            if (!isAuthorizedHost) {
              // User is neither creator nor host, redirect to event page
              navigate(`/event/${event.slug || event.id}`);
              return;
            }
          }


          // Load attendees - this should work for both creators and hosts
          const { data: attendeesData, error: attendeesError } = await supabase
            .from('event_attendees')
            .select('id, user_id, created_at, ticket_id, payment_status, payment_screenshot_url, ai_validation_result')
            .eq('event_id', event.id);

          if (!attendeesError && attendeesData) {
            const userIds = attendeesData.map(a => a.user_id);

            const { data: profilesData } = await supabase
              .from('profiles')
              .select('id, full_name, avatar_url, email')
              .in('id', userIds);

            const profileMap = new Map((profilesData || []).map(p => [p.id, p]));

            const attendeeProfiles = attendeesData.map(attendee => {
              const profile = profileMap.get(attendee.user_id);
              const attendeeEmail = (profile as any)?.email || `${(profile as any)?.full_name?.toLowerCase().replace(/\s+/g, '.')}@example.com`;

              return {
                id: attendee.id,
                user_id: attendee.user_id,
                full_name: (profile as any)?.full_name,
                avatar_url: (profile as any)?.avatar_url,
                email: attendeeEmail,
                registrationTime: attendee.created_at,
                ticket_id: attendee.ticket_id,
                payment_status: attendee.payment_status,
                payment_screenshot_url: attendee.payment_screenshot_url,
                ai_validation_result: attendee.ai_validation_result,
                customFields: {} as Record<string, string>
              };
            });

            // Load all custom field responses for this event (one query) and merge into attendees
            const { data: customFields, error: cfError } = await (supabase as any)
              .from('event_custom_fields')
              .select('id, field_title')
              .eq('event_id', event.id)
              .order('display_order', { ascending: true });
            if (!cfError && customFields?.length) {
              const fieldIds = customFields.map((f: any) => f.id);
              const { data: responses } = await (supabase as any)
                .from('event_custom_field_responses')
                .select('user_id, field_id, response_value')
                .eq('event_id', event.id)
                .in('field_id', fieldIds);
              const fieldIdToTitle = Object.fromEntries(customFields.map((f: any) => [f.id, f.field_title]));
              const byUser: Record<string, Record<string, string>> = {};
              (responses || []).forEach((r: any) => {
                if (!byUser[r.user_id]) byUser[r.user_id] = {};
                const title = fieldIdToTitle[r.field_id];
                if (title) byUser[r.user_id][title] = r.response_value ?? '';
              });
              attendeeProfiles.forEach((a: any) => {
                a.customFields = byUser[a.user_id] || {};
              });
            }

            setAttendees(attendeeProfiles);
            setFilteredAttendees(attendeeProfiles);

            // Load check-ins from database (all days)
            const { data: checkInsData, error: checkInsError } = await (supabase as any)
              .from('event_check_ins')
              .select('attendee_id, checked_in_at, is_early_check_in, check_in_day')
              .eq('event_id', event.id);

            // Auto-detect current event day for multi-day events
            const isMultiDay = isMultiDayEvent(event.start_date as string, event.end_date as string);
            if (isMultiDay) {
              const currentDay = getCurrentEventDay(event.start_date as string, event.end_date as string);
              setSelectedCheckInDay(currentDay);
            } else {
              setSelectedCheckInDay(1);
            }

            if (!checkInsError && checkInsData) {
              // Store all check-in records for multi-day filtering
              setAllCheckInsData(checkInsData);

              // Filter to the active day for display state
              const activeDay = isMultiDay ? getCurrentEventDay(event.start_date as string, event.end_date as string) : 1;
              const dayCheckIns = checkInsData.filter((c: any) => (c.check_in_day || 1) === activeDay);

              const checkedInEmails = new Set<string>();
              const earlyCheckInEmails = new Set<string>();
              const timestamps: Record<string, string> = {};

              dayCheckIns.forEach((checkIn: any) => {
                const attendee = attendeeProfiles.find((a: any) => a.id === checkIn.attendee_id);
                if (attendee) {
                  checkedInEmails.add(attendee.email);
                  timestamps[attendee.email] = checkIn.checked_in_at;
                  if (checkIn.is_early_check_in) {
                    earlyCheckInEmails.add(attendee.email);
                  }
                }
              });

              setCheckedInGuests(checkedInEmails);
              setCheckInTimestamps(timestamps);
              setEarlyCheckIns(earlyCheckInEmails);
            } else {
              // Fallback to localStorage if database query fails
              const storedCheckIns = localStorage.getItem(`checkins_${event.id}`);
              if (storedCheckIns) {
                try {
                  const checkInData = JSON.parse(storedCheckIns);
                  const guestIds = Array.isArray(checkInData) ? checkInData : checkInData.guestIds || [];
                  setCheckedInGuests(new Set(guestIds));
                  setCheckInTimestamps(checkInData.timestamps || {});
                  if (checkInData.earlyCheckIns) {
                    setEarlyCheckIns(new Set(checkInData.earlyCheckIns));
                  }
                } catch (error) {
                  setCheckedInGuests(new Set());
                }
              }
            }

            // Check if any attendees need tickets generated
            generateMissingTickets(attendeesData);
          } else {
            setAttendees([]);
            setFilteredAttendees([]);
          }

          // Load host data
          if (event.creator_id) {
            const { data: hostProfile, error: hostError } = await supabase
              .from('profiles')
              .select('full_name, avatar_url')
              .eq('user_id', event.creator_id)
              .single();

            if (!hostError && hostProfile) {
              setHostData(hostProfile);
            } else {
              // Fallback to current user data if host profile not found
              setHostData({
                full_name: user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Event Host',
                avatar_url: user?.user_metadata?.avatar_url || null
              });
            }
          }

          setIsLoading(false);

          // Fetch certificate configuration
          try {
            const { data: certData } = await supabase
              .from('event_certificates')
              .select('*')
              .eq('event_id', event.id)
              .maybeSingle();
            setCertConfig(certData);
          } catch (err) {
            console.error('Error fetching cert config:', err);
          } finally {
            setLoadingCertConfig(false);
          }
        }
      } catch (error) {
      } finally {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    if (user) {
      loadEventData();
    }
  }, [eventId, user, navigate]);

  // Real-time check-in updates from other devices
  useEffect(() => {
    if (!eventData?.id) return;

    const eventDbId = eventData.id;

    const reloadCheckIns = async () => {
      try {
        const { data: checkInsData, error: checkInsError } = await (supabase as any)
          .from('event_check_ins')
          .select('attendee_id, checked_in_at, is_early_check_in, check_in_day')
          .eq('event_id', eventDbId);
        if (checkInsError || !Array.isArray(checkInsData)) return;

        setAllCheckInsData(checkInsData);

        // Filter to currently selected day
        const dayCheckIns = checkInsData.filter((c: any) => (c.check_in_day || 1) === selectedCheckInDay);

        const checkedInEmails = new Set<string>();
        const earlyCheckInEmails = new Set<string>();
        const timestamps: Record<string, string> = {};

        for (const checkIn of dayCheckIns) {
          const attendee = attendeesRef.current.find((a) => a.id === checkIn.attendee_id);
          if (!attendee) continue;
          checkedInEmails.add(attendee.email);
          timestamps[attendee.email] = checkIn.checked_in_at;
          if (checkIn.is_early_check_in) earlyCheckInEmails.add(attendee.email);
        }

        setCheckedInGuests(checkedInEmails);
        setCheckInTimestamps(timestamps);
        setEarlyCheckIns(earlyCheckInEmails);
      } catch {
        // ignore
      }
    };

    const channel = supabase
      .channel(`check-ins-${eventDbId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'event_check_ins',
        },
        (payload: any) => {
          const row = payload.new || payload.old;
          if (!row || row.event_id !== eventDbId) return;

          if (payload.eventType === 'INSERT') {
            const newRow = payload.new;
            // Add to allCheckInsData
            setAllCheckInsData((prev) => [...prev, newRow]);

            // Only update displayed state if this check-in is for the selected day
            const checkInDay = newRow.check_in_day || 1;
            if (checkInDay === selectedCheckInDay) {
              const attendee = attendeesRef.current.find((a) => a.id === newRow.attendee_id);
              if (attendee) {
                setCheckedInGuests((prev) => new Set([...prev, attendee.email]));
                setCheckInTimestamps((prev) => ({ ...prev, [attendee.email]: newRow.checked_in_at }));
                if (newRow.is_early_check_in) {
                  setEarlyCheckIns((prev) => new Set([...prev, attendee.email]));
                }
              }
            }
          } else if (payload.eventType === 'DELETE') {
            const oldAttendeeId = payload.old?.attendee_id;

            // Remove from allCheckInsData
            if (payload.old?.id) {
              setAllCheckInsData((prev) => prev.filter((c) => c.id !== payload.old.id));
            }

            // On Supabase Realtime, DELETE payload.old may only contain PK columns unless
            // replica identity is FULL. If attendee_id is missing, fall back to reload.
            if (!oldAttendeeId) {
              void reloadCheckIns();
              return;
            }

            const attendee = attendeesRef.current.find((a) => a.id === oldAttendeeId);
            if (!attendee) {
              void reloadCheckIns();
              return;
            }

            // Check if the attendee still has a check-in for the selected day
            // (they might have check-ins for other days)
            setAllCheckInsData((currentAll) => {
              const stillHasDayCheckIn = currentAll.some(
                (c) => c.attendee_id === oldAttendeeId && (c.check_in_day || 1) === selectedCheckInDay
              );
              if (!stillHasDayCheckIn) {
                setCheckedInGuests((prev) => {
                  const next = new Set(prev);
                  next.delete(attendee.email);
                  return next;
                });
                setCheckInTimestamps((prev) => {
                  const next = { ...prev };
                  delete next[attendee.email];
                  return next;
                });
                setEarlyCheckIns((prev) => {
                  const next = new Set(prev);
                  next.delete(attendee.email);
                  return next;
                });
              }
              return currentAll;
            });
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          // Subscription is active
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [eventData?.id, selectedCheckInDay]);

  // Recompute check-in display state when the selected day changes
  useEffect(() => {
    if (!eventData || !allCheckInsData.length) return;

    const dayCheckIns = allCheckInsData.filter((c: any) => (c.check_in_day || 1) === selectedCheckInDay);

    const checkedInEmails = new Set<string>();
    const earlyCheckInEmails = new Set<string>();
    const timestamps: Record<string, string> = {};

    dayCheckIns.forEach((checkIn: any) => {
      const attendee = attendeesRef.current.find((a: any) => a.id === checkIn.attendee_id);
      if (attendee) {
        checkedInEmails.add(attendee.email);
        timestamps[attendee.email] = checkIn.checked_in_at;
        if (checkIn.is_early_check_in) {
          earlyCheckInEmails.add(attendee.email);
        }
      }
    });

    setCheckedInGuests(checkedInEmails);
    setCheckInTimestamps(timestamps);
    setEarlyCheckIns(earlyCheckInEmails);
  }, [selectedCheckInDay, allCheckInsData, eventData]);

  // Memoize multi-day event info
  const eventDays = useMemo<EventDay[]>(() => {
    if (!eventData?.start_date || !eventData?.end_date) return [];
    return getEventDayDates(eventData.start_date, eventData.end_date);
  }, [eventData?.start_date, eventData?.end_date]);

  const isMultiDay = eventDays.length > 1;

  // Calculate event performance score (0-100) using real analytics data
  const calculatePerformanceScore = () => {
    if (!eventData) return 0;

    let score = 0;
    const totalRegistered = attendees.length;

    // 1. Registration Efficiency (20%) - How well is the event filling up
    const totalCapacity = eventData.capacity || 100;
    const registrationRate = totalCapacity > 0 ? (totalRegistered / totalCapacity) * 100 : 0;
    // Cap at 100% and weight at 20% of total score
    const registrationScore = Math.min(registrationRate, 100) * 0.20;

    // 2. Visitor Conversion (20%) - How well the event page converts visitors to registrations
    const uniqueVisitors = eventData.analytics_unique_visitors || 0;
    let conversionRate = 0;
    if (uniqueVisitors > 0) {
      conversionRate = (totalRegistered / uniqueVisitors) * 100;
      // Cap at 100% to prevent skewing the score
      conversionRate = Math.min(conversionRate, 100);
    }
    const conversionScore = conversionRate * 0.20;

    // 3. Attendance Rate (20%) - How many registered attendees actually attended
    const confirmedAttendees = attendees.filter(a => a.status === 'confirmed').length;
    const attendanceRate = totalRegistered > 0 ? (confirmedAttendees / totalRegistered) * 100 : 0;
    const attendanceScore = attendanceRate * 0.20;

    // 4. Retention Rate (15%) - Inverse of cancellation rate
    const cancelledAttendees = attendees.filter(a => a.status === 'cancelled').length;
    const cancellationRate = totalRegistered > 0 ? (cancelledAttendees / totalRegistered) * 100 : 0;
    const retentionRate = 100 - cancellationRate;
    const retentionScore = retentionRate * 0.15;

    // 5. Engagement Score (15%) - Based on shares and feedback
    let engagementScore = 0;

    // 5a. Shares component (7.5%)
    const totalShares = eventData.analytics_shares || 0;
    const sharesPerAttendee = totalRegistered > 0 ? totalShares / totalRegistered : 0;
    // Consider 0.3 shares per attendee as excellent (100%)
    const sharesScore = Math.min(sharesPerAttendee / 0.3, 1) * 100 * 0.075;

    // 5b. Feedback component (7.5%)
    const feedbackCount = feedbackRows?.length || 0;
    const feedbackRate = totalRegistered > 0 ? (feedbackCount / totalRegistered) * 100 : 0;
    const feedbackScore = Math.min(feedbackRate / 50, 1) * 100 * 0.075; // 50% feedback rate is excellent

    engagementScore = sharesScore + feedbackScore;

    // 6. Ticket Interactions (10%) - How much attendees interact with their tickets
    const ticketInteractions = eventData.analytics_ticket_interactions || 0;
    const interactionsPerAttendee = totalRegistered > 0 ? ticketInteractions / totalRegistered : 0;
    // Consider 2 interactions per attendee as excellent (100%)
    const interactionsScore = Math.min(interactionsPerAttendee / 2, 1) * 100 * 0.10;

    // Sum all components for final score
    score = registrationScore + conversionScore + attendanceScore + retentionScore + engagementScore + interactionsScore;

    return Math.round(score);
  };

  // Helper function to format relative time
  const formatRelativeTime = (dateString: string) => {
    const now = new Date();
    const date = new Date(dateString);
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diffInSeconds < 60) {
      return 'Just now';
    } else if (diffInSeconds < 3600) {
      const minutes = Math.floor(diffInSeconds / 60);
      return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
    } else if (diffInSeconds < 86400) {
      const hours = Math.floor(diffInSeconds / 3600);
      return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    } else if (diffInSeconds < 2592000) {
      const days = Math.floor(diffInSeconds / 86400);
      return `${days} day${days > 1 ? 's' : ''} ago`;
    } else {
      const months = Math.floor(diffInSeconds / 2592000);
      return `${months} month${months > 1 ? 's' : ''} ago`;
    }
  };

  // Search functionality
  useEffect(() => {
    let filtered = attendees;

    // Apply search filter
    if (searchQuery.trim() !== '') {
      filtered = filtered.filter(attendee =>
        attendee.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        attendee.email?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Apply status filter
    if (filterStatus !== 'all') {
      filtered = filtered.filter(attendee => {
        const isCheckedIn = checkedInGuests.has(attendee.email || '');
        const isEarlyCheckIn = earlyCheckIns.has(attendee.email || '');

        switch (filterStatus) {
          case 'checked-in':
            return isCheckedIn && !isEarlyCheckIn;
          case 'not-checked-in':
            return !isCheckedIn;
          case 'early-check-in':
            return isCheckedIn && isEarlyCheckIn;
          default:
            return true;
        }
      });
    }

    // Apply sorting
    filtered.sort((a, b) => {
      let aValue: any;
      let bValue: any;

      switch (sortBy) {
        case 'name':
          aValue = a.full_name || '';
          bValue = b.full_name || '';
          break;
        case 'email':
          aValue = a.email || '';
          bValue = b.email || '';
          break;
        case 'registration-time':
          aValue = new Date(a.registrationTime || 0);
          bValue = new Date(b.registrationTime || 0);
          break;
        case 'check-in-time':
          aValue = new Date(checkInTimestamps[a.email || ''] || 0);
          bValue = new Date(checkInTimestamps[b.email || ''] || 0);
          break;
        default:
          aValue = new Date(a.registrationTime || 0);
          bValue = new Date(b.registrationTime || 0);
      }

      if (sortOrder === 'asc') {
        return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
      } else {
        return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
      }
    });

    setFilteredAttendees(filtered);
  }, [searchQuery, attendees, filterStatus, sortBy, sortOrder, checkedInGuests, earlyCheckIns, checkInTimestamps]);

  const handleFilterChange = (newFilter: 'all' | 'checked-in' | 'not-checked-in' | 'early-check-in') => {
    setFilterStatus(newFilter);
  };

  const handleSortChange = (newSortBy: 'name' | 'email' | 'registration-time' | 'check-in-time') => {
    if (sortBy === newSortBy) {
      // Toggle sort order if clicking the same sort option
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      // Set new sort field and default to descending for most fields
      setSortBy(newSortBy);
      setSortOrder(newSortBy === 'name' || newSortBy === 'email' ? 'asc' : 'desc');
    }
  };

  const getFilterButtonStyle = (filter: 'all' | 'checked-in' | 'not-checked-in' | 'early-check-in') => {
    const isActive = filterStatus === filter;
    return `flex items-center gap-2 text-sm border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 hover:border-gray-400 dark:hover:border-gray-500 hover:text-gray-900 dark:hover:text-gray-100 ${isActive ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-300 dark:border-blue-600 text-blue-700 dark:text-blue-300' : ''
      }`;
  };

  const getSortButtonStyle = (sort: 'name' | 'email' | 'registration-time' | 'check-in-time') => {
    const isActive = sortBy === sort;
    return `flex items-center gap-2 text-sm border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 hover:border-gray-400 dark:hover:border-gray-500 hover:text-gray-900 dark:hover:text-gray-100 ${isActive ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-300 dark:border-blue-600 text-blue-700 dark:text-blue-300' : ''
      }`;
  };

  const getFilterDisplayText = () => {
    switch (filterStatus) {
      case 'all':
        return 'All Attendees';
      case 'checked-in':
        return 'Checked In';
      case 'not-checked-in':
        return 'Not Checked In';
      case 'early-check-in':
        return 'Early Check-in';
      default:
        return 'All Attendees';
    }
  };

  const getSortDisplayText = () => {
    const sortText = (() => {
      switch (sortBy) {
        case 'name':
          return 'Name';
        case 'email':
          return 'Email';
        case 'registration-time':
          return 'Registration Time';
        case 'check-in-time':
          return 'Check-in Time';
        default:
          return 'Registration Time';
      }
    })();

    return `${sortText} ${sortOrder === 'asc' ? '↑' : '↓'}`;
  };

  const formatTicketId = (input: string) => {
    // Remove all non-alphanumeric characters and convert to uppercase
    const cleaned = input.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();

    // Add dashes every 4 characters (common format: XXXX-XXXX-XXXX)
    let formatted = '';
    for (let i = 0; i < cleaned.length; i++) {
      if (i > 0 && i % 4 === 0) {
        formatted += '-';
      }
      formatted += cleaned[i];
    }

    return formatted;
  };

  const copyEventLink = async () => {
    const eventLink = eventData ? getEventShareUrl(eventData) : `${window.location.origin}/event/${eventId}`;
    const success = await copyAction(eventLink);
    if (success) {
      setCopied(true);

      // Track the share as a copy
      await trackEventShare(eventData?.id ?? eventId, 'copy', eventLink);

      haptics.success();
      toast.success("Event link has been copied to clipboard.");
      setTimeout(() => setCopied(false), 2000);
    } else {
      haptics.error();
      toast.error("Please copy the link manually: " + eventLink);
    }
  };

  const copyEventUid = async () => {
    const uid = (eventData?.id || eventId || '').trim();
    if (!uid) return;
    const success = await copyAction(uid);
    if (success) {
      setEventIdCopied(true);
      haptics.success();
      toast.success('Event ID copied');
      setTimeout(() => setEventIdCopied(false), 1500);
    } else {
      haptics.error();
      toast.error('Failed to copy Event ID');
    }
  };

  const handleShareEvent = () => {
    haptics.tap();
    setShowShareModal(true);
  };

  const handleDeleteEvent = async () => {
    if (!eventData) return;
    haptics.warning();

    if (window.confirm('Are you sure you want to delete this event? This action cannot be undone.')) {
      setIsLoading(true);
      try {
        const { error } = await supabase
          .from('events')
          .delete()
          .eq('id', eventData.id);

        if (error) {
          haptics.error();
          toast.error("Failed to delete event. Please try again.");
        } else {
          haptics.success();
          toast.success("Your event has been successfully deleted.");
          navigate('/explore');
        }
      } catch (error) {
        haptics.error();
        toast.error("Failed to delete event. Please try again.");
      } finally {
        setIsLoading(false);
      }
    }
  };

  const togglePauseRegistration = async () => {
    if (!eventData) return;
    haptics.medium();

    // Check if event was paused by admin (has pause_reason)
    if (eventData.registration_paused && eventData.pause_reason) {
      haptics.error();
      toast.error("Registration Paused by Admin", {
        description: `Reason: ${eventData.pause_reason}. Contact: team@nxsevents.in`
      });
      return;
    }

    setIsPauseLoading(true);
    try {
      const newPauseStatus = !eventData.registration_paused;

      const { error } = await supabase
        .from('events')
        .update({
          registration_paused: newPauseStatus,
          // Clear pause_reason when user manually pauses/unpauses (not admin action)
          pause_reason: null
        })
        .eq('id', eventData.id);

      if (error) {
        haptics.error();
        toast.error("Failed to update registration status. Please try again.");
      } else {
        // Update local state
        setEventData(prev => ({
          ...prev,
          registration_paused: newPauseStatus,
          pause_reason: null
        }));

        haptics.success();
        toast.success(newPauseStatus
          ? "New registrations are now paused for this event."
          : "New registrations are now open for this event.");
      }
    } catch (error) {
      haptics.error();
      toast.error("Failed to update registration status. Please try again.");
    } finally {
      setIsPauseLoading(false);
    }
  };


  const handleCheckInAttendee = async (guestId: string) => {
    if (!eventData) return;

    if (!user) {
      toast.error("Please sign in to check in guests.");
      navigate(`/auth?redirectTo=${encodeURIComponent(window.location.pathname)}`);
      return;
    }

    // Use performCheckIn which saves to database
    await performCheckIn(guestId, false);
  };

  const handleCheckOutAttendee = async (guestId: string) => {
    if (!eventData) return;

    if (!user) {
      toast.error("Please sign in to check out guests.");
      navigate(`/auth?redirectTo=${encodeURIComponent(window.location.pathname)}`);
      return;
    }

    try {
      const timestamp = new Date().toISOString();

      // Find the attendee record to get attendee_id
      const attendee = attendees.find(a => a.email === guestId);

      if (!attendee) {
        toast.error("Attendee not found");
        return;
      }

      // Delete from database (remove check-in record for the selected day)
      const query = (supabase as any)
        .from('event_check_ins')
        .delete()
        .eq('event_id', eventData.id)
        .eq('attendee_id', attendee.id)
        .eq('check_in_day', selectedCheckInDay);

      const { error: dbError } = await query;

      if (dbError) {
        console.error('Failed to delete check-in from database:', dbError);
        toast.error(`Check-out failed: ${dbError.message}`);
        return;
      }

      // Update local state after successful database update
      setCheckedInGuests(prev => {
        const newSet = new Set(prev);
        newSet.delete(guestId);
        return newSet;
      });

      // Remove from allCheckInsData
      setAllCheckInsData(prev =>
        prev.filter(c => !(c.attendee_id === attendee.id && (c.check_in_day || 1) === selectedCheckInDay))
      );

      // Remove timestamp
      setCheckInTimestamps(prev => {
        const newTimestamps = { ...prev };
        delete newTimestamps[guestId];
        return newTimestamps;
      });

      const dayLabel = isMultiDay ? ` for Day ${selectedCheckInDay}` : '';
      toast.success(`Guest has been checked out${dayLabel}.`);
    } catch (error: any) {
      console.error('Check-out error:', error);
      toast.error(error.message || "An unexpected error occurred");
    }
  };

  const handleCheckInAllAttendees = async () => {
    haptics.medium();
    if (!user) {
      toast.error("Please sign in to check in attendees.");
      navigate(`/auth?redirectTo=${encodeURIComponent(window.location.pathname)}`);
      return;
    }

    // Check if event is more than 1 day away
    if (isEventMoreThanOneDayAway()) {
      const eventDate = new Date(eventData.start_date);
      const eventDateStr = eventDate.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });

      const shouldEarlyCheckIn = window.confirm(
        `This event is scheduled for ${eventDateStr}, which is more than 1 day away.\n\n` +
        `Are you sure you want to check in ALL attendees early?\n\n` +
        `This is typically done for pre-event registration or special circumstances.`
      );

      if (!shouldEarlyCheckIn) {
        return;
      }
    }

    try {
      // Filter out attendees with pending or rejected payments
      const eligibleAttendees = attendees.filter(attendee => !isCheckInDisabled(attendee));
      const ineligibleAttendees = attendees.filter(attendee => isCheckInDisabled(attendee));

      if (ineligibleAttendees.length > 0) {
        const message = `Cannot check in ${ineligibleAttendees.length} attendee(s) due to pending payment verification. Only ${eligibleAttendees.length} attendee(s) will be checked in.`;
        if (!window.confirm(message + '\n\nDo you want to continue?')) {
          return;
        }
      }

      // Prepare check-in records for bulk insert
      const timestamp = new Date().toISOString();
      const checkInRecords = eligibleAttendees.map(attendee => ({
        event_id: eventData.id,
        attendee_id: attendee.id,
        user_id: attendee.user_id,
        checked_in_by: user.id,
        checked_in_at: timestamp,
        check_in_method: 'manual',
        is_early_check_in: isEventMoreThanOneDayAway(),
        check_in_day: selectedCheckInDay
      }));

      // Insert into database
      const { error: dbError } = await (supabase as any)
        .from('event_check_ins')
        .upsert(checkInRecords, { onConflict: 'event_id,attendee_id,check_in_day' });

      if (dbError) {
        console.error('Failed to save bulk check-ins:', dbError);
        toast.error(`Bulk check-in failed: ${dbError.message}`);
        return;
      }

      // Update allCheckInsData for local state sync
      const newCheckIns = eligibleAttendees.map(attendee => ({
        attendee_id: attendee.id,
        user_id: attendee.user_id,
        checked_in_at: timestamp,
        is_early_check_in: isEventMoreThanOneDayAway(),
        check_in_day: selectedCheckInDay
      }));

      setAllCheckInsData(prev => {
        // Remove existing records for these attendees on this day before adding new ones
        const attendeeIds = new Set(eligibleAttendees.map(a => a.id));
        const filtered = prev.filter(c => !(attendeeIds.has(c.attendee_id) && (c.check_in_day || 1) === selectedCheckInDay));
        return [...filtered, ...newCheckIns];
      });

      // Update local set
      const allGuestEmails = eligibleAttendees.map(a => a.email);
      setCheckedInGuests(new Set(allGuestEmails));

      // Update early check-ins if needed
      if (isEventMoreThanOneDayAway()) {
        setEarlyCheckIns(new Set(allGuestEmails));
      }

      const dayLabel = isMultiDay ? ` for Day ${selectedCheckInDay}` : '';
      const message = isEventMoreThanOneDayAway()
        ? `All eligible attendees have been checked in early${dayLabel}.`
        : `All eligible attendees have been checked in successfully${dayLabel}.`;

      haptics.success();
      toast.success(message);
    } catch (error: any) {
      haptics.error();
      console.error('Bulk check-in error:', error);
      toast.error(error.message || "An unexpected error occurred");
    }
  };

  const handleClearAllCheckIns = async () => {
    if (!eventData) return;

    if (!user) {
      toast.error("Please sign in to manage check-ins.");
      navigate(`/auth?redirectTo=${encodeURIComponent(window.location.pathname)}`);
      return;
    }

    if (window.confirm(`Are you sure you want to clear all check-ins${isMultiDay ? ` for Day ${selectedCheckInDay}` : ''}? This action cannot be undone.`)) {
      try {
        // Delete from database
        const { error: dbError } = await (supabase as any)
          .from('event_check_ins')
          .delete()
          .eq('event_id', eventData.id)
          .eq('check_in_day', selectedCheckInDay);

        if (dbError) {
          console.error('Failed to clear check-ins:', dbError);
          toast.error(`Failed to clear check-ins: ${dbError.message}`);
          return;
        }

        // Update local state
        setCheckedInGuests(new Set());
        setAllCheckInsData(prev =>
          prev.filter(c => (c.check_in_day || 1) !== selectedCheckInDay)
        );
        setEarlyCheckIns(new Set());
        setCheckInTimestamps({});

        toast.success(`All guest check-ins${isMultiDay ? ` for Day ${selectedCheckInDay}` : ''} have been cleared.`);
      } catch (error: any) {
        console.error('Clear all error:', error);
        toast.error(error.message || "An unexpected error occurred");
      }
    }
  };

  const isEventMoreThanOneDayAway = () => {
    if (!eventData?.start_date) return false;

    const eventDate = new Date(eventData.start_date);
    const now = new Date();
    const oneDayInMs = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

    return eventDate.getTime() - now.getTime() > oneDayInMs;
  };

  const isCheckInDisabled = (attendee: any) => {
    // If event doesn't require payment verification, allow check-in
    if (!eventData?.payment_verification_required) return false;

    // If it's a free registration via coupon, allow check-in regardless of status
    if (attendee.ai_validation_result && Number(attendee.ai_validation_result.finalPrice) === 0) {
      return false;
    }

    // If payment status is null or undefined, allow check-in (for free events)
    if (!attendee.payment_status) return false;

    // Disable check-in if payment is pending or rejected
    return attendee.payment_status === 'pending' || attendee.payment_status === 'rejected';
  };

  const handleCheckInWithEarlyWarning = async (guestId: string, isEarlyCheckIn: boolean = false) => {
    if (!eventData) {
      toast.error('No event data available');
      return;
    }

    if (!user) {
      toast.error("Please sign in to check in guests.");
      navigate(`/auth?redirectTo=${encodeURIComponent(window.location.pathname)}`);
      return;
    }

    // Find the attendee to check payment status
    const attendee = attendees.find(a => a.email === guestId);
    if (attendee && isCheckInDisabled(attendee)) {
      toast.error("Cannot check in attendee. Payment verification is pending or rejected.");
      return;
    }

    // Check if event is more than 1 day away and not an early check-in
    if (isEventMoreThanOneDayAway() && !isEarlyCheckIn) {
      const eventDate = new Date(eventData.start_date);
      const eventDateStr = eventDate.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });

      const shouldEarlyCheckIn = window.confirm(
        `This event is scheduled for ${eventDateStr}, which is more than 1 day away.\n\n` +
        `Are you sure you want to check in this guest early?\n\n` +
        `This is typically done for pre-event registration or special circumstances.`
      );

      if (shouldEarlyCheckIn) {
        // Proceed with early check-in
        await performCheckIn(guestId, true);
      } else {
        toast.info('Check-in cancelled by user');
        return;
      }
    } else {
      // Normal check-in
      await performCheckIn(guestId, false);
    }
  };

  const performCheckIn = async (guestId: string, isEarlyCheckIn: boolean, checkInMethod: 'qr' | 'manual' = 'manual') => {
    try {
      const timestamp = new Date().toISOString();

      // Find the attendee record to get attendee_id
      const attendee = attendees.find(a => a.email === guestId);

      if (!attendee) {
        toast.error("Attendee not found");
        return;
      }

      // Check if already checked in for the selected day (prevent duplicates)
      const { data: existingCheckIn } = await (supabase as any)
        .from('event_check_ins')
        .select('id')
        .eq('event_id', eventData.id)
        .eq('attendee_id', attendee.id)
        .eq('check_in_day', selectedCheckInDay)
        .maybeSingle();

      if (existingCheckIn) {
        const dayLabel = isMultiDay ? ` for Day ${selectedCheckInDay}` : '';
        toast.info("Already checked in", {
          description: `Guest is already checked in${dayLabel}`
        });
        return;
      }

      // Save to database first
      const { error: dbError } = await (supabase as any)
        .from('event_check_ins')
        .insert({
          event_id: eventData.id,
          attendee_id: attendee.id,
          user_id: attendee.user_id,
          checked_in_by: user?.id || attendee.user_id, // Fallback if user context is missing
          checked_in_at: timestamp,
          check_in_method: checkInMethod,
          is_early_check_in: isEarlyCheckIn,
          check_in_day: selectedCheckInDay
        });

      if (dbError) {
        if ((dbError as any).code === '23505') {
          const dayLabel = isMultiDay ? ` for Day ${selectedCheckInDay}` : '';
          toast.info("Already checked in", {
            description: `Guest is already checked in${dayLabel}`
          });
        } else {
          console.error('Failed to save check-in to database:', dbError);
          toast.error("Check-in failed", {
            description: dbError.message
          });
        }
        return;
      }

      // Add to allCheckInsData
      setAllCheckInsData(prev => [...prev, {
        attendee_id: attendee.id,
        checked_in_at: timestamp,
        is_early_check_in: isEarlyCheckIn,
        check_in_day: selectedCheckInDay
      }]);

      // Update local state after successful database insert
      setCheckedInGuests(prev => {
        const newSet = new Set(prev);
        newSet.add(guestId);
        return newSet;
      });

      // Update early check-ins if needed
      if (isEarlyCheckIn) {
        setEarlyCheckIns(prev => {
          const newSet = new Set(prev);
          newSet.add(guestId);
          return newSet;
        });
      }

      // Update timestamps
      setCheckInTimestamps(prev => ({
        ...prev,
        [guestId]: timestamp
      }));

      const dayLabel = isMultiDay ? ` for Day ${selectedCheckInDay}` : '';
      const message = isEarlyCheckIn
        ? `Guest has been checked in early (before event date)${dayLabel}.`
        : `Guest has been checked in${dayLabel}.`;

      toast.success(message);
    } catch (error: any) {
      console.error('Check-in error:', error);
      toast.error(error.message || "An unexpected error occurred");
    }
  };

  const handleQRCodeScan = async (scannedData: string) => {
    try {
      // Handle manual ticket ID entry
      if (scannedData.startsWith('manual:')) {
        const ticketId = scannedData.replace('manual:', '');

        // Find attendee by ticket ID
        const attendee = attendees.find(a => a.ticket_id === ticketId);

        if (!attendee) {
          setIsInvalidTicket(true);
          setScannedTicketId(ticketId);
          setScannedAttendee(null);
          setShowQRScanResult(true);
          toast.error(`No attendee found with ticket ID: ${ticketId}`);
          return;
        }

        // Check if already checked in
        if (checkedInGuests.has(attendee.email)) {
          const dayLabel = isMultiDay ? ` for Day ${selectedCheckInDay}` : '';
          toast.success(`${attendee.full_name || attendee.email} is already checked in${dayLabel}.`);
          setIsInvalidTicket(false);
          setScannedAttendee(attendee);
          setShowQRScanResult(true);
          return;
        }

        // Proceed with check-in
        await performCheckIn(attendee.email, false, 'manual');
        setLastCheckedInAttendee({
          name: attendee.full_name || attendee.email,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });
        setIsInvalidTicket(false);
        setScannedAttendee(attendee);
        setShowQRScanResult(true);
        return;
      }

      // Handle QR code data - expected format: "email:ticketId"
      const parts = scannedData.split(':');

      if (parts.length < 2) {
        sonner.error("Invalid QR code format.");
        return;
      }

      const [userEmail, ticketId] = parts;

      // Find attendee by email
      const guestByEmail = attendees.find(attendee => attendee.email === userEmail);

      if (!guestByEmail) {
        setIsInvalidTicket(true);
        setScannedTicketId(ticketId);
        setScannedAttendee(null);
        setShowQRScanResult(true);
        sonner.error(`No attendee found with email: ${userEmail}`);
        return;
      }

      // Verify ticket ID
      if (guestByEmail.ticket_id !== ticketId) {
        setIsInvalidTicket(true);
        setScannedTicketId(ticketId);
        setScannedAttendee(null);
        setShowQRScanResult(true);
        toast.error(`Invalid ticket ID!`);
        return;
      }

      const guest = guestByEmail;

      if (checkedInGuests.has(guest.email)) {
        const dayLabel = isMultiDay ? ` for Day ${selectedCheckInDay}` : '';
        sonner.success(`${guest.full_name || guest.email} is already checked in${dayLabel}.`);
        setIsInvalidTicket(false);
        setScannedAttendee(guest);
        setShowQRScanResult(true);
        return;
      }

      await performCheckIn(guest.email, false, 'qr');
      setLastCheckedInAttendee({
        name: guest.full_name || guest.email,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
      setIsInvalidTicket(false);
      setScannedAttendee(guest);
      setShowQRScanResult(true);

    } catch (error) {
      console.error('Scan process error:', error);
      sonner.error("Could not process the QR code.");
    }
  };

  const generateAttendeeQRCode = (guestEmail: string, ticketId?: string) => {
    // Format: email:ticketId (matches scanner expectations)
    return `${guestEmail}:${ticketId || 'N/A'}`;
  };

  const downloadAttendeeList = async (format: 'csv' | 'xlsx' = 'csv') => {
    try {
      // First, get all custom fields for this event
      const { data: customFields, error: customFieldsError } = await (supabase as any)
        .from('event_custom_fields')
        .select('field_title')
        .eq('event_id', eventData?.id ?? eventId)
        .order('display_order', { ascending: true });

      if (customFieldsError) {
      }

      // Prepare headers - only include the specified fields
      const headers = [
        'Name',
        'Email',
        'Registration Date',
        'Ticket ID'
      ];

      // Add custom field headers
      if (customFields && customFields.length > 0) {
        customFields.forEach((field: any) => {
          headers.push(field.field_title);
        });
      }

      // Prepare data for each attendee
      const data = [];

      for (const attendee of attendees) {
        const row = [
          attendee.full_name || 'N/A',
          attendee.email || 'N/A',
          attendee.registrationTime ? new Date(attendee.registrationTime).toLocaleString() : 'N/A',
          attendee.ticket_id || 'N/A'
        ];

        // Add custom field responses (use preloaded customFields when available)
        if (customFields && customFields.length > 0) {
          if (attendee.customFields && Object.keys(attendee.customFields).length > 0) {
            customFields.forEach((field: any) => {
              row.push(attendee.customFields[field.field_title] ?? 'N/A');
            });
          } else {
            const { data: customFieldResponses, error: responsesError } = await (supabase as any)
              .from('event_custom_field_responses')
              .select(`
                response_value,
                event_custom_fields ( field_title )
              `)
              .eq('event_id', eventData?.id ?? eventId)
              .eq('user_id', attendee.user_id);
            if (!responsesError && customFieldResponses) {
              const responseMap = new Map();
              customFieldResponses.forEach((response: any) => {
                responseMap.set(response.event_custom_fields?.field_title, response.response_value);
              });
              customFields.forEach((field: any) => {
                row.push(responseMap.get(field.field_title) || 'N/A');
              });
            } else {
              customFields.forEach(() => row.push('N/A'));
            }
          }
        }

        data.push(row);
      }

      const fileName = `attendee-list-${eventData?.title?.replace(/[^a-z0-9]/gi, '_') || 'event'}-${new Date().toISOString().split('T')[0]}`;

      if (format === 'csv') {
        // CSV Download
        const csvContent = [headers, ...data]
          .map(row => row.map(cell => `"${cell}"`).join(','))
          .join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `${fileName}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

      } else if (format === 'xlsx') {
        // XLSX Download
        const worksheet = XLSX.utils.aoa_to_sheet([headers, ...data]);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Attendees');

        // Auto-size columns
        const maxWidth = headers.reduce((max, header) => Math.max(max, header.length), 0);
        worksheet['!cols'] = [{ width: maxWidth + 2 }];

        XLSX.writeFile(workbook, `${fileName}.xlsx`);
      }

      haptics.success();
      toast.success(`Successfully downloaded attendee list as ${format.toUpperCase()} for ${eventData?.title}`);
    } catch (error) {
      haptics.error();
      toast.error("Failed to download attendee list. Please try again.");
    }
  };

  const handleAttendeeClick = async (attendee: any) => {
    if (attendeeModalCleanupTimerRef.current) {
      window.clearTimeout(attendeeModalCleanupTimerRef.current);
      attendeeModalCleanupTimerRef.current = null;
    }
    haptics.selection();
    setSelectedAttendee(attendee);
    setShowAttendeeModal(true);

    try {
      // Load custom field responses for this attendee
      const { data: customFieldResponses, error: responsesError } = await (supabase as any)
        .from('event_custom_field_responses')
        .select(`
          response_value,
          event_custom_fields (
            field_title,
            field_type,
            field_options
          )
        `)
        .eq('event_id', eventData?.id ?? eventId)
        .eq('user_id', attendee.user_id);

      if (!responsesError && customFieldResponses) {
        setAttendeeCustomFields(customFieldResponses);
      } else {
        setAttendeeCustomFields([]);
      }
    } catch (error) {
      setAttendeeCustomFields([]);
    }
  };

  const getProgressBarWidth = () => {
    if (!eventData) return 0;

    // If capacity is unlimited or not set, show full progress bar
    if (!eventData.capacity || eventData.capacity === 0 || eventData.capacity === -1) {
      return 100;
    }

    // Calculate percentage based on attendees vs capacity
    const percentage = (attendees.length / eventData.capacity) * 100;
    return Math.min(percentage, 100);
  };

  if (!user) return null;

  if (isLoading) {
    return (
      <div className="min-h-screen w-full bg-white dark:bg-black">
        {/* Morning Haze */}
        <div
          className="fixed inset-0 z-0 dark:hidden"
          style={{
            backgroundImage: `
              radial-gradient(circle at 50% 100%, rgba(253, 224, 71, 0.4) 0%, transparent 60%),
              radial-gradient(circle at 50% 100%, rgba(251, 191, 36, 0.4) 0%, transparent 70%),
              radial-gradient(circle at 50% 100%, rgba(244, 114, 182, 0.5) 0%, transparent 80%)
            `,
          }}
        />
        {/* Midnight Mist */}
        <div
          className="fixed inset-0 z-0 hidden dark:block"
          style={{
            backgroundImage: `
              radial-gradient(circle at 50% 100%, rgba(70, 85, 110, 0.5) 0%, transparent 60%),
              radial-gradient(circle at 50% 100%, rgba(99, 102, 241, 0.4) 0%, transparent 70%),
              radial-gradient(circle at 50% 100%, rgba(181, 184, 208, 0.3) 0%, transparent 80%)
            `,
          }}
        />

        {/* Header is now rendered globally in App.tsx */}

        {/* Loading Content */}
        <div className="pt-16 lg:pt-20 pb-6 lg:pb-8 relative z-10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 xl:px-16">
            <div className="max-w-4xl mx-auto">
              <div className="space-y-6">
                {/* Header Skeleton */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <Skeleton className="h-10 w-10 rounded-lg" />
                    <div className="space-y-2">
                      <Skeleton className="h-6 w-48" />
                      <Skeleton className="h-4 w-32" />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-9 w-20" />
                    <Skeleton className="h-9 w-24" />
                  </div>
                </div>

                {/* Tabs Skeleton */}
                <div className="flex space-x-8">
                  <Skeleton className="h-8 w-20" />
                  <Skeleton className="h-8 w-24" />
                </div>

                {/* Content Skeleton */}
                <div className="space-y-4">
                  <Skeleton className="h-32 w-full rounded-lg" />
                  <Skeleton className="h-24 w-full rounded-lg" />
                  <Skeleton className="h-48 w-full rounded-lg" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!eventData) {
    return (
      <div className="min-h-screen w-full bg-white dark:bg-black">
        {/* Morning Haze */}
        <div
          className="fixed inset-0 z-0 dark:hidden"
          style={{
            backgroundImage: `
              radial-gradient(circle at 50% 100%, rgba(253, 224, 71, 0.4) 0%, transparent 60%),
              radial-gradient(circle at 50% 100%, rgba(251, 191, 36, 0.4) 0%, transparent 70%),
              radial-gradient(circle at 50% 100%, rgba(244, 114, 182, 0.5) 0%, transparent 80%)
            `,
          }}
        />
        {/* Midnight Mist */}
        <div
          className="fixed inset-0 z-0 hidden dark:block"
          style={{
            backgroundImage: `
              radial-gradient(circle at 50% 100%, rgba(70, 85, 110, 0.5) 0%, transparent 60%),
              radial-gradient(circle at 50% 100%, rgba(99, 102, 241, 0.4) 0%, transparent 70%),
              radial-gradient(circle at 50% 100%, rgba(181, 184, 208, 0.3) 0%, transparent 80%)
            `,
          }}
        />

        {/* Header is now rendered globally in App.tsx */}

        {/* Error Content */}
        <div className="pt-16 lg:pt-20 pb-6 lg:pb-8 relative z-10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 xl:px-16">
            <div className="max-w-4xl mx-auto">
              <div className="flex items-center justify-center py-12">
                <div className="text-center">
                  <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
                  <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-2">Event Not Found</h2>
                  <p className="text-gray-600 dark:text-gray-400 mb-4">The event you're looking for doesn't exist or you don't have permission to access it.</p>
                  <Button onClick={() => { haptics.tap(); navigate('/explore'); }}>
                    Back to Explore
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return {
      month: date.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
      day: date.getDate().toString(),
      fullDate: date.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric'
      }),
      time: date.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      })
    };
  };

  const formatEndTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  const formatEndDate = (dateString: string) => {
    const date = new Date(dateString);
    return {
      month: date.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
      day: date.getDate().toString(),
      fullDate: date.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric'
      }),
      time: date.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      })
    };
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  const dateInfo = eventData.start_date ? formatDate(eventData.start_date) : null;
  const endDateInfo = eventData.end_date ? formatEndDate(eventData.end_date) : null;
  const endTime = eventData.end_date ? formatEndTime(eventData.end_date) : null;

  // Check if start and end dates are different
  const areDatesDifferent = () => {
    if (!eventData.start_date || !eventData.end_date) return false;
    const startDate = new Date(eventData.start_date);
    const endDate = new Date(eventData.end_date);
    return startDate.toDateString() !== endDate.toDateString();
  };

  const eventLink = eventData ? getEventShareUrl(eventData) : `${window.location.origin}/event/${eventId}`;

  // Helper function to format registration time
  const formatRegistrationTime = (timestamp: string) => {
    const registrationDate = new Date(timestamp);
    const now = new Date();
    const diffInMs = now.getTime() - registrationDate.getTime();
    const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
    const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
    const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));

    if (diffInMinutes < 1) {
      return 'Just now';
    } else if (diffInMinutes < 60) {
      return `${diffInMinutes}m ago`;
    } else if (diffInHours < 24) {
      return `${diffInHours}h ago`;
    } else if (diffInDays === 1) {
      return '1 day ago';
    } else if (diffInDays < 7) {
      return `${diffInDays} days ago`;
    } else {
      // For older registrations, show the actual date
      return registrationDate.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: registrationDate.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
      });
    }
  };

  // Download all tickets
  const downloadAllTickets = async () => {
    try {
      toast.success("Preparing all tickets for download...");

      // This function would need to be implemented to actually download individual tickets
      // For now, we'll just show a message that it's not implemented
      toast.success("Ticket download functionality is not yet implemented.");

    } catch (error) {
      toast.error("Failed to download all tickets. Please try again.");
    }
  };

  // Generate tickets for attendees who don't have them
  const generateMissingTickets = async (attendeesData: any[]) => {
    try {
      // Find attendees without ticket IDs
      const attendeesWithoutTickets = attendeesData.filter(attendee => !attendee.ticket_id);

      if (attendeesWithoutTickets.length === 0) {
        return; // All attendees already have tickets
      }

      // For now, we'll just show a message that tickets need to be generated
      // The actual ticket generation would require the database function to be properly set up
      toast.success(`${attendeesWithoutTickets.length} attendees need tickets generated. Please run the ticket generation script in the database.`);

    } catch (error) {
    }
  };

  return (
    <div className="min-h-screen w-full bg-white dark:bg-black">
      {/* Morning Haze */}
      <div
        className="fixed inset-0 z-0 dark:hidden"
        style={{
          backgroundImage: `
            radial-gradient(circle at 50% 100%, rgba(253, 224, 71, 0.4) 0%, transparent 60%),
            radial-gradient(circle at 50% 100%, rgba(251, 191, 36, 0.4) 0%, transparent 70%),
            radial-gradient(circle at 50% 100%, rgba(244, 114, 182, 0.5) 0%, transparent 80%)
          `,
        }}
      />
      {/* Midnight Mist */}
      <div
        className="fixed inset-0 z-0 hidden dark:block"
        style={{
          backgroundImage: `
            radial-gradient(circle at 50% 100%, rgba(70, 85, 110, 0.5) 0%, transparent 60%),
            radial-gradient(circle at 50% 100%, rgba(99, 102, 241, 0.4) 0%, transparent 70%),
            radial-gradient(circle at 50% 100%, rgba(181, 184, 208, 0.3) 0%, transparent 80%)
          `,
        }}
      />

      {/* Header is now rendered globally in App.tsx */}

      {/* Main Content */}
      <div className="pt-16 lg:pt-20 pb-6 lg:pb-8 relative z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 xl:px-16">
          <div className="max-w-4xl mx-auto">
            {/* Event Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-gray-100 break-words">{eventData.title}</h1>
              <Button
                variant="outline"
                className="flex items-center gap-2 w-full sm:w-auto h-10 px-5 rounded-xl border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-white shadow-sm transition-all duration-200"
                onClick={() => { haptics.tap(); navigate(`/event/${eventData?.slug || eventData?.id || eventId}`); }}
              >
                Event Page <ExternalLink className="w-4 h-4 ml-0.5" />
              </Button>
            </div>

            {/* Tabs */}
            <div className="border-b border-gray-200 dark:border-gray-700 mb-6 sm:mb-8">
              <nav className="flex space-x-4 sm:space-x-8 overflow-x-auto">
                <button
                  onClick={() => {
                    haptics.selection();
                    setActiveTab('overview');
                    setSearchParams({ tab: 'overview' });
                  }}
                  className={`py-2 px-1 font-medium text-sm whitespace-nowrap relative ${activeTab === 'overview'
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                    }`}
                >
                  Overview
                  {activeTab === 'overview' && (
                    <motion.div
                      layoutId="navigationUnderline"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 dark:bg-blue-400"
                      transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                    />
                  )}
                </button>
                <button
                  onClick={() => {
                    haptics.selection();
                    setActiveTab('attendees');
                    setSearchParams({ tab: 'attendees' });
                  }}
                  className={`py-2 px-1 font-medium text-sm whitespace-nowrap relative ${activeTab === 'attendees'
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                    }`}
                >
                  Attendees
                  {activeTab === 'attendees' && (
                    <motion.div
                      layoutId="navigationUnderline"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 dark:bg-blue-400"
                      transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                    />
                  )}
                </button>
                <button
                  onClick={() => {
                    haptics.selection();
                    setActiveTab('resources');
                    setSearchParams({ tab: 'resources' });
                  }}
                  className={`py-2 px-1 font-medium text-sm whitespace-nowrap relative ${activeTab === 'resources'
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                    }`}
                >
                  Resources
                  {activeTab === 'resources' && (
                    <motion.div
                      layoutId="navigationUnderline"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 dark:bg-blue-400"
                      transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                    />
                  )}
                </button>
                <button
                  onClick={() => {
                    haptics.selection();
                    setActiveTab('certificates');
                    setSearchParams({ tab: 'certificates' });
                  }}
                  className={`py-2 px-1 font-medium text-sm whitespace-nowrap relative ${activeTab === 'certificates'
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                    }`}
                >
                  Certificates
                  {activeTab === 'certificates' && (
                    <motion.div
                      layoutId="navigationUnderline"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 dark:bg-blue-400"
                      transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                    />
                  )}
                </button>
                {eventData?.payment_verification_required && (
                  <button
                    onClick={() => {
                      haptics.selection();
                      setActiveTab('payments');
                      setSearchParams({ tab: 'payments' });
                    }}
                    className={`py-2 px-1 font-medium text-sm whitespace-nowrap relative ${activeTab === 'payments'
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                      }`}
                  >
                    Payments
                    {activeTab === 'payments' && (
                      <motion.div
                        layoutId="navigationUnderline"
                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 dark:bg-blue-400"
                        transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                      />
                    )}
                  </button>
                )}
                {eventData?.feedback_enabled && (
                  <button
                    onClick={() => {
                      haptics.selection();
                      setActiveTab('feedback');
                      setSearchParams({ tab: 'feedback' });
                    }}
                    className={`py-2 px-1 font-medium text-sm whitespace-nowrap relative ${activeTab === 'feedback'
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                      }`}
                  >
                    Feedback
                    {activeTab === 'feedback' && (
                      <motion.div
                        layoutId="navigationUnderline"
                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 dark:bg-blue-400"
                        transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                      />
                    )}
                  </button>
                )}
                <button
                  onClick={() => { haptics.selection(); setActiveTab('analytics'); }}
                  className={`py-2 px-1 font-medium text-sm whitespace-nowrap relative ${activeTab === 'analytics'
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                    }`}
                >
                  Analytics
                  {activeTab === 'analytics' && (
                    <motion.div
                      layoutId="navigationUnderline"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 dark:bg-blue-400"
                      transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                    />
                  )}
                </button>
                <button
                  onClick={() => { haptics.selection(); setActiveTab('timeline'); }}
                  className={`py-2 px-1 font-medium text-sm whitespace-nowrap relative ${activeTab === 'timeline'
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                    }`}
                >
                  Timeline
                  {activeTab === 'timeline' && (
                    <motion.div
                      layoutId="navigationUnderline"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 dark:bg-blue-400"
                      transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                    />
                  )}
                </button>
                <button
                  onClick={() => { haptics.selection(); setActiveTab('waitlist'); }}
                  className={`py-2 px-1 font-medium text-sm whitespace-nowrap relative ${activeTab === 'waitlist'
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                    }`}
                >
                  Waitlist
                  {activeTab === 'waitlist' && (
                    <motion.div
                      layoutId="navigationUnderline"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 dark:bg-blue-400"
                      transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                    />
                  )}
                </button>
              </nav>
            </div>

            {/* Tab Content */}
            {activeTab === 'overview' && (
              <div className="space-y-6 sm:space-y-8">

                {/* Event Details Cards */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
                  {/* Left Column - Event Preview Card */}
                  <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 overflow-hidden w-full lg:h-full" style={{ maxWidth: '520px' }}>
                    {/* Top Banner - Event Image or Guest List */}
                    {eventData.image_url ? (
                      <div className="p-3">
                        <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-700">
                          <img
                            src={eventData.image_url.startsWith('http')
                              ? eventData.image_url
                              : getStoragePublicUrl('event-images', eventData.image_url)}
                            alt={eventData.title}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                              e.currentTarget.nextElementSibling?.classList.remove('hidden');
                            }}
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent"></div>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-gradient-to-br from-green-400 via-blue-500 to-purple-500 p-6 text-center relative overflow-hidden">
                        <div className="absolute inset-0 bg-black/10"></div>
                        <div className="relative z-10">
                          <div className="text-white font-bold text-xl leading-tight mb-2">
                            <div>YOU'RE</div>
                            <div>ON THE</div>
                            <div>GUEST-</div>
                            <div>LIST*</div>
                          </div>
                          <div className="text-white/90 text-sm text-right">
                            <div>*HOW</div>
                            <div>LUCKY</div>
                            <div>YOU</div>
                            <div>ARE</div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Event Details */}
                    <div className="p-6 space-y-5">
                      {/* Event Title */}
                      <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 break-words leading-tight">{eventData.title}</h3>

                      {/* Date & Time */}
                      {dateInfo && (
                        <div className="space-y-3">
                          <div className="flex items-center gap-3 text-gray-700 dark:text-gray-300">
                            <div className="w-8 h-8 bg-gray-100/50 dark:bg-gray-800/40 backdrop-blur-sm rounded-lg flex items-center justify-center">
                              <Calendar className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                            </div>
                            <div className="flex flex-col">
                              <span className="font-medium break-words">
                                Start Date: {dateInfo.fullDate}
                              </span>
                              {areDatesDifferent() && endDateInfo && (
                                <span className="font-medium break-words">
                                  End Date: {endDateInfo.fullDate}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-3 text-gray-700 dark:text-gray-300">
                            <div className="w-8 h-8 bg-gray-100/50 dark:bg-gray-800/40 backdrop-blur-sm rounded-lg flex items-center justify-center">
                              <Clock className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                            </div>
                            <div className="flex flex-col">
                              <span className="font-medium break-words">
                                {dateInfo.time} - {endTime || endDateInfo?.time || dateInfo.time}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Location */}
                      <div className="space-y-3">
                        <div className="flex items-start gap-3">
                          <div className="w-8 h-8 bg-gray-100/50 dark:bg-gray-800/40 backdrop-blur-sm rounded-lg flex items-center justify-center flex-shrink-0">
                            {(eventData as any).is_hybrid ? (
                              <div className="flex flex-col items-center gap-0.5">
                                <MapPin className="w-3 h-3 text-gray-600 dark:text-gray-400" />
                                <Monitor className="w-3 h-3 text-gray-600 dark:text-gray-400" />
                              </div>
                            ) : (eventData as any).is_virtual ? (
                              <Monitor className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                            ) : (
                              <MapPin className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-col min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-gray-900 dark:text-gray-100 font-medium truncate">
                                  {(eventData as any).is_hybrid ? "Hybrid Event" : eventData.location?.split(',')[0]}
                                </span>
                                {!(eventData as any).is_virtual && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(eventData.location || '')}`, '_blank');
                                    }}
                                    className="text-gray-400 dark:text-gray-500 hover:text-blue-500 transition-colors inline-flex items-center justify-center -translate-y-[1px]"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                              {eventData.location?.includes(',') && (
                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate italic">
                                  {eventData.location.split(',').slice(1).join(',').trim()}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                        {(eventData as any).is_hybrid && (
                          <div className="text-gray-600 dark:text-gray-400 text-sm ml-11 break-words">
                            <div>📍 {eventData.location?.split(',')[0]}</div>
                            <div>💻 Online meeting available</div>
                          </div>
                        )}
                      </div>

                      {/* Hosted By + Event Link removed (too much vertical space) */}
                    </div>
                  </div>

                  {/* Right Column - Event Stats + Actions (web) */}
                  <div className="flex flex-col gap-6 sm:gap-8 lg:h-full">
                    <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-4 lg:p-5">
                      <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-3">Event Statistics</h3>

                      {/* Event Stats */}
                      <div className="space-y-2">
                        <div className="flex justify-between items-center pb-2 border-b border-gray-200 dark:border-gray-700">
                          <span className="text-gray-600 dark:text-gray-400">Registration Status</span>
                          {eventData?.registration_paused && eventData?.pause_reason ? (
                            <Badge variant="outline" className="border-red-500 text-red-500 bg-red-50 dark:bg-red-900/20">
                              Admin Paused
                            </Badge>
                          ) : eventData?.registration_paused ? (
                            <Badge variant="outline" className="border-amber-500 text-amber-500 bg-amber-50 dark:bg-amber-900/20">
                              Paused
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="border-green-500 text-green-500 bg-green-50 dark:bg-green-900/20">
                              Active
                            </Badge>
                          )}
                        </div>

                        <div className="flex justify-between items-center pb-2 border-b border-gray-200 dark:border-gray-700">
                          <span className="text-gray-600 dark:text-gray-400">Visibility</span>
                          {eventData?.is_public ? (
                            <Badge variant="outline" className="border-blue-500 text-blue-500 bg-blue-50 dark:bg-blue-900/20">
                              Public
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="border-purple-500 text-purple-500 bg-purple-50 dark:bg-purple-900/20">
                              Private
                            </Badge>
                          )}
                        </div>

                        <div className="flex justify-between items-center pb-2 border-b border-gray-200 dark:border-gray-700">
                          <span className="text-gray-600 dark:text-gray-400">Event Type</span>
                          {(eventData as any)?.is_hybrid ? (
                            <Badge variant="outline" className="border-indigo-500 text-indigo-500 bg-indigo-50 dark:bg-indigo-900/20">
                              Hybrid
                            </Badge>
                          ) : (eventData as any)?.is_virtual ? (
                            <Badge variant="outline" className="border-cyan-500 text-cyan-500 bg-cyan-50 dark:bg-cyan-900/20">
                              Virtual
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="border-orange-500 text-orange-500 bg-orange-50 dark:bg-orange-900/20">
                              In-Person
                            </Badge>
                          )}
                        </div>

                        <div className="flex justify-between items-center pb-2 border-b border-gray-200 dark:border-gray-700">
                          <span className="text-gray-600 dark:text-gray-400">Ticket Price</span>
                          {eventData?.is_free ? (
                            <Badge variant="outline" className="border-emerald-500 text-emerald-500 bg-emerald-50 dark:bg-emerald-900/20">
                              Free
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="border-violet-500 text-violet-500 bg-violet-50 dark:bg-violet-900/20">
                              ₹{eventData?.ticket_price || 0}
                            </Badge>
                          )}
                        </div>

                        <div className="flex justify-between items-center">
                          <span className="text-gray-600 dark:text-gray-400">Created</span>
                          <span className="text-gray-900 dark:text-gray-100">
                            {new Date(eventData?.created_at).toLocaleDateString()}
                          </span>
                        </div>

                        {/* Event ID removed on web to reduce height */}
                      </div>
                    </div>

                    {/* Web-only: Event Actions below stats, stacked full-width */}
                    <div className="hidden lg:block lg:mt-auto bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-4 lg:p-5">
                      <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-3">Event Actions</h3>
                      <div className="flex flex-col gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full justify-center bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-900/20 dark:hover:text-blue-400 hover:border-blue-200 dark:hover:border-blue-800 flex items-center gap-1.5"
                          onClick={handleShareEvent}
                        >
                          <Share className="w-4 h-4" />
                          <span className="font-medium">Share</span>
                        </Button>

                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full justify-center bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 hover:text-gray-900 dark:hover:bg-gray-700 dark:hover:text-white hover:border-gray-300 dark:hover:border-gray-600 flex items-center gap-1.5"
                          onClick={() => { haptics.tap(); navigate(`/create-event?edit=${eventData?.id ?? eventId}`); }}
                        >
                          <Edit className="w-4 h-4" />
                          <span className="font-medium">Edit</span>
                        </Button>

                        <Button
                          variant="outline"
                          size="sm"
                          className={`w-full justify-center flex items-center gap-1.5 bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 ${eventData?.registration_paused
                            ? 'text-green-600 dark:text-green-400 hover:text-green-600 dark:hover:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/20 hover:border-green-300 dark:hover:border-green-700'
                            : 'text-amber-600 dark:text-amber-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20 hover:border-amber-300 dark:hover:border-amber-700'
                            }`}
                          onClick={togglePauseRegistration}
                          disabled={isPauseLoading || (eventData?.registration_paused && !!eventData?.pause_reason)}
                        >
                          {eventData?.registration_paused ? (
                            <Play className="w-4 h-4" />
                          ) : (
                            <Pause className="w-4 h-4" />
                          )}
                          <span className="font-medium">
                            {eventData?.registration_paused ? 'Resume' : 'Pause'}
                          </span>
                        </Button>

                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                className="w-full justify-center bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-red-600 dark:text-red-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 hover:border-red-300 dark:hover:border-red-700 flex items-center gap-1.5"
                                onClick={handleDeleteEvent}
                              >
                                <Trash2 className="w-4 h-4" />
                                <span className="font-medium">Delete</span>
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-xs">
                              <p className="text-xs">
                                Deleting an event will permanently remove it and all associated data
                              </p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Event Actions Section */}
                <div className="lg:hidden bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-4 sm:p-6">
                  <div className="flex flex-col gap-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Event Actions</h3>
                      {/* Mobile: 3-up row + full-width edit */}
                      <div className="grid grid-cols-3 gap-2 w-full sm:hidden">
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full justify-center bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-900/20 dark:hover:text-blue-400 hover:border-blue-200 dark:hover:border-blue-800 flex items-center gap-1.5"
                          onClick={handleShareEvent}
                        >
                          <Share className="w-4 h-4" />
                          <span className="font-medium">Share</span>
                        </Button>

                        <Button
                          variant="outline"
                          size="sm"
                          className={`w-full justify-center flex items-center gap-1.5 bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 ${eventData?.registration_paused
                            ? 'text-green-600 dark:text-green-400 hover:text-green-600 dark:hover:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/20 hover:border-green-300 dark:hover:border-green-700'
                            : 'text-amber-600 dark:text-amber-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20 hover:border-amber-300 dark:hover:border-amber-700'
                            }`}
                          onClick={togglePauseRegistration}
                          disabled={isPauseLoading || (eventData?.registration_paused && !!eventData?.pause_reason)}
                        >
                          {eventData?.registration_paused ? (
                            <Play className="w-4 h-4" />
                          ) : (
                            <Pause className="w-4 h-4" />
                          )}
                          <span className="font-medium">
                            {eventData?.registration_paused ? 'Resume' : 'Pause'}
                          </span>
                        </Button>

                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                className="w-full justify-center bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-red-600 dark:text-red-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 hover:border-red-300 dark:hover:border-red-700 flex items-center gap-1.5"
                                onClick={handleDeleteEvent}
                              >
                                <Trash2 className="w-4 h-4" />
                                <span className="font-medium">Delete</span>
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-xs">
                              <p className="text-xs">
                                Deleting an event will permanently remove it and all associated data
                              </p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>

                        <Button
                          variant="outline"
                          size="sm"
                          className="col-span-3 w-full justify-center bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 hover:text-gray-900 dark:hover:bg-gray-700 dark:hover:text-white hover:border-gray-300 dark:hover:border-gray-600 flex items-center gap-1.5"
                          onClick={() => { haptics.tap(); navigate(`/create-event?edit=${eventData?.id ?? eventId}`); }}
                        >
                          <Edit className="w-4 h-4" />
                          <span className="font-medium">Edit</span>
                        </Button>
                      </div>

                      {/* Desktop: original row layout */}
                      <div className="hidden sm:flex sm:flex-wrap gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-900/20 dark:hover:text-blue-400 hover:border-blue-200 dark:hover:border-blue-800 flex items-center gap-1.5"
                          onClick={handleShareEvent}
                        >
                          <Share className="w-4 h-4" />
                          <span className="font-medium">Share</span>
                        </Button>

                        <Button
                          variant="outline"
                          size="sm"
                          className="bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 hover:text-gray-900 dark:hover:bg-gray-700 dark:hover:text-white hover:border-gray-300 dark:hover:border-gray-600 flex items-center gap-1.5"
                          onClick={() => { haptics.tap(); navigate(`/create-event?edit=${eventData?.id ?? eventId}`); }}
                        >
                          <Edit className="w-4 h-4" />
                          <span className="font-medium">Edit</span>
                        </Button>

                        <Button
                          variant="outline"
                          size="sm"
                          className={`flex items-center gap-1.5 bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 ${eventData?.registration_paused
                            ? 'text-green-600 dark:text-green-400 hover:text-green-600 dark:hover:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/20 hover:border-green-300 dark:hover:border-green-700'
                            : 'text-amber-600 dark:text-amber-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20 hover:border-amber-300 dark:hover:border-amber-700'
                            }`}
                          onClick={togglePauseRegistration}
                          disabled={isPauseLoading || (eventData?.registration_paused && !!eventData?.pause_reason)}
                        >
                          {eventData?.registration_paused ? (
                            <Play className="w-4 h-4" />
                          ) : (
                            <Pause className="w-4 h-4" />
                          )}
                          <span className="font-medium">
                            {eventData?.registration_paused ? 'Resume' : 'Pause'}
                          </span>
                        </Button>

                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                className="bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-red-600 dark:text-red-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 hover:border-red-300 dark:hover:border-red-700 flex items-center gap-1.5"
                                onClick={handleDeleteEvent}
                              >
                                <Trash2 className="w-4 h-4" />
                                <span className="font-medium">Delete</span>
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-xs">
                              <p className="text-xs">
                                Deleting an event will permanently remove it and all associated data
                              </p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                    </div>

                    {/* Admin Pause Warning */}
                    {eventData?.registration_paused && eventData?.pause_reason && (
                      <div className="rounded-md border border-red-200 dark:border-red-700 bg-red-50/60 dark:bg-red-900/20 p-3 text-sm text-red-700 dark:text-red-300">
                        <div className="flex items-start">
                          <AlertTriangle className="w-4 h-4 mr-2 mt-0.5 flex-shrink-0" />
                          <div>
                            <div className="font-medium">Registration Paused by Administrator</div>
                            <div className="mt-1">Reason: {eventData.pause_reason}</div>
                            <div className="mt-1">Contact: team@nxsevents.in</div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Analytics Overview Section */}
                <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-4 sm:p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Analytics Overview</h3>
                    <Button
                      variant="outline"
                      className="flex items-center gap-2 w-full sm:w-auto h-10 px-5 rounded-xl border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-white shadow-sm transition-all duration-200"
                      onClick={() => { haptics.selection(); setActiveTab('analytics'); }}
                    >
                      Full Analytics <ArrowLeft className="w-4 h-4 rotate-180" />
                    </Button>
                  </div>

                  {/* Analytics Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                    {/* Views Card */}
                    <div className="bg-gray-50/50 dark:bg-gray-800/40 backdrop-blur-sm rounded-xl p-4 border border-gray-200/30 dark:border-gray-700/30">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="text-sm font-medium text-gray-500 dark:text-gray-400">Page Views</h4>
                        <div className="p-1.5 bg-blue-100 dark:bg-blue-900/30 rounded-full">
                          <TrendingUp className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        </div>
                      </div>
                      <div className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                        {eventData?.analytics_views || 0}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        {eventData?.analytics_unique_visitors || 0} unique visitors
                      </div>
                    </div>

                    {/* Registrations Card */}
                    <div className="bg-gray-50/50 dark:bg-gray-800/40 backdrop-blur-sm rounded-xl p-4 border border-gray-200/30 dark:border-gray-700/30">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="text-sm font-medium text-gray-500 dark:text-gray-400">Registrations</h4>
                        <div className="p-1.5 bg-green-100 dark:bg-green-900/30 rounded-full">
                          <Users className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
                        </div>
                      </div>
                      <div className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                        {attendees.length}
                      </div>
                    </div>

                    {/* Conversion Rate Card */}
                    <div className="bg-gray-50/50 dark:bg-gray-800/40 backdrop-blur-sm rounded-xl p-4 border border-gray-200/30 dark:border-gray-700/30">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="text-sm font-medium text-gray-500 dark:text-gray-400">Visitor Conversion</h4>
                        <div className="p-1.5 bg-purple-100 dark:bg-purple-900/30 rounded-full">
                          <ArrowUpRight className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                        </div>
                      </div>
                      <div className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                        {eventData?.analytics_unique_visitors ?
                          Math.round((attendees.length / eventData.analytics_unique_visitors) * 100) : 0}%
                      </div>
                    </div>

                    {/* Event Performance Score Card */}
                    <div className="bg-gray-50/50 dark:bg-gray-800/40 backdrop-blur-sm rounded-xl p-4 border border-gray-200/30 dark:border-gray-700/30">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="text-sm font-medium text-gray-500 dark:text-gray-400">Performance</h4>
                        <div className="p-1.5 bg-orange-100 dark:bg-orange-900/30 rounded-full">
                          <Trophy className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                        </div>
                      </div>
                      <div className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                        {calculatePerformanceScore()}/100
                      </div>
                    </div>
                  </div>

                  <div className="text-center mt-6">
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      View detailed analytics including attendance, engagement metrics, and feedback analysis in the Analytics tab.
                    </p>
                  </div>
                </div>



                {/* Recent Registrations */}
                <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-4 sm:p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Recent Registrations</h3>
                    <Button
                      variant="outline"
                      className="flex items-center gap-2 w-full sm:w-auto h-10 px-5 rounded-xl border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-white shadow-sm transition-all duration-200"
                      onClick={() => { haptics.selection(); setActiveTab('attendees'); }}
                    >
                      All Attendees <ArrowLeft className="w-4 h-4 rotate-180" />
                    </Button>
                  </div>
                  {attendees.length > 0 ? (
                    <div className="space-y-3">
                      {attendees
                        .sort((a, b) => new Date(b.registrationTime).getTime() - new Date(a.registrationTime).getTime())
                        .slice(0, 3)
                        .map((attendee, index) => (
                          <div key={index} className="flex items-center gap-3 p-3 bg-white/50 dark:bg-gray-800/30 backdrop-blur-sm border border-gray-200/50 dark:border-gray-700/50 rounded-xl transition-all duration-300 hover:shadow-sm">
                            <ProfileImage
                              avatarUrl={attendee?.avatar_url}
                              fullName={attendee?.full_name}
                              email={attendee?.email}
                              size="md"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="font-medium text-gray-900 dark:text-gray-100 break-words">{attendee?.full_name || 'Attendee'}</div>
                            </div>
                            <div className="bg-green-100 dark:bg-green-900/20 text-green-800 dark:text-green-200 text-xs px-2 py-1 rounded-full flex-shrink-0">
                              Going
                            </div>
                            <div className="text-xs text-gray-500 dark:text-gray-400 flex-shrink-0">
                              {attendee.registrationTime ? formatRegistrationTime(attendee.registrationTime) : 'Unknown'}
                            </div>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <p className="text-gray-500 dark:text-gray-400">No registrations yet</p>
                  )}
                </div>

                {/* Hosts Section */}
                <HostManagement
                  eventId={eventData?.id ?? eventId!}
                  eventCreatorId={eventData.creator_id}
                  currentUserId={user.id}
                />
              </div>
            )}

            {activeTab === 'resources' && (
              <div className="space-y-6 sm:space-y-8">
                <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-4 sm:p-6">
                  <div className="flex flex-col gap-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Event Resources</h3>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          Upload and manage files for this event – rulebooks, seating charts, problem statements, and more.
                        </p>
                      </div>
                    </div>

                    <EventResourcesManager
                      files={resourceFiles}
                      isLoading={isLoadingResources}
                      isUploading={isUploadingResources}
                    />
                  </div>
                </div>
              </div>
            )}
            {activeTab === 'certificates' && (
              <div className="space-y-6 sm:space-y-8">
                {/* Certificates Visibility Toggle Card */}
                <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-4 sm:p-6 overflow-hidden">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-6 mb-6 border-b border-gray-100 dark:border-gray-800">
                    <div className="flex-1">
                      <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-1">Certificate Status</h3>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        {certConfig
                          ? "Control when attendees can view their auto-generated certificates."
                          : "Configure your certificate template to enable auto-generation for participants."
                        }
                      </p>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => { haptics.tap(); navigate(`/event/${resourceEventId}/manage/certificates`); }}
                      className="h-10 px-5 rounded-xl bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:text-blue-600 dark:hover:text-blue-300 shadow-sm transition-all flex items-center gap-2"
                    >
                      <Settings className="w-4 h-4" />
                      Configure Template
                    </Button>
                  </div>

                  <div className="flex flex-col gap-6">
                    {/* Make Active Toggle */}
                    <div className="flex items-center justify-between">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[14px] font-semibold text-gray-900 dark:text-gray-100">Make Active</span>
                        <span className="text-[12px] text-gray-500 dark:text-gray-400 leading-tight">Enable certificate viewing for attendees</span>
                      </div>
                      <Switch
                        checked={certConfig?.is_active || false}
                        disabled={!certConfig || isUpdatingCertVisibility}
                        onCheckedChange={async (checked) => {
                          if (!certConfig || isUpdatingCertVisibility) return;
                          haptics.toggle();
                          setIsUpdatingCertVisibility(true);
                          try {
                            const { error } = await supabase
                              .from('event_certificates')
                              .update({ is_active: checked })
                              .eq('id', certConfig.id);

                            if (error) throw error;
                            setCertConfig({ ...certConfig, is_active: checked });
                            sonner.success(checked ? "Certificates Live" : "Certificates Hidden", {
                              description: checked
                                ? "Now visible to eligible attendees."
                                : "Access has been disabled.",
                            });
                          } catch (err) {
                            sonner.error("Update Failed", {
                              description: "Try again later."
                            });
                          } finally {
                            setIsUpdatingCertVisibility(false);
                          }
                        }}
                      />
                    </div>

                    {/* Only Checked-in Toggle */}
                    <div className="flex items-center justify-between">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[14px] font-semibold text-gray-900 dark:text-gray-100">Only Checked-in</span>
                        <span className="text-[12px] text-gray-500 dark:text-gray-400 leading-tight">Only show to attendees who checked-in</span>
                      </div>
                      <Switch
                        checked={certConfig?.only_checked_in || false}
                        disabled={!certConfig || isUpdatingCertVisibility}
                        onCheckedChange={async (checked) => {
                          if (!certConfig || isUpdatingCertVisibility) return;
                          haptics.toggle();
                          setIsUpdatingCertVisibility(true);
                          try {
                            const { error } = await supabase
                              .from('event_certificates')
                              .update({ only_checked_in: checked })
                              .eq('id', certConfig.id);

                            if (error) throw error;
                            setCertConfig({ ...certConfig, only_checked_in: checked });
                            sonner.info(checked ? "Access Restricted" : "Access Open", {
                              description: checked
                                ? "Only for checked-in participants."
                                : "All registered users can view.",
                            });
                          } catch (err) {
                            sonner.error("Update Failed", {
                              description: "Could not update setting."
                            });
                          } finally {
                            setIsUpdatingCertVisibility(false);
                          }
                        }}
                      />
                    </div>
                  </div>

                  {!certConfig && (
                    <div className="mt-4 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
                      <p className="text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
                        <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5 opacity-90" />
                        <span>This toggle is disabled because you haven't configured a certificate for this event.</span>
                      </p>
                    </div>
                  )}
                </div>

                {/* Team Members Management Header & Search - Same style as attendee list */}
                <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-4 sm:p-6 mt-8">
                  <div className="flex flex-col gap-4 mb-6">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Attendee List</h3>

                    <div className="flex-1 relative">
                      <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none z-10">
                        <Search
                          className="w-4 h-4 text-gray-500 dark:text-gray-400 opacity-100"
                          strokeWidth={2.25}
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="Search attendees..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="relative z-0 w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50/50 dark:bg-gray-800/40 backdrop-blur-sm text-gray-900 dark:text-gray-100"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {filteredAttendees.map((attendee, index) => (
                      <div
                        key={attendee.id}
                        className="flex flex-col gap-2 p-3 bg-white/50 dark:bg-gray-800/30 backdrop-blur-sm border border-gray-200/50 dark:border-gray-700/50 rounded-xl transition-all duration-300 hover:shadow-sm"
                      >
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <ProfileImage
                              avatarUrl={attendee.avatar_url}
                              fullName={attendee.full_name}
                              size="sm"
                            />
                            <h4 className="font-medium text-[13px] text-gray-900 dark:text-gray-100 truncate">{attendee.full_name}</h4>

                            {/* Team members count or list inline */}
                            <div className="hidden sm:flex items-center gap-2 border-l border-gray-300 dark:border-gray-700/50 pl-3 ml-1">
                              <span className="text-[10px] font-bold text-gray-900 dark:text-gray-200 uppercase tracking-widest">Team:</span>
                              <div className="flex flex-wrap gap-1.5">
                                {attendeeCertsMap[attendee.id]?.length > 0 ? (
                                  attendeeCertsMap[attendee.id].map(cert => (
                                    <div
                                      key={cert.id}
                                      className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 bg-white/60 dark:bg-gray-800/40 rounded-md border border-gray-100 dark:border-gray-700/50 text-[10px] text-gray-900 dark:text-gray-200 group/item"
                                    >
                                      <span>{cert.full_name}</span>
                                      <button
                                        onClick={async () => {
                                          try {
                                            haptics.tap();
                                            const { error } = await supabase
                                              .from('event_additional_certificates')
                                              .delete()
                                              .eq('id', cert.id);
                                            if (error) throw error;
                                            setAttendeeCertsMap(prev => ({
                                              ...prev,
                                              [attendee.id]: prev[attendee.id].filter(c => c.id !== cert.id)
                                            }));
                                            toast({ title: "Removed", description: "Member removed." });
                                          } catch (err) {
                                            toast({ title: "Error", description: "Operation failed." });
                                          }
                                        }}
                                        className="w-3.5 h-3.5 rounded flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all ml-0.5"
                                      >
                                        <X className="w-2.5 h-2.5" />
                                      </button>
                                    </div>
                                  ))
                                ) : (
                                  <span className="text-[10px] italic text-gray-400">None</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 rounded-lg p-0 text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/40 transition-colors"
                            onClick={() => {
                              haptics.tap();
                              setIsAddingAttendeeCert(isAddingAttendeeCert === attendee.id ? null : attendee.id);
                            }}
                          >
                            <Plus className={`w-3.5 h-3.5 transition-transform duration-200 ${isAddingAttendeeCert === attendee.id ? 'rotate-45' : ''}`} />
                          </Button>
                        </div>

                        {/* Inline Form - Ultra-compact */}
                        <AnimatePresence>
                          {isAddingAttendeeCert === attendee.id && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              className="overflow-hidden"
                            >
                              <div className="flex gap-2 p-1 pt-0">
                                <Input
                                  placeholder="New member name"
                                  value={newCertRecipient}
                                  onChange={(e) => setNewCertRecipient(e.target.value)}
                                  className="h-7 text-[12px] bg-white/70 dark:bg-gray-900/70 border-none shadow-none focus-visible:ring-1 focus-visible:ring-blue-500/50"
                                  autoFocus
                                />
                                <Button
                                  size="sm"
                                  className="h-7 px-2.5 bg-blue-600 hover:bg-blue-700 shadow-sm"
                                  onClick={async () => {
                                    if (!newCertRecipient) return;
                                    try {
                                      haptics.medium();
                                      const { data, error } = await supabase
                                        .from('event_additional_certificates')
                                        .insert({
                                          event_id: eventData.id,
                                          attendee_id: attendee.id,
                                          full_name: newCertRecipient,
                                          certificate_url: certConfig?.template_url || '',
                                          certificate_name: `Team Member: ${newCertRecipient}`
                                        })
                                        .select()
                                        .single();

                                      if (error) throw error;

                                      setAttendeeCertsMap(prev => ({
                                        ...prev,
                                        [attendee.id]: [...(prev[attendee.id] || []), data]
                                      }));
                                      setNewCertRecipient('');
                                      setIsAddingAttendeeCert(null);
                                      haptics.success();
                                    } catch (err) {
                                      toast({ title: "Error", description: "Failed." });
                                    }
                                  }}
                                >
                                  <Check className="w-3 h-3" />
                                </Button>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>

                        {/* Mobile view for team members (visible when many rows) */}
                        <div className="sm:hidden flex flex-wrap gap-1.5 mt-0.5">
                          {attendeeCertsMap[attendee.id]?.length > 0 && (
                            <span className="text-[10px] text-gray-900 dark:text-gray-200 font-bold uppercase tracking-widest mr-1">Team:</span>
                          )}
                          {attendeeCertsMap[attendee.id]?.map(cert => (
                            <div key={cert.id} className="inline-flex items-center gap-1.5 pl-2 pr-1 py-0.5 bg-gray-100/50 dark:bg-gray-800/50 rounded-md border border-gray-200/30 dark:border-gray-700/30">
                              <span className="text-[10px] text-gray-900 dark:text-gray-200">
                                {cert.full_name}
                              </span>
                              <button
                                onClick={async () => {
                                  try {
                                    haptics.tap();
                                    const { error } = await supabase
                                      .from('event_additional_certificates')
                                      .delete()
                                      .eq('id', cert.id);
                                    if (error) throw error;
                                    setAttendeeCertsMap(prev => ({
                                      ...prev,
                                      [attendee.id]: prev[attendee.id].filter(c => c.id !== cert.id)
                                    }));
                                    toast({ title: "Removed", description: "Member removed." });
                                  } catch (err) {
                                    toast({ title: "Error", description: "Operation failed." });
                                  }
                                }}
                                className="w-3.5 h-3.5 rounded flex items-center justify-center text-gray-400 hover:text-red-500 transition-all"
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}

                    {filteredAttendees.length === 0 && (
                      <div className="text-center py-16 bg-white/20 dark:bg-gray-900/20 backdrop-blur-md rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-800">
                        <Users className="w-12 h-12 text-gray-300 dark:text-gray-700 mx-auto mb-3" />
                        <p className="text-gray-500 dark:text-gray-400 text-sm">Waiting for participants to register...</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
            {activeTab === 'feedback' && eventData?.feedback_enabled ? (
              <div className="space-y-4">
                <div className="space-y-3">
                  <h3 className="font-semibold text-gray-900 dark:text-gray-100">Feedback Responses</h3>
                  <div className="flex items-center gap-2">
                    {/* Configure Feedback Button */}
                    <Button
                      variant="outline"
                      onClick={() => { haptics.tap(); setShowFeedbackBuilder(true); }}
                      className="flex-1 inline-flex items-center gap-2"
                    >
                      <Settings className="w-4 h-4" />
                      Configure
                    </Button>
                    {/* Feedback Reminder Button */}
                    {eventData?.feedback_enabled && (
                      <Button
                        variant="outline"
                        onClick={async () => {
                          try {
                            haptics.medium();
                            const result = await FeedbackReminderService.sendManualFeedbackReminder(eventData.id);
                            haptics.success();
                            toast.success(result.message);
                            // Refresh notifications to show the new ones immediately
                            await loadNotifications();
                          } catch (error) {
                            haptics.error();
                            toast.error(error.message || 'Failed to send feedback reminders');
                          }
                        }}
                        className="flex-1 inline-flex items-center gap-2 text-orange-600 border-orange-200 hover:bg-orange-600 dark:text-orange-400 dark:border-orange-800 dark:hover:bg-orange-900/20"
                      >
                        <Mail className="w-4 h-4" />
                        Remind
                      </Button>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" className="flex-1 inline-flex items-center gap-2">
                          <span>Download</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem onClick={downloadFeedbackCSV}>Download as CSV</DropdownMenuItem>
                        <DropdownMenuItem onClick={downloadFeedbackExcel}>Download as Excel</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>

                {/* Feedback Form Summary */}
                <div className="bg-white/70 dark:bg-gray-900/40 backdrop-blur-sm rounded-xl border border-gray-200/50 dark:border-gray-800/50 p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium text-gray-900 dark:text-gray-100">Feedback Form</h4>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        {eventData?.feedback_form_id ? 'Form configured' : 'No form configured'}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-sm text-gray-600 dark:text-gray-400">
                        {eventData?.feedback_form_id ? 'Active' : 'Inactive'}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        {eventData?.feedback_form_id ? 'Collecting responses' : 'Not collecting'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Feedback Stats */}
                {eventData?.end_date && new Date() > new Date(eventData.end_date) && (
                  <div className="bg-white/70 dark:bg-gray-900/40 backdrop-blur-sm rounded-xl border border-gray-200/50 dark:border-gray-800/50 p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-medium text-gray-900 dark:text-gray-100">Feedback Response Rate</h4>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          {feedbackRows.length} responses received
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                          {attendees.length > 0 ? Math.round((feedbackRows.length / attendees.length) * 100) : 0}%
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          of {attendees.length} attendees
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Responses List */}
                <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl border border-gray-200/50 dark:border-gray-800/50 overflow-hidden shadow-lg">
                  <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
                    <div className="font-medium text-gray-900 dark:text-gray-100">Individual Responses</div>
                    {feedbackLoading && <div className="text-xs text-gray-500">Loading…</div>}
                  </div>
                  <div className="divide-y divide-gray-200 dark:divide-gray-700">
                    {feedbackRows.length === 0 ? (
                      <div className="p-8 text-center">
                        <div className="w-12 h-12 bg-gray-100 dark:bg-gray-700 rounded-lg flex items-center justify-center mx-auto mb-3">
                          <MessageSquare className="w-6 h-6 text-gray-400" />
                        </div>
                        <p className="text-sm font-medium text-gray-900 dark:text-gray-100 mb-1">No feedback submitted yet</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">When attendees submit feedback, it will appear here.</p>
                      </div>
                    ) : feedbackRows.map((r) => (
                      <button key={r.id} onClick={() => openResponseDetails(r.id)} className="w-full p-4 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-full overflow-hidden bg-gray-200 dark:bg-gray-700 flex items-center justify-center">
                            {r.avatar_url ? (
                              <img src={r.avatar_url} alt="avatar" className="h-full w-full object-cover" />
                            ) : (
                              <span className="text-xs text-gray-600 dark:text-gray-300">{(r.full_name || r.email || 'U')[0]}</span>
                            )}
                          </div>
                          <div className="text-left">
                            <div className="text-sm font-medium text-gray-900 dark:text-gray-100">{r.full_name || r.email || r.user_id.substring(0, 8)}</div>
                            <div className="text-xs text-gray-500 dark:text-gray-400">{r.answers} answers</div>
                          </div>
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          {new Date(r.created_at).toLocaleString()}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Response Detail Modal */}
                {showResponseModal && responseDetails && (
                  <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center">
                    <div className="bg-white dark:bg-gray-900 w-[95vw] max-w-[560px] mx-auto rounded-xl border border-gray-200 dark:border-gray-700 p-5">
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <div className="text-base font-semibold text-gray-900 dark:text-gray-100">Response</div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">{new Date(responseDetails.created_at).toLocaleString()}</div>
                        </div>
                        <button className="text-gray-500" onClick={() => setShowResponseModal(false)}>✕</button>
                      </div>
                      <div className="space-y-3 max-h-[60vh] overflow-auto pr-1">
                        {responseDetails.items.map((it, idx) => (
                          <div key={idx} className="p-3 rounded-md border border-gray-200 dark:border-gray-700">
                            <div className="text-sm font-medium text-gray-900 dark:text-gray-100 mb-1">{it.question}</div>
                            <div className="text-sm text-gray-700 dark:text-gray-300">{it.answer || '—'}</div>
                          </div>
                        ))}
                      </div>
                      <div className="mt-4 flex justify-end">
                        <button className="px-3 py-1.5 rounded-md border text-sm" onClick={() => setShowResponseModal(false)}>Close</button>
                      </div>
                    </div>
                  </div>
                )}

              </div>
            ) : activeTab === 'feedback' && (
              <div className="space-y-4">
                <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl border border-gray-200/50 dark:border-gray-800/50 p-8 text-center shadow-lg">
                  <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-lg flex items-center justify-center mx-auto mb-4">
                    <MessageSquare className="w-8 h-8 text-gray-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">Feedback Not Enabled</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                    Enable feedback collection to gather insights from your attendees.
                  </p>
                  <Button
                    onClick={() => {
                      // Navigate to event edit page or open feedback form builder
                      navigate(`/event/${eventData?.id}/edit`);
                    }}
                    className="bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    Configure Feedback
                  </Button>
                </div>
              </div>
            )}

            {activeTab === 'attendees' && (
              <div className="space-y-6 sm:space-y-8">
                {/* At a Glance Section */}

                {/* At a Glance */}
                <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-4 sm:p-6">
                  <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-4">
                    {isMultiDay ? `Day ${selectedCheckInDay} — At a Glance` : 'At a Glance'}
                  </h3>
                  <div className="text-3xl font-bold text-green-600 dark:text-green-400 mb-2">{checkedInGuests.size} Checked In</div>
                  <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 mb-2">
                    <div
                      className="bg-green-500 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${attendees.length > 0 ? (checkedInGuests.size / attendees.length) * 100 : 0}%` }}
                    ></div>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-sm">
                    <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                      <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
                      <span>{attendees.length} Registered</span>
                    </div>
                    {eventData.capacity && eventData.capacity > 0 && (
                      <span className="text-gray-500 dark:text-gray-400">• {eventData.capacity - attendees.length} spots left</span>
                    )}
                  </div>
                </div>

                {/* Check In Action */}
                <div
                  className="bg-white/70 dark:bg-gray-900/40 backdrop-blur-md rounded-xl shadow-sm border border-gray-200/50 dark:border-gray-800/50 p-4 cursor-pointer hover:border-green-400 dark:hover:border-green-400/50 transition-all duration-300"
                  onClick={() => { haptics.tap(); setShowCheckInModal(true); }}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-green-50 dark:bg-green-900/20 rounded-lg flex items-center justify-center">
                      <ScanLine className="w-5 h-5 text-green-600 dark:text-green-500" />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-medium text-gray-900 dark:text-gray-100">Check In Attendees</h4>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Scan QR or manual check-in</p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-gray-400 dark:text-gray-500" />
                  </div>
                </div>

                {/* Guest List */}
                <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-4 sm:p-6">
                  <div className="flex flex-col gap-4 mb-6">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Attendee List</h3>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full sm:w-auto h-9 px-4 rounded-xl border-green-600/70 dark:border-green-500/60 text-green-700 dark:text-green-300 hover:bg-green-50 hover:text-green-800 dark:hover:bg-green-900/20 dark:hover:text-green-200 shadow-sm transition-colors"
                        onClick={() => window.open(`/event/${eventData?.slug || eventData?.id || eventId}/attendees/spreadsheet`, '_blank', 'noopener,noreferrer')}
                      >
                        <FileSpreadsheet className="w-4 h-4 mr-2" />
                        Open Spreadsheet
                      </Button>

                      <div className="flex gap-2 flex-1 sm:flex-initial">
                        {isMultiDay && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                className="flex-1 sm:w-auto h-9 px-4 rounded-xl border-blue-600/30 dark:border-blue-400/30 text-blue-700 dark:text-blue-300 hover:bg-blue-50 hover:text-blue-800 dark:hover:bg-blue-900/20 dark:hover:text-blue-200 shadow-sm transition-all duration-200"
                              >
                                <Calendar className="w-4 h-4 mr-2" />
                                Day {selectedCheckInDay}
                                <ChevronDown className="w-4 h-4 ml-1 opacity-50" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-60 rounded-xl border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/95 shadow-xl p-1.5">
                              <DropdownMenuItem
                                disabled
                                className="text-[11px] uppercase tracking-wide text-slate-400 dark:text-slate-500 cursor-default px-3 py-1.5"
                              >
                                Select Event Day
                              </DropdownMenuItem>
                              {eventDays.map((day) => {
                                const isSelected = selectedCheckInDay === day.dayNumber;
                                return (
                                  <DropdownMenuItem
                                    key={day.dayNumber}
                                    onClick={() => {
                                      haptics.tap();
                                      setSelectedCheckInDay(day.dayNumber);
                                    }}
                                    className={`flex items-center justify-between rounded-lg cursor-pointer py-2 px-3 transition-colors outline-none focus:bg-blue-50 dark:focus:bg-blue-900/40 group ${isSelected ? 'bg-blue-50/50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-200' : 'text-slate-700 dark:text-slate-300'}`}
                                  >
                                    <div className="flex flex-col min-w-0">
                                      <span className={`text-[13px] font-medium leading-none mb-1 ${isSelected ? 'text-blue-700 dark:text-blue-300' : 'text-slate-700 dark:text-slate-300 group-focus:text-blue-900 dark:group-focus:text-blue-100'}`}>
                                        Day {day.dayNumber}
                                      </span>
                                      <span className={`text-[10px] ${isSelected ? 'text-blue-600/70 dark:text-blue-400/70' : 'text-slate-500 dark:text-slate-400 group-focus:text-blue-800/70 dark:group-focus:text-blue-200/70'} truncate`}>
                                        {new Date(day.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                                      </span>
                                    </div>
                                    {isSelected && <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 ml-2" />}
                                  </DropdownMenuItem>
                                );
                              })}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="outline"
                              size="sm"
                              className="flex-1 sm:w-auto h-9 px-4 rounded-xl border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-white shadow-sm transition-colors"
                            >
                              <FileSpreadsheet className="w-4 h-4 mr-2" />
                              Download
                              <ChevronDown className="w-4 h-4 ml-1 opacity-50" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48 rounded-xl border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/95 shadow-xl p-1.5">
                            <DropdownMenuItem
                              disabled
                              className="text-[11px] uppercase tracking-wide text-slate-400 dark:text-slate-500 cursor-default px-3 py-1.5"
                            >
                              Export Data
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => downloadAttendeeList('csv')}
                              className="rounded-lg flex items-center gap-2 cursor-pointer py-2.5 px-3 outline-none focus:bg-blue-50 focus:text-blue-700 dark:focus:bg-blue-900/40 dark:focus:text-blue-300 transition-colors"
                            >
                              <FileText className="w-4 h-4 text-gray-500 group-hover:text-blue-500" />
                              <span className="text-[13px] font-medium text-slate-700 dark:text-slate-300">CSV</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => downloadAttendeeList('xlsx')}
                              className="rounded-lg flex items-center gap-2 cursor-pointer py-2.5 px-3 outline-none focus:bg-blue-50 focus:text-blue-700 dark:focus:bg-blue-900/40 dark:focus:text-blue-300 transition-colors"
                            >
                              <FileSpreadsheet className="w-4 h-4 text-gray-500 group-hover:text-blue-500" />
                              <span className="text-[13px] font-medium text-slate-700 dark:text-slate-300">Excel</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  </div>

                  {/* Search and Filter/Sort Bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-6">
                    <div className="flex-1 relative">
                      <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none z-10">
                        <Search
                          className="w-4 h-4 text-gray-500 dark:text-gray-400 opacity-100"
                          strokeWidth={2.25}
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="Search attendees..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="relative z-0 w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50/50 dark:bg-gray-800/40 backdrop-blur-sm text-gray-900 dark:text-gray-100"
                      />
                    </div>

                    {/* Filter and Sort Buttons Container */}
                    <div className="flex gap-2">
                      {/* Filter Dropdown */}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="outline"
                            className="flex items-center gap-2 h-10 px-4 rounded-xl border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-white shadow-sm transition-colors"
                          >
                            <Filter className="w-4 h-4" />
                            <span className="hidden sm:inline">{getFilterDisplayText()}</span>
                            <span className="sm:hidden">Filter</span>
                            <ChevronDown className="w-4 h-4 opacity-50" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="w-56 rounded-xl border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/95 shadow-xl p-1.5">
                          <DropdownMenuItem
                            disabled
                            className="text-[11px] uppercase tracking-wide text-slate-400 dark:text-slate-500 cursor-default px-3 py-1.5"
                          >
                            Filter Attendees
                          </DropdownMenuItem>
                          {[
                            { id: 'all', label: 'All Attendees', icon: Filter },
                            { id: 'checked-in', label: 'Checked In', icon: CheckSquare },
                            { id: 'not-checked-in', label: 'Not Checked In', icon: X },
                            { id: 'early-check-in', label: 'Early Check-in', icon: AlertTriangle }
                          ].map((item) => {
                            const isSelected = filterStatus === item.id;
                            const Icon = item.icon;
                            return (
                              <DropdownMenuItem
                                key={item.id}
                                onClick={() => handleFilterChange(item.id as any)}
                                className={`rounded-lg flex items-center gap-2 cursor-pointer py-2.5 px-3 outline-none transition-colors ${isSelected ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400' : 'text-slate-700 dark:text-slate-300 focus:bg-blue-50 focus:text-blue-700 dark:focus:bg-blue-900/40 dark:focus:text-blue-300'}`}
                              >
                                <Icon className={`w-4 h-4 ${isSelected ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500'}`} />
                                <span className="font-medium">{item.label}</span>
                              </DropdownMenuItem>
                            );
                          })}
                        </DropdownMenuContent>
                      </DropdownMenu>

                      {/* Sort Dropdown */}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="outline"
                            className="flex items-center gap-2 h-10 px-4 rounded-xl border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-white shadow-sm transition-colors"
                          >
                            <TrendingUp className="w-4 h-4" />
                            <span className="hidden sm:inline">{getSortDisplayText()}</span>
                            <span className="sm:hidden">Sort</span>
                            <ChevronDown className="w-4 h-4 opacity-50" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56 rounded-xl border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/95 shadow-xl p-1.5">
                          <DropdownMenuItem
                            disabled
                            className="text-[11px] uppercase tracking-wide text-slate-400 dark:text-slate-500 cursor-default px-3 py-1.5"
                          >
                            Sort Attendees
                          </DropdownMenuItem>
                          {[
                            { id: 'name', label: 'Name', icon: User },
                            { id: 'email', label: 'Email', icon: Mail },
                            { id: 'registration-time', label: 'Registration Time', icon: Calendar },
                            { id: 'check-in-time', label: 'Check-in Time', icon: CheckSquare }
                          ].map((item) => {
                            const isSelected = sortBy === item.id;
                            const Icon = item.icon;
                            return (
                              <DropdownMenuItem
                                key={item.id}
                                onClick={() => handleSortChange(item.id as any)}
                                className={`rounded-lg flex items-center justify-between cursor-pointer py-2.5 px-3 outline-none transition-colors ${isSelected ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400' : 'text-slate-700 dark:text-slate-300 focus:bg-blue-50 focus:text-blue-700 dark:focus:bg-blue-900/40 dark:focus:text-blue-300'}`}
                              >
                                <div className="flex items-center gap-2">
                                  <Icon className={`w-4 h-4 ${isSelected ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500'}`} />
                                  <span className="font-medium">{item.label}</span>
                                </div>
                                {isSelected && (
                                  <span className="text-xs font-bold text-blue-600 dark:text-blue-400 ml-2">
                                    {sortOrder === 'asc' ? '↑' : '↓'}
                                  </span>
                                )}
                              </DropdownMenuItem>
                            );
                          })}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  {filteredAttendees.length > 0 ? (
                    <div className="space-y-2">
                      {filteredAttendees.map((attendee, index) => {
                        const isCheckedIn = checkedInGuests.has(attendee.email || `guest-${index}`);
                        return (
                          <div
                            key={index}
                            className="flex items-center justify-between px-4 py-3 bg-white/50 dark:bg-gray-800/30 backdrop-blur-sm border border-gray-200/50 dark:border-gray-700/50 rounded-xl cursor-pointer hover:bg-white/80 dark:hover:bg-gray-800/50 transition-all duration-300 hover:shadow-sm"
                            onClick={() => handleAttendeeClick(attendee)}
                          >
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                              <div className="relative">
                                <ProfileImage
                                  avatarUrl={attendee?.avatar_url}
                                  fullName={attendee?.full_name}
                                  email={attendee?.email}
                                  size="md"
                                />
                                {isCheckedIn && earlyCheckIns.has(attendee.email || `guest-${index}`) && (
                                  <span className="absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded-full text-[10px] leading-none font-semibold bg-orange-500/95 text-white dark:bg-orange-600 dark:text-white border border-white dark:border-gray-800 shadow-sm z-10">
                                    E
                                  </span>
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="font-medium text-gray-900 dark:text-gray-100 truncate">{attendee?.full_name || 'Attendee'}</div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 flex-shrink-0">
                              {(isCheckInDisabled(attendee) || (attendee.ai_validation_result && Number(attendee.ai_validation_result.finalPrice) === 0)) && (
                                <div className={`px-2 py-1 rounded-full text-xs font-medium ${isCheckedIn || (attendee.ai_validation_result && Number(attendee.ai_validation_result.finalPrice) === 0)
                                  ? 'bg-green-100 dark:bg-green-900/20 text-green-800 dark:text-green-200'
                                  : 'bg-red-100 dark:bg-red-900/20 text-red-800 dark:text-red-200'
                                  }`}>
                                  {isCheckedIn
                                    ? 'Checked'
                                    : (attendee.ai_validation_result && Number(attendee.ai_validation_result.finalPrice) === 0)
                                      ? 'Free'
                                      : 'Payment Pending'
                                  }
                                </div>
                              )}
                              <Button
                                onClick={(e) => {
                                  e.stopPropagation(); // Prevent modal from opening
                                  if (isCheckedIn) {
                                    haptics.tap();
                                    handleCheckOutAttendee(attendee.email || `guest-${index}`);
                                  } else {
                                    haptics.tap();
                                    handleCheckInWithEarlyWarning(attendee.email || `guest-${index}`);
                                  }
                                }}
                                disabled={isCheckInDisabled(attendee)}
                                variant={isCheckedIn ? "outline" : "default"}
                                size="sm"
                                className={`${isCheckedIn
                                  ? "border-green-500/60 bg-green-50/60 text-green-700 hover:bg-green-100 hover:text-green-800 dark:border-green-500/40 dark:bg-green-900/20 dark:text-green-300 dark:hover:bg-green-900/30"
                                  : "border-blue-400/70 bg-blue-100/90 text-blue-800 hover:bg-blue-200 dark:border-blue-400/70 dark:bg-blue-900/35 dark:text-blue-200 dark:hover:bg-blue-900/50"
                                  } ${isCheckInDisabled(attendee) ? "opacity-50 cursor-not-allowed" : ""} h-7 px-2.5 rounded-lg backdrop-blur-md shadow-sm ring-1 ring-black/5 dark:ring-white/10`}
                              >
                                {isCheckedIn ? (
                                  <>
                                    <Check className="w-3 h-3 mr-1" />
                                    Out
                                  </>
                                ) : (
                                  <>
                                    <Check className="w-3 h-3 mr-1" />
                                    In
                                  </>
                                )}
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : searchQuery.trim() !== '' ? (
                    <div className="text-center py-8">
                      <Search className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                      <p className="text-gray-500 break-words">No attendees found matching "{searchQuery}"</p>
                      <Button
                        onClick={() => setSearchQuery("")}
                        className="mt-3 bg-blue-600 hover:bg-blue-700 text-white"
                      >
                        Clear Search
                      </Button>
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <Users className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                      <p className="text-gray-500">No attendees yet</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Payments Tab Content */}
            {activeTab === 'payments' && eventData && (
              <div className="space-y-6 sm:space-y-8">
                {/* Payment Configuration */}
                <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-4 sm:p-5 overflow-hidden">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                    <div>
                      <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 italic">Payment Configuration</h3>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Configure ticket prices and payment methods for your event</p>
                    </div>
                    {/* Desktop Button - Top Right */}
                    <div className="hidden sm:block">
                      <Button
                        onClick={handleUpdatePaymentConfiguration}
                        disabled={isSavingPaymentConfig}
                        variant="outline"
                        className="flex items-center gap-2 w-fit h-9 px-5 rounded-xl bg-blue-50/50 dark:bg-blue-900/20 border border-blue-200/60 dark:border-blue-800/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100/50 dark:hover:bg-blue-900/30 hover:text-blue-800 dark:hover:text-blue-100 hover:border-blue-300/60 dark:hover:border-blue-700/60 shadow-sm transition-all duration-200"
                        size="sm"
                      >
                        {isSavingPaymentConfig ? (
                          <div className="flex items-center gap-2">
                            <Loader size="sm" className="text-blue-700" />
                            <span>Saving...</span>
                          </div>
                        ) : (
                          <>
                            <Check className="w-4 h-4 mr-1" />
                            <span>Save Changes</span>
                          </>
                        )}
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {isPaidTickets && (
                      <div className="transition-all duration-300 animate-in fade-in slide-in-from-top-2">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="space-y-1.5 p-2.5 bg-gray-50/80 dark:bg-gray-800/40 rounded-xl border border-gray-200/80 dark:border-gray-700/80 shadow-sm/5">
                            <label className="text-xs font-medium text-gray-700 dark:text-gray-300 ml-1">Ticket Price (₹)</label>
                            <Input type="number" value={ticketPrice} onChange={(e) => setTicketPrice(e.target.value)} placeholder="0.00" className="h-10 bg-white/60 dark:bg-gray-900/60 border-gray-200 dark:border-gray-700 rounded-lg focus:ring-blue-500" />
                          </div>

                          <div className="space-y-1.5 p-2.5 bg-gray-50/80 dark:bg-gray-800/40 rounded-xl border border-gray-200/80 dark:border-gray-700/80 shadow-sm/5">
                            <label className="text-xs font-medium text-gray-700 dark:text-gray-300 ml-1">Payment Method</label>
                            <div className="flex bg-gray-200/40 dark:bg-gray-900/60 rounded-xl p-1 mt-1 h-10 border border-gray-200/30 dark:border-gray-700/30 relative">
                              {['upi', 'offline', 'both'].map((method) => (
                                <button
                                  key={method}
                                  onClick={() => { haptics.selection(); setPaymentMethod(method as any); }}
                                  className={`flex-1 flex items-center justify-center text-xs font-bold rounded-lg transition-all duration-200 relative z-10 ${paymentMethod === method
                                      ? 'text-blue-700 dark:text-blue-400'
                                      : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                                    }`}
                                >
                                  {method.toUpperCase()}
                                  {paymentMethod === method && (
                                    <motion.div
                                      layoutId="activePaymentMethod"
                                      className="absolute inset-0 bg-white dark:bg-gray-800 rounded-lg shadow-sm -z-10"
                                      transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}
                                    />
                                  )}
                                </button>
                              ))}
                            </div>
                          </div>

                          <AnimatePresence mode="popLayout" initial={false}>
                            {(paymentMethod === "upi" || paymentMethod === "both") && (
                              <motion.div
                                key="upi-config"
                                initial={{ opacity: 0, scale: 0.98, y: -4 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.98, y: -4 }}
                                transition={{ duration: 0.2 }}
                                className="space-y-1.5 p-2.5 bg-gray-50/80 dark:bg-gray-800/40 rounded-xl border border-gray-200/80 dark:border-gray-700/80 shadow-sm/5 col-span-1 md:col-span-2"
                              >
                                <label className="text-xs font-medium text-gray-700 dark:text-gray-300 ml-1">UPI ID for Payments</label>
                                <Input type="text" value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="username@bank" className="h-10 bg-white/60 dark:bg-gray-900/60 border-gray-200 dark:border-gray-700 rounded-lg focus:ring-blue-500 font-mono text-xs" />
                                <p className="text-[10px] text-gray-400 dark:text-gray-500 ml-1">Attendees will see this ID during registration</p>
                              </motion.div>
                            )}
                          </AnimatePresence>

                          <AnimatePresence mode="popLayout" initial={false}>
                            {(paymentMethod === "offline" || paymentMethod === "both") && (
                              <motion.div
                                key="offline-config"
                                initial={{ opacity: 0, scale: 0.98, y: -4 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.98, y: -4 }}
                                transition={{ duration: 0.2 }}
                                className="space-y-1.5 p-2.5 bg-gray-50/80 dark:bg-gray-800/40 rounded-xl border border-gray-200/80 dark:border-gray-700/80 shadow-sm/5 col-span-1 md:col-span-2"
                              >
                                <label className="text-xs font-medium text-gray-700 dark:text-gray-300 ml-1">Offline Payment Instructions</label>
                                <Textarea value={offlineInstructions} onChange={(e) => setOfflineInstructions(e.target.value)} placeholder="e.g., Pay cash at the registration desk on arrival" className="bg-white/60 dark:bg-gray-900/60 border-gray-200 dark:border-gray-700 min-h-[70px] text-xs px-3 rounded-lg focus:ring-blue-500 py-3" />
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>
                    )}
                    {!isPaidTickets && (
                      <div className="flex flex-col items-center justify-center py-6 text-center">
                        <Ticket className="w-10 h-10 text-gray-300 dark:text-gray-700 mb-2" />
                        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">This is a free event. Payment configuration is not required.</p>
                        <p className="text-xs text-gray-400 dark:text-gray-600 mt-1">Visit the general edit page to change ticket status.</p>
                      </div>
                    )}
                  </div>

                  {isPaidTickets && (
                    <div className="mt-1 pt-1 border-gray-100/30 dark:border-gray-800/30 flex justify-end sm:hidden">
                      {/* Mobile Button - Bottom Full Width */}
                      <Button
                        onClick={handleUpdatePaymentConfiguration}
                        disabled={isSavingPaymentConfig}
                        variant="outline"
                        className="flex items-center justify-center gap-2 w-full h-11 px-8 rounded-xl bg-blue-50/50 dark:bg-blue-900/20 border border-blue-200/60 dark:border-blue-800/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100/50 dark:hover:bg-blue-900/30 hover:text-blue-800 dark:hover:text-blue-100 hover:border-blue-300/60 dark:hover:border-blue-700/60 shadow-sm transition-all duration-200 font-medium"
                      >
                        {isSavingPaymentConfig ? (
                          <div className="flex items-center gap-2">
                            <Loader size="sm" className="text-blue-700" />
                            <span>Saving Changes...</span>
                          </div>
                        ) : (
                          <>
                            <Check className="w-4 h-4" />
                            <span>Save Configuration</span>
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </div>

                {/* Coupon Management Accordion */}
                <Accordion
                  type="single"
                  collapsible
                  className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 overflow-hidden"
                >
                  <AccordionItem value="coupons" className="border-b-0">
                    <AccordionTrigger className="px-4 sm:px-6 py-4 hover:no-underline hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                      <div className="flex flex-col items-start gap-1 w-full text-left">
                        <span className="text-lg font-bold text-gray-900 dark:text-gray-100 italic">Coupon Management</span>
                        <span className="text-sm text-gray-600 dark:text-gray-400 font-normal leading-relaxed">Create and manage discount codes for your event.</span>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="px-4 sm:px-6 pb-6 pt-2">
                      <CouponManagement eventId={eventData.id} ticketPrice={eventData.ticket_price} />
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>

                {/* Segmented Control */}
                <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-4 sm:p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                    <div>
                      <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Payments</h3>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                        {paymentSubTab === 'verification'
                          ? 'Review and verify pending payment requests from attendees'
                          : 'View all verified and rejected payments with timing details'
                        }
                      </p>
                    </div>
                  </div>

                  {/* Segmented Control */}
                  <div className="flex bg-gray-100/50 dark:bg-gray-900/40 backdrop-blur-sm rounded-xl p-1 mb-6 border border-gray-200/30 dark:border-gray-800/30 relative">
                    <button
                      onClick={() => { haptics.selection(); setPaymentSubTab('verification'); localStorage.setItem('nx_payment_subtab', 'verification'); }}
                      className={`flex-1 py-1.5 px-4 rounded-lg text-sm font-medium transition-colors relative z-10 ${paymentSubTab === 'verification'
                        ? 'text-gray-900 dark:text-gray-100'
                        : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100'
                        }`}
                    >
                      Verification
                      {paymentSubTab === 'verification' && (
                        <motion.div
                          layoutId="activePaymentTab"
                          className="absolute inset-0 bg-white dark:bg-gray-700 rounded-lg shadow-md border border-white/5 dark:border-white/10 -z-10"
                          transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                        />
                      )}
                    </button>
                    <button
                      onClick={() => { haptics.selection(); setPaymentSubTab('history'); localStorage.setItem('nx_payment_subtab', 'history'); }}
                      className={`flex-1 py-1.5 px-4 rounded-lg text-sm font-medium transition-colors relative z-10 ${paymentSubTab === 'history'
                        ? 'text-gray-900 dark:text-gray-100'
                        : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100'
                        }`}
                    >
                      History
                      {paymentSubTab === 'history' && (
                        <motion.div
                          layoutId="activePaymentTab"
                          className="absolute inset-0 bg-white dark:bg-gray-700 rounded-lg shadow-md border border-white/5 dark:border-white/10 -z-10"
                          transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                        />
                      )}
                    </button>
                  </div>

                  {/* Payment Content */}
                  <div className="min-h-[400px] relative">
                    <AnimatePresence mode="popLayout" initial={false}>
                      {paymentSubTab === 'verification' ? (
                        <motion.div
                          key="verification-tab"
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: 10 }}
                          transition={{ duration: 0.2, ease: "easeOut" }}
                        >
                          <PaymentVerificationTab
                            eventId={eventData.id}
                            eventTitle={eventData.title}
                            onUpdate={loadEventData}
                          />
                        </motion.div>
                      ) : (
                        <motion.div
                          key="history-tab"
                          initial={{ opacity: 0, x: 10 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -10 }}
                          transition={{ duration: 0.2, ease: "easeOut" }}
                        >
                          <PaymentHistoryTab
                            eventId={eventData.id}
                            eventTitle={eventData.title}
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>
            )}

            {/* Analytics Tab Content */}
            {activeTab === 'analytics' && eventData && (
              <div className="space-y-6 sm:space-y-8">
                <EventAnalytics eventId={eventData?.id ?? eventId!} />
              </div>
            )}

            {activeTab === 'timeline' && (
              <div className="space-y-6 sm:space-y-8">
                <TimelineManager eventId={eventData?.id ?? eventId!} />
              </div>
            )}

            {activeTab === 'waitlist' && (
              <div className="space-y-6 sm:space-y-8">
                <WaitlistManager
                  eventId={eventData?.id ?? eventId!}
                  capacity={eventData?.capacity ?? null}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Check-in Modal */}
      {
        showCheckInModal && (
          <div
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl rounded-2xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden border border-gray-200/50 dark:border-gray-800/50">
              {/* Modal Header */}
              <div className="flex items-center justify-between p-4 sm:p-6 border-b border-gray-200 dark:border-gray-700">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-green-50 dark:bg-green-900/20 rounded-lg flex items-center justify-center">
                    <CheckSquare className="w-5 h-5 text-green-600 dark:text-green-500" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                      {isMultiDay ? `Check In — Day ${selectedCheckInDay}` : 'Check In'}
                    </h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {checkedInGuests.size} / {attendees.length} checked in
                      {earlyCheckIns.size > 0 && (
                        <span className="text-orange-600 dark:text-orange-400 ml-1">
                          ({earlyCheckIns.size} early)
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowCheckInModal(false)}
                  className="p-2 hover:bg-red-50 dark:hover:bg-red-900/20 text-gray-400 hover:text-red-600 dark:text-gray-500 dark:hover:text-red-400 rounded-xl transition-all duration-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Early Check-in Warning */}
              {isEventMoreThanOneDayAway() && (
                <div className="mx-4 sm:mx-6 mt-4 p-3 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-lg">
                  <p className="text-xs text-orange-800 dark:text-orange-200 flex items-center gap-2">
                    <span>⚠️</span>
                    <span>Event is more than 1 day away. Early check-ins will be marked.</span>
                  </p>
                </div>
              )}

              {/* Modal Content */}
              <div className="p-4 sm:p-6 overflow-y-auto max-h-[60vh]">
                {/* QR Scanner Button */}
                <div className="mb-6">
                  <Button
                    onClick={() => { haptics.tap(); setShowQRScanner(true); }}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center gap-2 py-6 text-base"
                  >
                    <QrCode className="w-5 h-5" />
                    Scan QR Code or Enter Ticket ID
                  </Button>
                  <p className="text-xs text-center text-gray-500 dark:text-gray-400 mt-2">
                    Use QR codes or manually enter ticket IDs for quick check-ins
                  </p>
                </div>

                {/* Empty State */}
                {attendees.length === 0 && (
                  <div className="text-center py-12">
                    <Users className="w-12 h-12 text-gray-400 dark:text-gray-500 mx-auto mb-3" />
                    <p className="text-gray-500 dark:text-gray-400 font-medium">No attendees yet</p>
                    <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">Attendees will appear here once they register</p>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="flex items-center justify-between p-4 sm:p-6 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 gap-3">
                <Button
                  variant="outline"
                  onClick={() => setShowCheckInModal(false)}
                  className="border-gray-300 dark:border-gray-600"
                >
                  Close
                </Button>
                <div className="flex gap-2">
                  <Button
                    onClick={handleCheckInAllAttendees}
                    disabled={checkedInGuests.size === attendees.length || attendees.length === 0}
                  >
                    Check In All
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleClearAllCheckIns}
                    disabled={checkedInGuests.size === 0}
                    className="border-red-300 dark:border-red-600 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
                  >
                    Clear All
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )
      }

      {/* QR Scanner Modal - Always visible if showQRScanner is true, but paused if result/modal is open */}
      {
        showQRScanner && (
          <EnhancedQRScanner
            onScan={handleQRCodeScan}
            onClose={() => setShowQRScanner(false)}
            eventId={eventData?.id ?? eventId}
            isPaused={!!(showQRScanResult || showAttendeeModal)}
            title={eventData?.title || "Event Check-in"}
            subtitle={eventData?.start_time ? new Date(eventData.start_time).toLocaleString('en-US', {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
              timeZoneName: 'short'
            }) : ""}
            checkedInCount={checkedInGuests.size}
            totalAttendees={attendees.length}
            onViewList={() => {
              setActiveTab('attendees');
              setShowQRScanner(false);
            }}
            lastCheckIn={lastCheckedInAttendee}
            currentDay={selectedCheckInDay}
            isMultiDay={isMultiDay}
          />
        )
      }

      {/* QR Scan Result Modal */}
      {
        showQRScanResult && (scannedAttendee || isInvalidTicket) && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-in fade-in duration-200">
            <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden border border-gray-200 dark:border-gray-800 animate-in zoom-in-95 duration-300">
              {/* Header / Banner */}
              <div className={`h-32 relative flex items-center justify-center overflow-hidden ${isInvalidTicket
                ? 'bg-gradient-to-br from-red-500 to-rose-600'
                : checkedInGuests.has(scannedAttendee?.email)
                  ? 'bg-gradient-to-br from-green-500 to-emerald-600'
                  : 'bg-gradient-to-br from-blue-500 to-indigo-600'
                }`}>
                <div className="absolute inset-0 bg-white/10 noise-bg opacity-30"></div>

                {/* Animated Icon */}
                <div className="relative z-10 p-4 bg-white/20 backdrop-blur-md rounded-full shadow-lg animate-in zoom-in spin-in-180 duration-500 delay-100">
                  {isInvalidTicket ? (
                    <X className="w-10 h-10 text-white" />
                  ) : checkedInGuests.has(scannedAttendee?.email) ? (
                    <Check className="w-10 h-10 text-white" />
                  ) : (
                    <User className="w-10 h-10 text-white" />
                  )}
                </div>

                <button
                  onClick={() => {
                    setShowQRScanResult(false);
                    setScannedAttendee(null);
                    setIsInvalidTicket(false);
                    setScannedTicketId(null);
                  }}
                  className="absolute top-4 right-4 p-2 bg-black/20 hover:bg-black/30 rounded-full text-white transition-colors"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 relative">
                {/* Overlapping Avatar - only show for valid attendees */}
                {!isInvalidTicket && (
                  <div className="absolute -top-10 left-1/2 transform -translate-x-1/2">
                    <div className="bg-white dark:bg-gray-900 p-1.5 rounded-full shadow-md">
                      <ProfileImage
                        avatarUrl={scannedAttendee?.avatar_url}
                        fullName={scannedAttendee?.full_name}
                        email={scannedAttendee?.email}
                        size="2xl"
                        showBorder
                        borderColor="border-white dark:border-gray-800"
                      />
                    </div>
                  </div>
                )}

                <div className={`${!isInvalidTicket ? 'mt-8' : 'mt-0'} text-center space-y-1`}>
                  <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100">
                    {isInvalidTicket ? 'INVALID TICKET' : (scannedAttendee?.full_name || 'Attendee')}
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {isInvalidTicket ? 'Ticket not found or cancelled' : scannedAttendee?.email}
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl border border-gray-100 dark:border-gray-800">
                  <div className="text-center flex-1">
                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Status</p>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${isInvalidTicket
                      ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                      : checkedInGuests.has(scannedAttendee?.email)
                        ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                        : 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
                      }`}>
                      {isInvalidTicket
                        ? 'Invalid'
                        : checkedInGuests.has(scannedAttendee?.email)
                          ? earlyCheckIns.has(scannedAttendee?.email) ? 'Early Check-in' : 'Checked In'
                          : 'Not Checked In'}
                    </span>
                  </div>
                  <div className="w-px h-8 bg-gray-200 dark:bg-gray-700 mx-2"></div>
                  <div className="text-center flex-1">
                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Ticket ID</p>
                    <span className="font-mono text-xs font-medium text-gray-900 dark:text-gray-100">
                      {isInvalidTicket ? (scannedTicketId || 'N/A') : (scannedAttendee?.ticket_id || 'N/A')}
                    </span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className={`grid ${isInvalidTicket ? 'grid-cols-1' : 'grid-cols-2'} gap-3 mt-6`}>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowQRScanResult(false);
                      setScannedAttendee(null);
                      setIsInvalidTicket(false);
                      setScannedTicketId(null);
                    }}
                    className="w-full"
                  >
                    Close
                  </Button>
                  {!isInvalidTicket && (
                    <Button
                      onClick={() => {
                        setSelectedAttendee(scannedAttendee);
                        setShowAttendeeModal(true);
                        setShowQRScanResult(false);
                        setScannedAttendee(null);
                        setIsInvalidTicket(false);
                        setScannedTicketId(null);
                      }}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                    >
                      Full Details
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )
      }

      {/* Ticket Display Modal */}
      {
        showQRCode && selectedAttendee && eventData && (
          <EventTicketView
            event={eventData}
            attendee={{
              ...selectedAttendee,
              name: selectedAttendee.full_name
            }}
            onClose={() => setShowQRCode(false)}
          />
        )
      }

      {/* Attendee Details Modal */}
      {
        (() => {
          if (!selectedAttendee) return null;

          const attendeeModalBody = (
            <div className="space-y-6">
              {/* Profile header */}
              <div className="flex items-center gap-4 border-b border-gray-200/40 dark:border-white/10 pb-5">
                <ProfileImage
                  avatarUrl={selectedAttendee?.avatar_url}
                  fullName={selectedAttendee?.full_name}
                  email={selectedAttendee?.email}
                  size="xl"
                  showBorder
                  borderColor="border-gray-200/60 dark:border-gray-700/60"
                />
                <div>
                  <h2 className="text-xl font-bold text-gray-900 dark:text-gray-50">{selectedAttendee?.full_name || 'Attendee'}</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{selectedAttendee?.email}</p>
                </div>
              </div>

              <div className="space-y-5">
                {/* Basic Information */}
                <div className="bg-gray-50/80 dark:bg-gray-800/60 border border-gray-200/60 dark:border-gray-700/60 rounded-2xl p-4 shadow-sm backdrop-blur-md">
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3 flex items-center gap-2">
                    Basic Information
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-gray-500 dark:text-gray-400">Full Name:</span>
                      <span className="font-medium text-gray-900 dark:text-gray-100 text-right">{selectedAttendee?.full_name || 'Not provided'}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-gray-500 dark:text-gray-400">Email:</span>
                      <span className="font-medium text-gray-900 dark:text-gray-100 text-right">{selectedAttendee?.email || 'Not provided'}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-gray-500 dark:text-gray-400">Registration Date:</span>
                      <span className="font-medium text-gray-900 dark:text-gray-100 text-right">
                        {selectedAttendee?.registrationTime
                          ? new Date(selectedAttendee.registrationTime).toLocaleString(undefined, {
                            year: 'numeric',
                            month: '2-digit',
                            day: '2-digit',
                            hour: 'numeric',
                            minute: '2-digit',
                            hour12: true
                          })
                          : 'Unknown'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Custom Field Responses */}
                {attendeeCustomFields.length > 0 && (
                  <div className="bg-gray-50/80 dark:bg-gray-800/60 border border-gray-200/60 dark:border-gray-700/60 rounded-2xl p-4 shadow-sm backdrop-blur-md">
                    <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3 flex items-center gap-2">
                      Additional Information
                    </h3>
                    <div className="space-y-3">
                      {attendeeCustomFields.map((response, index) => (
                        <div key={index} className="flex justify-between items-start text-sm">
                          <span className="text-gray-500 dark:text-gray-400 pr-4">
                            {response.event_custom_fields?.field_title || 'Custom Field'}:
                          </span>
                          <span className="font-medium text-gray-900 dark:text-gray-100 text-right max-w-[60%] break-words">
                            {response.response_value || 'Not provided'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Contact & Social - hidden for now to avoid duplicating email already shown in Basic Information */}

                {/* Event Status */}
                <div className="bg-gray-50/80 dark:bg-gray-800/60 border border-gray-200/60 dark:border-gray-700/60 rounded-2xl p-4 shadow-sm backdrop-blur-md">
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3 flex items-center gap-2">
                    Event Status
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-gray-500 dark:text-gray-400">Check-in Status:</span>
                      <div className="flex items-center gap-2">
                        {checkedInGuests.has(selectedAttendee?.email || '') ? (
                          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-400">
                            <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                            <span className="font-medium text-xs">
                              {earlyCheckIns.has(selectedAttendee?.email || '') ? 'Early Check-in' : 'Checked In'}
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                            <div className="w-1.5 h-1.5 bg-gray-400 rounded-full"></div>
                            <span className="font-medium text-xs">Not Checked In</span>
                          </div>
                        )}
                      </div>
                    </div>
                    {checkedInGuests.has(selectedAttendee?.email || '') && checkInTimestamps[selectedAttendee?.email || ''] && (
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-gray-500 dark:text-gray-400">Check-in Time:</span>
                        <span className="font-medium text-gray-900 dark:text-gray-100">
                          {new Date(checkInTimestamps[selectedAttendee?.email || '']).toLocaleString()}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Payment Information */}
                {eventData?.payment_verification_required && (
                  <div className="bg-gray-50/80 dark:bg-gray-800/60 border border-gray-200/60 dark:border-gray-700/60 rounded-2xl p-4 shadow-sm backdrop-blur-md">
                    <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3 flex items-center gap-2">
                      Payment Information
                    </h3>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-gray-500 dark:text-gray-400">Payment Status:</span>
                        <div className="flex items-center gap-2">
                          {selectedAttendee?.payment_status === 'verified' ? (
                            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-400">
                              <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                              <span className="font-medium text-xs">Verified</span>
                            </div>
                          ) : selectedAttendee?.payment_status === 'pending' ? (
                            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-yellow-100 dark:bg-yellow-900/40 text-yellow-700 dark:text-yellow-400">
                              <div className="w-1.5 h-1.5 bg-yellow-500 rounded-full animate-pulse"></div>
                              <span className="font-medium text-xs">Pending</span>
                            </div>
                          ) : selectedAttendee?.payment_status === 'rejected' ? (
                            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-400">
                              <div className="w-1.5 h-1.5 bg-red-500 rounded-full"></div>
                              <span className="font-medium text-xs">Rejected</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                              <div className="w-1.5 h-1.5 bg-gray-400 rounded-full"></div>
                              <span className="font-medium text-xs">Not Required</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {selectedAttendee?.payment_status && (
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-gray-500 dark:text-gray-400">Payment Method:</span>
                          <span className="font-medium text-gray-900 dark:text-gray-100">
                            {/* Use Number() to be safe with string vs number */}
                            {selectedAttendee?.ai_validation_result && Number(selectedAttendee.ai_validation_result.finalPrice) === 0 ? (
                              <span className="text-green-600 dark:text-green-400 flex items-center gap-1">
                                <Tag className="w-3 h-3" />
                                Free (Coupon Applied)
                              </span>
                            ) : (
                              selectedAttendee?.payment_screenshot_url ? 'Online (UPI)' :
                                eventData?.payment_method === 'offline' ? 'Offline' :
                                  eventData?.payment_method === 'both' ? 'Offline Request' :
                                    eventData?.payment_method === 'upi' ? 'Online (UPI) - No Screenshot' : 'Unknown'
                            )}
                          </span>
                        </div>
                      )}

                      {/* Dedicate more space to coupon info if present */}
                      {selectedAttendee?.ai_validation_result?.appliedCouponCode && (
                        <div className="flex justify-between items-center text-sm bg-green-50/50 dark:bg-green-900/10 p-2 rounded-lg border border-green-100 dark:border-green-900/20">
                          <span className="text-green-700 dark:text-green-400 font-medium">Coupon Used:</span>
                          <span className="font-bold text-green-700 dark:text-green-300 font-mono">
                            {selectedAttendee.ai_validation_result.appliedCouponCode}
                          </span>
                        </div>
                      )}

                      {selectedAttendee?.ai_validation_result?.finalPrice !== undefined && (
                        <div className="flex justify-between items-center text-sm pt-1">
                          <span className="text-gray-500 dark:text-gray-400">Final Price Paid:</span>
                          <span className="font-bold text-gray-900 dark:text-gray-100">
                            ₹{selectedAttendee.ai_validation_result.finalPrice.toLocaleString()}
                          </span>
                        </div>
                      )}

                      {selectedAttendee?.payment_screenshot_url && (
                        <div className="space-y-2 pt-2">
                          <span className="text-sm text-gray-500 dark:text-gray-400 block">Payment Screenshot:</span>
                          <div
                            className="relative border border-gray-200/50 dark:border-gray-700/50 rounded-xl overflow-hidden cursor-pointer hover:border-blue-300 dark:hover:border-blue-600 transition-colors bg-white dark:bg-gray-900"
                            onClick={() => setSelectedImage(selectedAttendee.payment_screenshot_url)}
                          >
                            <img
                              src={selectedAttendee.payment_screenshot_url}
                              alt="Payment screenshot"
                              className="w-full max-h-40 object-contain hover:opacity-90 transition-opacity"
                              onError={(e) => {
                                const target = e.currentTarget as HTMLImageElement;
                                target.style.display = "none";
                                const nextElement = target.nextElementSibling as HTMLElement;
                                if (nextElement) {
                                  nextElement.style.display = "block";
                                }
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="!mt-3 w-full">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setShowQRCode(true);
                      setShowAttendeeModal(false);
                    }}
                    className="w-full justify-center bg-blue-600 hover:bg-blue-700 text-white dark:bg-blue-600 dark:hover:bg-blue-500 font-semibold rounded-xl text-sm py-2"
                  >
                    <Ticket className="w-4 h-4 mr-2" />
                    Show Full Ticket
                  </Button>
                </div>
              </div>
            </div>
          );

          if (isMobile) {
            return (
              <Drawer open={showAttendeeModal} onOpenChange={(open) => {
                setShowAttendeeModal(open);
                if (!open) {
                  scheduleAttendeeModalCleanup();
                }
              }}>
                <DrawerContent
                  overlayClassName="bg-black/20 backdrop-blur-sm"
                  showHandle={false}
                  className="px-4 pb-0 rounded-t-[32px] max-h-[90vh] flex flex-col bg-white/95 dark:bg-gray-900/95 backdrop-blur-2xl border-t border-gray-200/40 dark:border-white/20"
                >
                  <DrawerHeader className="px-0 pb-3 flex flex-row items-start justify-between border-b border-gray-200/40 dark:border-white/10 text-left">
                    <div>
                      <DrawerTitle className="text-lg font-semibold text-gray-900 dark:text-gray-50">
                        Attendee Details
                      </DrawerTitle>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setShowAttendeeModal(false);
                        scheduleAttendeeModalCleanup();
                      }}
                      className="rounded-full h-8 w-8 bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/20 text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </DrawerHeader>
                  <div className="overflow-y-auto px-1 pt-4 pb-8 flex-1 scrollbar-hide">
                    {attendeeModalBody}
                  </div>
                </DrawerContent>
              </Drawer>
            );
          } else {
            return (
              <Dialog open={showAttendeeModal} onOpenChange={(open) => {
                setShowAttendeeModal(open);
                if (!open) {
                  scheduleAttendeeModalCleanup();
                }
              }}>
                <DialogContent
                  overlayClassName="bg-black/20 backdrop-blur-sm"
                  className="sm:max-w-[500px] max-h-[85vh] flex flex-col p-0 rounded-[32px] overflow-hidden bg-white/95 dark:bg-gray-900/95 backdrop-blur-2xl border border-gray-200/40 dark:border-white/20 shadow-xl"
                >
                  <DialogHeader className="border-b border-gray-200/40 dark:border-white/10 px-6 py-4 flex flex-row items-center justify-between text-left shrink-0">
                    <DialogTitle className="text-lg font-semibold text-gray-900 dark:text-gray-50">
                      Attendee Details
                    </DialogTitle>
                  </DialogHeader>
                  <div className="overflow-y-auto px-6 py-6 flex-1 bg-gradient-to-b from-transparent to-black/[0.02] dark:to-white/[0.02] scrollbar-hide">
                    {attendeeModalBody}
                  </div>
                </DialogContent>
              </Dialog>
            );
          }
        })()
      }
      {/* Image Viewer Modal */}
      {
        selectedImage && (
          <ImageViewerModal
            isOpen={!!selectedImage}
            onClose={() => setSelectedImage(null)}
            imageUrl={selectedImage}
            imageAlt="Payment screenshot"
          />
        )
      }

      {/* QR Scanner Modal - Always visible if showQRScanner is true, but paused if result/modal is open */}
      {
        showQRScanner && (
          <EnhancedQRScanner
            onScan={handleQRCodeScan}
            onClose={() => setShowQRScanner(false)}
            eventId={eventData?.id ?? eventId}
            isPaused={!!(showQRScanResult || showAttendeeModal)}
            title={eventData?.title || "Event Check-in"}
            subtitle={eventData?.start_time ? new Date(eventData.start_time).toLocaleString('en-US', {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
              timeZoneName: 'short'
            }) : ""}
            checkedInCount={checkedInGuests.size}
            totalAttendees={attendees.length}
            onViewList={() => {
              setActiveTab('attendees');
              setShowQRScanner(false);
            }}
            lastCheckIn={lastCheckedInAttendee}
            currentDay={selectedCheckInDay}
            isMultiDay={isMultiDay}
          />
        )
      }

      {/* Feedback Form Builder Modal */}
      <FeedbackFormBuilderModal
        eventId={eventData?.id ?? eventId!}
        open={showFeedbackBuilder}
        onClose={() => setShowFeedbackBuilder(false)}
        onSaved={() => {
          setShowFeedbackBuilder(false);
          // Reload the page to refresh feedback data
          window.location.reload();
        }}
      />

      {/* Event Share Modal */}
      {(() => {
        const shareModalBody = (
          <div className="flex flex-col items-center gap-6 py-2">
            {/* QR Section (Minimal & Compact) */}
            <div className="bg-gray-50/50 dark:bg-gray-800/40 p-3 rounded-3xl border border-gray-100 dark:border-white/5 shadow-inner">
              <div id="event-qr-container" className="bg-white p-0.5 rounded-2xl shadow-sm overflow-hidden">
                <QRCodeCanvas
                  id="event-qr-canvas"
                  value={eventData ? getEventShareUrl(eventData) : (eventId ? `${window.location.origin}/event/${eventId}` : "")}
                  size={450} // Use a larger internal size for high-res download
                  style={{ width: 150, height: 150 }} // Display at intended scale
                  level="H"
                  includeMargin={true} // Enable margins so the downloaded file has a white border
                  imageSettings={{
                    src: "/assets/images/branding/transparent.png",
                    x: undefined,
                    y: undefined,
                    height: 100, // Scaled for 450px internal size
                    width: 100,
                    excavate: true,
                  }}
                />
              </div>
            </div>

            <div className="w-full animate-in fade-in slide-in-from-bottom-2 duration-500">
              <Button
                variant="outline"
                size="sm"
                className="w-full rounded-xl h-10 border-blue-100/50 dark:border-blue-900/20 bg-blue-50/30 dark:bg-blue-900/10 hover:bg-blue-600 dark:hover:bg-blue-600 text-blue-600 dark:text-blue-400 hover:text-white dark:hover:text-white font-medium transition-all group"
                onClick={async () => {
                  haptics.tap();
                  const canvas = document.getElementById('event-qr-canvas') as HTMLCanvasElement;
                  if (!canvas) return;

                  try {
                    // Direct canvas blob generation is much more reliable than html2canvas
                    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png', 1.0));
                    if (!blob) throw new Error('Blob creation failed');

                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = `${eventData?.title?.replace(/\s+/g, '_') || 'event'}_qr.png`;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    setTimeout(() => URL.revokeObjectURL(url), 100);
                    sonner.success('QR code ready for download');
                  } catch (err) {
                    sonner.error('Failed to prepare download');
                  }
                }}
              >
                <Download className="w-4 h-4 mr-2" />
                Download QR Code
              </Button>
            </div>

            {/* Link Section */}
            <div className="w-full space-y-2">
              <label className="text-[10px] font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1">Event link</label>
              <div className="flex gap-2">
                <div className="relative flex-1 group">
                  <Input
                    readOnly
                    value={eventData ? getEventShareUrl(eventData) : (eventId ? `${window.location.origin}/event/${eventId}` : "")}
                    className="bg-gray-50/50 dark:bg-gray-800/40 rounded-xl border-gray-100 dark:border-gray-700 font-mono text-[11px] h-10 pr-10 focus-visible:ring-black/5 dark:focus-visible:ring-white/5"
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-300 dark:text-gray-600">
                    <ExternalLink className="w-3.5 h-3.5" />
                  </div>
                </div>
                <Button
                  variant="outline"
                  className="rounded-xl h-10 w-11 flex items-center justify-center border-gray-200 dark:border-white/10 bg-transparent hover:bg-gray-100 dark:hover:bg-white/10 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-all active:scale-95 shrink-0"
                  onClick={async () => { await copyEventLink(); }}
                >
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Social Icons Section */}
            <div className="w-full space-y-3">
              <label className="text-[10px] font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1">Share to apps</label>
              <div className="flex justify-between gap-3">
                {[
                  {
                    name: 'WhatsApp',
                    icon: (props: any) => (
                      <svg viewBox="0 0 16 16" fill="currentColor" {...props}>
                        <path d="M13.601 2.326A7.85 7.85 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.9 7.9 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.9 7.9 0 0 0 13.6 2.326zM7.994 14.521a6.6 6.6 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.56 6.56 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592m3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.015-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.73.73 0 0 0-.529.247c-.182.198-.691.677-.691 1.654s.71 1.916.81 2.049c.098.133 1.394 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232" />
                      </svg>
                    ),
                    color: 'hover:bg-green-50 hover:text-[#25D366] hover:border-green-100 dark:hover:bg-green-900/10 dark:hover:border-green-500/20',
                    href: `https://api.whatsapp.com/send?text=${encodeURIComponent('Check out this event: ' + (eventData ? getEventShareUrl(eventData) : ''))}`
                  },
                  {
                    name: 'X (Twitter)',
                    icon: (props: any) => (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
                        <path d="M4 4l11.733 16h4.267l-11.733-16zM4 20l6.768-6.768m2.464-2.464l6.768-6.768" />
                      </svg>
                    ),
                    color: 'hover:bg-gray-50 hover:text-black dark:hover:text-white hover:border-gray-200 dark:hover:bg-gray-800/10 dark:hover:border-white/20',
                    href: `https://twitter.com/intent/tweet?url=${encodeURIComponent(eventData ? getEventShareUrl(eventData) : '')}&text=${encodeURIComponent('Check out this event!')}`
                  },
                  {
                    name: 'LinkedIn',
                    icon: (props: any) => (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
                        <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2z" />
                        <circle cx="4" cy="4" r="2" />
                      </svg>
                    ),
                    color: 'hover:bg-blue-50 hover:text-[#0077b5] hover:border-blue-100 dark:hover:bg-blue-900/10 dark:hover:border-blue-500/20',
                    href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(eventData ? getEventShareUrl(eventData) : '')}`
                  },
                  {
                    name: 'Facebook',
                    icon: (props: any) => (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
                        <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                      </svg>
                    ),
                    color: 'hover:bg-indigo-50 hover:text-[#1877F2] hover:border-indigo-100 dark:hover:bg-indigo-900/10 dark:hover:border-indigo-500/20',
                    href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(eventData ? getEventShareUrl(eventData) : '')}`
                  },
                  { name: 'Email', icon: (props: any) => <Mail {...props} />, color: 'hover:bg-red-50 hover:text-red-600 hover:border-red-100 dark:hover:bg-red-900/10 dark:hover:border-red-500/20', href: `mailto:?subject=${encodeURIComponent('Event Invitation: ' + (eventData?.title || 'Check this out'))}&body=${encodeURIComponent('Join us at: ' + (eventData ? getEventShareUrl(eventData) : ''))}` }
                ].map((platform) => (
                  <TooltipProvider key={platform.name} delayDuration={300}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <a
                          href={platform.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => haptics.tap()}
                          className={`flex items-center justify-center w-full h-11 rounded-xl border border-gray-100 dark:border-white/5 bg-transparent shadow-sm transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 ${platform.color}`}
                        >
                          <platform.icon className="w-5 h-5" />
                        </a>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="z-[100] text-[10px] px-2 py-0.5 rounded-md bg-white/95 dark:bg-gray-900/95 backdrop-blur-md border border-gray-100 dark:border-white/10 font-medium whitespace-nowrap shadow-xl">
                        {platform.name.toUpperCase()}
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                ))}
              </div>
            </div>
          </div>
        );

        if (isMobile) {
          return (
            <Drawer open={showShareModal} onOpenChange={setShowShareModal}>
              <DrawerContent
                overlayClassName="bg-black/40 backdrop-blur-sm"
                showHandle={false}
                className="px-4 pb-0 rounded-t-[32px] max-h-[90vh] flex flex-col bg-white/95 dark:bg-gray-900/95 backdrop-blur-2xl border-t border-gray-200/40 dark:border-white/20"
              >
                <DrawerHeader className="px-0 pb-3 flex flex-row items-center justify-between border-b border-gray-200/40 dark:border-white/10 text-left">
                  <div className="space-y-0.5">
                    <DrawerTitle className="text-lg font-bold text-gray-900 dark:text-gray-50">
                      Share Event
                    </DrawerTitle>
                    <DrawerDescription className="text-xs text-gray-500 dark:text-gray-400">
                      Invite guests via QR or direct link
                    </DrawerDescription>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setShowShareModal(false)}
                    className="rounded-full h-8 w-8 bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/20 text-gray-500"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </DrawerHeader>
                <div className="overflow-y-auto px-1 pt-6 pb-12 flex-1 scrollbar-hide">
                  {shareModalBody}
                </div>
              </DrawerContent>
            </Drawer>
          );
        } else {
          return (
            <Dialog open={showShareModal} onOpenChange={setShowShareModal}>
              <DialogContent
                overlayClassName="bg-black/40 backdrop-blur-sm"
                className="sm:max-w-md max-h-[85vh] flex flex-col p-0 rounded-[32px] overflow-hidden bg-white/95 dark:bg-gray-900/95 backdrop-blur-2xl border border-gray-200/40 dark:border-white/20 shadow-2xl"
              >
                <DialogHeader className="border-b border-gray-200/40 dark:border-white/10 px-6 py-4 flex flex-row items-center justify-between text-left shrink-0">
                  <div className="space-y-0.5">
                    <DialogTitle className="text-lg font-bold text-gray-900 dark:text-gray-50">
                      Share Event
                    </DialogTitle>
                    <DialogDescription className="text-xs text-gray-500 dark:text-gray-400">
                      Invite guests via QR or direct link
                    </DialogDescription>
                  </div>
                </DialogHeader>
                <div className="overflow-y-auto px-6 py-8 flex-1 bg-gradient-to-b from-transparent to-black/[0.01] dark:to-white/[0.01] scrollbar-hide">
                  {shareModalBody}
                </div>
              </DialogContent>
            </Dialog>
          );
        }
      })()}
      {/* Coupon Conflict Dialog */}
      <AlertDialog open={showCouponConflictDialog} onOpenChange={setShowCouponConflictDialog}>
        <AlertDialogContent className="rounded-2xl max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Coupon Conflict Warning
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-3 pt-2">
              <p>The following active coupons have a discount larger than your new ticket price (₹{parseFloat(ticketPrice) || 0}):</p>
              <div className="bg-amber-50 dark:bg-amber-900/20 p-3 rounded-xl border border-amber-100 dark:border-amber-900/30">
                <p className="font-mono text-sm font-bold text-amber-800 dark:text-amber-300">
                  {conflictingCouponsList.map(c => c.code).join(", ")}
                </p>
              </div>
              <p className="text-sm">These coupons will make registrations <strong>FREE</strong> for those users. Do you want to proceed anyway?</p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel asChild>
              <Button variant="ghost" className="rounded-xl border-none">Cancel & Review</Button>
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                onClick={handleUpdatePaymentConfiguration}
                className="bg-amber-600 hover:bg-amber-700 text-white rounded-xl shadow-sm border-none"
              >
                Proceed anyway
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default EventManage;
