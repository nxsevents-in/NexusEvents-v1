import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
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
} from "@/components/ui/alert-dialog";
import {
  Share2,
  CheckCircle,
  Search,
  Bell,
  User,
  Calendar,
  MapPin,
  Clock,
  ArrowRight,
  ExternalLink,
  Ticket,
  Send,
  Star,
  X,
  Monitor,
  Pause,
  CalendarDays,
  Palette,
  Briefcase,
  GraduationCap,
  Music,
  Baby,
  Utensils,
  Gamepad2,
  Sparkles,
  Users,
  Trophy,
  Cpu,
  Plane,
  ArrowLeft,
  BellOff,
  MessageCircle,
  IndianRupee,
  AlertTriangle,
  XCircle,
  ArrowUp,
  CircleOff
} from "@/lib/icons";
import { User as UserType } from "@supabase/supabase-js";
import { QRCodeSVG } from "qrcode.react";
import { loadEventHosts } from "@/utils/hostManagement";
import { CustomFieldsModal } from "@/components/CustomFieldsModal";
import { notificationManager } from "@/utils/notifications";
import { getEventCustomFields, saveCustomFieldResponses } from "@/utils/customFields";
import * as LucideIcons from "@/lib/icons";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/components/ui/use-toast";
import { useNotificationsContext } from "@/contexts/NotificationsContext";
import EventTicketView from "@/components/EventTicketView";
import { generateTicketId, generateConsistentTicketId, generateQRValue } from '@/utils/ticketUtils';
import { useHaptics } from '@/hooks/useHaptics';
import { NotificationService } from '@/utils/notificationService';
import { ContactModal } from '@/components/ContactModal';
import { ReportEventModal } from '@/components/ReportEventModal';
import FeedbackSubmitModal from '@/components/FeedbackSubmitModal';
import { ReadMore } from '@/components/ReadMore';
import { Skeleton } from "@/components/ui/skeleton";
import { ProfileImage } from "@/components/ProfileImage";
import { EndingMessageDialog } from "@/components/EndingMessageDialog";
import { getStoragePublicUrl } from "@/utils/supabaseUrl";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from "@/components/ui/drawer";
import { LogIn } from "@/lib/icons";
import UPIPaymentModal from '@/components/UPIPaymentModal';
import OfflinePaymentModal from '@/components/OfflinePaymentModal';
import PaymentChoiceModal from '@/components/PaymentChoiceModal';
import PaymentVerificationModal from '@/components/PaymentVerificationModal';
import { isPaymentVerificationRequired, submitPaymentVerification, updateAttendeePaymentScreenshot, getPaymentStatus, getPendingPayments } from '@/utils/upiPayment';
import { cleanupTransaction } from '@/utils/transactionValidation';
import { trackEventShare, trackEventView } from '@/utils/analyticsTracking';
import { getEventBySlugOrId, getEventShareUrl } from '@/utils/eventSlug';
import { sendTicketEmail } from '@/utils/ticketEmail';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { sendMessageToAI, type Message, type EventContext } from "@/utils/aiAssistant";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { TypewriterMarkdown } from "@/components/TypewriterMarkdown";
import EventTimeline from "@/components/EventTimeline";
import WaitlistPanel from "@/components/WaitlistPanel";
import StepRegistration from "@/components/StepRegistration";
import { promoteFromWaitlist } from "@/utils/waitlistRepository";
import { copyToClipboard as copyAction } from '@/utils/clipboard';
import { downloadAppleWalletPass } from '@/utils/appleWallet';

const EventDetails = () => {
  const [user, setUser] = useState<UserType | null>(null);
  const [isRSVPed, setIsRSVPed] = useState(false);
  const [showQRCode, setShowQRCode] = useState(false);
  const [showCalendarDropdown, setShowCalendarDropdown] = useState(false);
  const [eventData, setEventData] = useState<any>(null);
  const [profileData, setProfileData] = useState<any>(null);
  const [hostData, setHostData] = useState<any>(null);
  const [allHosts, setAllHosts] = useState<any[]>([]);
  const [attendees, setAttendees] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [hasCertificate, setHasCertificate] = useState(false);
  const [hasCheckedIn, setHasCheckedIn] = useState(false);
  const [registration, setRegistration] = useState<any>(null);
  const [isEventResourcesLoading, setIsEventResourcesLoading] = useState(false);

  // Scroll to top when component mounts
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Custom fields state
  const [customFields, setCustomFields] = useState<Array<{
    id: string;
    field_title: string;
    field_type: 'text' | 'email' | 'phone' | 'number' | 'textarea' | 'select';
    is_required: boolean;
    field_options?: string[];
    display_order: number;
  }>>([]);
  const [showCustomFieldsModal, setShowCustomFieldsModal] = useState(false);
  const [isLoadingCustomFields, setIsLoadingCustomFields] = useState(false);
  const [customFieldsSubmitted, setCustomFieldsSubmitted] = useState(false);
  const [pendingCustomFieldResponses, setPendingCustomFieldResponses] = useState<Record<string, string> | null>(null);

  // Registration flow: inline progressive disclosure steps
  type RegistrationStep = 'idle' | 'fields' | 'payment-choice' | 'payment-input' | 'verifying' | 'registered' | 'blocked';
  const [registrationStep, setRegistrationStep] = useState<RegistrationStep>('idle');
  const [inlineFieldResponses, setInlineFieldResponses] = useState<Record<string, string>>({});
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'upi' | 'offline'>('upi');

  // FOOLPROOF LAYER 1: useRef for persistence across re-renders
  const customFieldResponsesRef = useRef<Record<string, string> | null>(null);

  // FOOLPROOF LAYER 2: Auto-recover modal if OS killed the page while user was in external payment app
  useEffect(() => {
    if (sessionChecked && eventData?.id && !isRSVPed) {
      const activeFlag = `nx_modal_active_${eventData.id}_${user?.id || 'guest'}`;
      try {
        if (localStorage.getItem(activeFlag) === 'true') {
          // If the modal was active before reload, reopen it
          openPaymentSheet();
        }
      } catch (e) {
        // Ignore localStorage errors
      }
    }
  }, [sessionChecked, eventData?.id, isRSVPed, user?.id]);

  const [showNotificationPrompt, setShowNotificationPrompt] = useState(false);
  const [showTicket, setShowTicket] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showUPIPaymentModal, setShowUPIPaymentModal] = useState(false);
  const [forceCustomFieldsOnly, setForceCustomFieldsOnly] = useState(false);
  const [showOfflinePaymentModal, setShowOfflinePaymentModal] = useState(false);
  const [showPaymentChoiceModal, setShowPaymentChoiceModal] = useState(false);
  const [showPaymentVerificationModal, setShowPaymentVerificationModal] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<string | null>(null);
  const [isPaidEvent, setIsPaidEvent] = useState(false);
  const [pendingPaymentData, setPendingPaymentData] = useState<{
    upiId?: string;
    screenshotUrl?: string;
    aiValidationResult?: any;
    isOffline?: boolean;
  } | null>(null);
  const [pendingPaymentsCount, setPendingPaymentsCount] = useState(0);
  const [showFeedback, setShowFeedback] = useState(false);
  const [hasSubmittedFeedback, setHasSubmittedFeedback] = useState(false);
  const [showEndingMessage, setShowEndingMessage] = useState(false);
  const [endingMessageContext, setEndingMessageContext] = useState<'free' | 'paid' | null>(null);
  const [isAISidebarOpen, setIsAISidebarOpen] = useState(false);
  const [aiMessages, setAiMessages] = useState<Message[]>([]);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiInputValue, setAiInputValue] = useState("");
  const [remainingCredits, setRemainingCredits] = useState<number | null>(null);
  const [nextRefresh, setNextRefresh] = useState<string | null>(null);
  const lastCreditToastLevelRef = useRef<'exhausted' | 'low' | 'warn' | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const nextRefreshLabel = nextRefresh
    ? new Date(nextRefresh).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    : null;
  const [isGeneratingWalletPass, setIsGeneratingWalletPass] = useState(false);
  const navigate = useNavigate();
  const { eventId } = useParams();
  const { toast } = useToast();
  const { addNotification } = useNotificationsContext();
  const AI_STORAGE_KEY = eventData?.id
    ? `ai_chat_${eventData.id}_${user?.id ?? 'guest'}`
    : eventId
      ? `ai_chat_${eventId}_${user?.id ?? 'guest'}`
      : null;
  const formatRefreshLabel = (value?: string | null) => {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const openPaymentSheet = () => {
    setForceCustomFieldsOnly(false);
    setShowUPIPaymentModal(true);
  };

  const openCustomFieldsOnlySheet = () => {
    setForceCustomFieldsOnly(true);
    setShowUPIPaymentModal(true);
  };

  const closePaymentSheet = () => {
    setShowUPIPaymentModal(false);
    setForceCustomFieldsOnly(false);
  };

  const resolvedPaymentMethod = (() => {
    const raw = (eventData?.payment_method as any) || 'upi';
    const hasUpiId = Boolean(eventData?.upi_id && eventData.upi_id.trim());
    if (raw === 'both' && !hasUpiId) return 'offline';
    return raw;
  })();

  useEffect(() => {
    if (!AI_STORAGE_KEY) return;
    try {
      let stored = localStorage.getItem(AI_STORAGE_KEY);

      // Migration logic: If UUID-based key is empty, check slug-based key
      if (!stored && eventData?.id && eventId && eventId !== eventData.id) {
        const SLUG_STORAGE_KEY = `ai_chat_${eventId}_${user?.id ?? 'guest'}`;
        const slugStored = localStorage.getItem(SLUG_STORAGE_KEY);
        if (slugStored) {
          stored = slugStored;
          // Migrate to the stable UUID-based key
          localStorage.setItem(AI_STORAGE_KEY, slugStored);
          localStorage.removeItem(SLUG_STORAGE_KEY);
        }
      }

      if (!stored) return;
      const parsed = JSON.parse(stored) as { messages?: Message[] };
      if (parsed?.messages && Array.isArray(parsed.messages)) {
        const sanitizedMessages = parsed.messages.map(m => ({ ...m, isStreaming: false }));
        setAiMessages(sanitizedMessages);
      }
    } catch (error) {
      console.warn('Failed to load AI chat history from local storage:', error);
    }
  }, [AI_STORAGE_KEY, eventData?.id, eventId, user?.id]);

  // Persistent storage: Sync with Supabase for logged-in users
  useEffect(() => {
    if (!user?.id || !eventData?.id) return;

    const loadChatHistoryFromSupabase = async () => {
      try {
        const { data, error } = await supabase
          .from('ai_chat_history')
          .select('messages')
          .eq('user_id', user.id)
          .eq('event_id', eventData.id)
          .maybeSingle();

        if (error) {
          console.error('Error loading chat history from Supabase:', error);
          return;
        }

        if (data?.messages && Array.isArray(data.messages)) {
          // If Supabase has data, it becomes the source of truth
          // Ensure no message is marked as streaming when loading history
          const sanitizedMessages = (data.messages as Message[]).map(m => ({ ...m, isStreaming: false }));
          setAiMessages(sanitizedMessages);
        }
      } catch (error) {
        console.error('Failed to load AI chat history from Supabase:', error);
      }
    };

    loadChatHistoryFromSupabase();
  }, [user?.id, eventData?.id]);

  useEffect(() => {
    if (!AI_STORAGE_KEY) return;
    try {
      if (aiMessages.length === 0) {
        localStorage.removeItem(AI_STORAGE_KEY);
        return;
      }

      // Save to local storage for immediate access and guest users
      localStorage.setItem(AI_STORAGE_KEY, JSON.stringify({ messages: aiMessages }));

      // Save to Supabase for persistence across devices
      if (user?.id && eventData?.id) {
        supabase
          .from('ai_chat_history')
          .upsert({
            user_id: user.id,
            event_id: eventData.id,
            messages: aiMessages,
            updated_at: new Date().toISOString(),
          }, {
            onConflict: 'user_id,event_id'
          })
          .then(({ error }) => {
            if (error) console.error('Error persisting AI chat to Supabase:', error);
          });
      }
    } catch (error) {
      console.warn('Failed to persist AI chat history:', error);
    }
  }, [AI_STORAGE_KEY, aiMessages, user?.id, eventData?.id]);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [aiMessages, isAiLoading]);

  // Lock body scroll when AI sidebar is open
  useEffect(() => {
    if (isAISidebarOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isAISidebarOpen]);

  useEffect(() => {
    if (!isAISidebarOpen || !user?.id) return;

    const loadCredits = async () => {
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('ai_credits, last_credit_refresh')
        .eq('user_id', user.id)
        .single();

      if (error || !profile) return;

      const credits = profile.ai_credits ?? 100;
      const lastRefresh = profile.last_credit_refresh ? new Date(profile.last_credit_refresh) : new Date();
      const nextRefreshDate = new Date(lastRefresh.getTime() + 7 * 24 * 60 * 60 * 1000);
      const refreshLabel = formatRefreshLabel(nextRefreshDate.toISOString());

      setRemainingCredits(credits);
      setNextRefresh(nextRefreshDate.toISOString());

      // Update tracker for actual credit status changes without showing redundant notifications
      if (credits < 5) {
        lastCreditToastLevelRef.current = 'exhausted';
      } else if (credits <= 30) {
        lastCreditToastLevelRef.current = 'warn';
      } else {
        lastCreditToastLevelRef.current = null;
      }
    };

    loadCredits();
  }, [isAISidebarOpen, user?.id]);

  const handleSendMessage = async (text?: string) => {
    const messageToSend = text || aiInputValue;
    if (!messageToSend.trim() || isAiLoading) return;

    triggerHapticFeedback();

    const newUserMessage: Message = { role: 'user', content: messageToSend.trim() };
    setAiMessages(prev => [...prev, newUserMessage]);
    setAiInputValue("");
    setIsAiLoading(true);

    try {
      const eventDateTime = formatDate(eventData.start_date);
      const hostName = hostData?.full_name || 'Host';

      const context: EventContext = {
        title: eventData.title,
        description: eventData.description || "No description provided.",
        date: eventDateTime.fullDate,
        time: `${eventDateTime.time} to ${formatEndDate(eventData.end_date)}`,
        venue: eventData.location || "Online",
        hostName,
        isRSVPed,
        userName: profileData?.full_name || user?.email,
        userInterests: (await supabase.from('user_interests').select('interest').eq('user_id', user?.id)).data?.map(i => i.interest),
        customFields: customFields.map(f => ({ field_name: f.field_title, field_value: (eventData as any)[f.field_title] })),
        ticketPrice: eventData.ticket_price ? `₹${eventData.ticket_price}` : undefined,
        isFree: eventData.is_free,
        contactDetails: eventData.contact_details
      };

      const result = await sendMessageToAI(messageToSend, aiMessages, context);

      const newAssistantMessage: Message = { role: 'assistant', content: result.text, isStreaming: true };
      setAiMessages(prev => [...prev, newAssistantMessage]);

      if (result.remainingCredits !== undefined) {
        setRemainingCredits(result.remainingCredits);
        setNextRefresh(result.nextRefresh || null);

        // Show toast notifications for low credits
        const refreshLabel = formatRefreshLabel(result.nextRefresh || null);
        if (result.remainingCredits < 5 && lastCreditToastLevelRef.current !== 'exhausted') {
          await addNotification({
            title: "Credits Exhausted",
            message: `You've used all your AI credits for this week.${refreshLabel ? ` Refreshes ${refreshLabel}.` : ''}`,
            type: "error",
            link: "",
            metadata: { category: 'credit', level: 'exhausted', remainingCredits: result.remainingCredits, nextRefresh: result.nextRefresh || null }
          });
          lastCreditToastLevelRef.current = 'exhausted';
        } else if (result.remainingCredits <= 30 && lastCreditToastLevelRef.current !== 'warn') {
          await addNotification({
            title: "Low Credits",
            message: `You have ${result.remainingCredits}% credits remaining.${refreshLabel ? ` Refreshes ${refreshLabel}.` : ''}`,
            type: "warning",
            link: "",
            metadata: { category: 'credit', level: 'warn', remainingCredits: result.remainingCredits, nextRefresh: result.nextRefresh || null }
          });
          lastCreditToastLevelRef.current = 'warn';
        } else if (result.remainingCredits > 30) {
          lastCreditToastLevelRef.current = null;
        }
      }
    } catch (error: any) {
      console.error('AI Error:', error);

      if (error.status === 403) {
        if (error.data?.remainingCredits !== undefined) {
          setRemainingCredits(error.data.remainingCredits);
          setNextRefresh(error.data.nextRefresh);
          const refreshLabel = formatRefreshLabel(error.data.nextRefresh || null);
          await addNotification({
            title: "Credits Exhausted",
            message: `You've used all your AI credits for this week.${refreshLabel ? ` Refreshes ${refreshLabel}.` : ''}`,
            type: "error",
            link: "",
            metadata: { category: 'credit', level: 'exhausted', remainingCredits: error.data.remainingCredits, nextRefresh: error.data.nextRefresh || null }
          });
          lastCreditToastLevelRef.current = 'exhausted';
        }
      } else {
        toast({
          title: "AI Response Failed",
          description: error.message || "Sorry, I couldn't process your request right now.",
          variant: "destructive"
        });
      }
      triggerHapticError();
    } finally {
      setIsAiLoading(false);
    }
  };
  type ResourceVisibility = 'logged_in' | 'registered';
  type ResourceFile = {
    name: string;
    url: string;
    key: string;
    size: number;
    lastModified: string | null;
    displayName?: string | null;
    visibility?: ResourceVisibility;
  };

  const [showAttendeesDrawer, setShowAttendeesDrawer] = useState(false);
  const [resourceFiles, setResourceFiles] = useState<ResourceFile[]>([]);
  const [isLoadingResources, setIsLoadingResources] = useState(false);
  const [resourcesError, setResourcesError] = useState<string | null>(null);
  const [showResourcesModal, setShowResourcesModal] = useState(false);

  const isWhatsAppGroupLink = (url?: string | null) =>
    !!url &&
    (url.startsWith('https://chat.whatsapp.com') ||
      url.startsWith('https://wa.me'));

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

  const getEffectiveResourceVisibility = (file: ResourceFile): ResourceVisibility => {
    if (file.visibility === 'logged_in' || file.visibility === 'registered') {
      return file.visibility;
    }
    return (eventData as any)?.resources_registered_only ? 'registered' : 'logged_in';
  };


  // FOOLPROOF LAYER 2: localStorage key for crash recovery
  const STORAGE_KEY = `custom_fields_${eventId}_${user?.id}`;

  const haptics = useHaptics();
  const triggerHapticFeedback = haptics.tap;
  const triggerHapticConfirm = haptics.success;
  const triggerHapticError = haptics.error;
  const triggerHapticToggle = haptics.toggle;
  const triggerHapticMedium = haptics.medium;
  const triggerHapticWarning = haptics.warning;
  const triggerHapticMagic = haptics.magic;

  // Function to load custom fields
  const loadCustomFields = async (eventId: string) => {
    setIsLoadingCustomFields(true);
    try {
      // Load custom fields from database
      const { data: fields, error } = await (supabase as any)
        .from('event_custom_fields')
        .select('*')
        .eq('event_id', eventId)
        .order('display_order');

      if (error) {
        setCustomFields([]);
      } else {
        setCustomFields(fields || []);
      }
    } catch (error) {
      setCustomFields([]);
    } finally {
      setIsLoadingCustomFields(false);
    }
  };

  // Calculate capacity-related values
  const getCapacityInfo = () => {
    if (!eventData || !eventData.capacity || eventData.capacity <= 0) {
      return {
        hasCapacity: false,
        remainingSeats: 0,
        totalCapacity: 0,
        percentageFilled: 0,
        isHurryUp: false,
        isFull: false
      };
    }

    const totalCapacity = eventData.capacity;
    const remainingSeats = Math.max(0, totalCapacity - attendees.length);
    const percentageFilled = (attendees.length / totalCapacity) * 100;
    const isHurryUp = remainingSeats <= Math.ceil(totalCapacity * 0.2); // 20% or fewer seats left
    const isFull = remainingSeats === 0;

    return {
      hasCapacity: true,
      remainingSeats,
      totalCapacity,
      percentageFilled,
      isHurryUp,
      isFull
    };
  };

  // Function to check if event is currently live
  const isEventLive = () => {
    if (!eventData?.start_date || !eventData?.end_date) return false;

    const now = new Date();
    const startDate = new Date(eventData.start_date);
    const endDate = new Date(eventData.end_date);

    return now >= startDate && now <= endDate;
  };

  // Function to get time until event starts
  const getTimeUntilEvent = () => {
    if (!eventData?.start_date) return null;

    const now = new Date();
    const startDate = new Date(eventData.start_date);
    const diffInMs = startDate.getTime() - now.getTime();

    if (diffInMs <= 0) return null; // Event has already started

    const days = Math.floor(diffInMs / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diffInMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diffInMs % (1000 * 60 * 60)) / (1000 * 60));

    if (days > 0) {
      return `${days}d ${hours}h`;
    } else if (hours > 0) {
      return `${hours}h ${minutes}m`;
    } else {
      return `${minutes}m`;
    }
  };

  // Helper to check if event is over
  const isEventOver = () => {
    if (!eventData?.end_date) return false;
    return new Date() > new Date(eventData.end_date);
  };

  // Calendar integration functions
  const formatGoogleDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  };

  const generateICalData = () => {
    if (!eventData?.start_date || !eventData?.end_date) return '';

    const startDate = new Date(eventData.start_date);
    const endDate = new Date(eventData.end_date);

    const formatICalDate = (date: Date) => {
      return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    };

    const icalData = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Event Platform//Calendar Event//EN',
      'BEGIN:VEVENT',
      `UID:${eventData.id}@eventplatform.com`,
      `DTSTART:${formatICalDate(startDate)}`,
      `DTEND:${formatICalDate(endDate)}`,
      `SUMMARY:${eventData.title}`,
      `DESCRIPTION:${eventData.description || 'No description available'}`,
      `LOCATION:${eventData.location || 'Location TBD'}`,
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    return icalData;
  };

  const generateCalendarLinks = () => {
    if (!eventData?.start_date || !eventData?.end_date) return null;

    const event = {
      title: eventData.title,
      start: eventData.start_date,
      end: eventData.end_date,
      location: eventData.location || 'Location TBD',
      description: eventData.description || 'No description available'
    };

    return {
      google: `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(event.title)}&dates=${formatGoogleDate(event.start)}/${formatGoogleDate(event.end)}&details=${encodeURIComponent(event.description)}&location=${encodeURIComponent(event.location)}`,
      apple: generateICalData(),
      outlook: `https://outlook.live.com/calendar/0/deeplink/compose?subject=${encodeURIComponent(event.title)}&startdt=${event.start}&enddt=${event.end}&location=${encodeURIComponent(event.location)}&body=${encodeURIComponent(event.description)}`
    };
  };

  const handleAddToCalendar = (calendarType: 'google' | 'apple' | 'outlook') => {
    const links = generateCalendarLinks();
    if (!links) {
      triggerHapticError();
      toast({
        title: "Error",
        description: "Unable to generate calendar link. Please try again.",
        variant: "destructive",
      });
      return;
    }

    if (calendarType === 'apple') {
      const blob = new Blob([links.apple], { type: 'text/calendar' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${eventData.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.ics`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      triggerHapticConfirm();
      toast({
        title: "Calendar File Downloaded",
        description: "The .ics file has been downloaded. Open it to add to your calendar.",
      });
    } else {
      const url = calendarType === 'google' ? links.google : links.outlook;
      window.open(url, '_blank');

      triggerHapticConfirm();
      toast({
        title: "Calendar Opened",
        description: `Opening ${calendarType === 'google' ? 'Google' : 'Outlook'} Calendar...`,
      });
    }
  };

  const handleAddToAppleWallet = async () => {
    if (!eventData || !user) return;

    try {
      setIsGeneratingWalletPass(true);
      triggerHapticFeedback();

      // Get or generate ticket ID
      const ticketId = registration?.ticket_id ||
        generateConsistentTicketId(eventData.title, eventData.start_date, user.id);

      const qrValue = generateQRValue(user.email || '', ticketId);

      await downloadAppleWalletPass({
        barcodeValue: qrValue,
        barcodeFormat: "QR",
        title: eventData.title,
        label: "Attendee",
        value: profileData?.full_name || user.email || "Guest",
        cardLabel: eventData.is_free ? "FREE PASS" : "EVENT TICKET",
        colorPreset: "dark", // Using standard colors as per Free plan restriction
        expirationDays: 30
      });

      triggerHapticConfirm();
      toast({
        title: "Apple Wallet Pass Created",
        description: "Your ticket has been generated and is ready to be added to Apple Wallet.",
      });
    } catch (error: any) {
      console.error("Wallet Error:", error);
      triggerHapticError();
      toast({
        title: "Wallet Generation Failed",
        description: error.message || "Something went wrong while generating your pass.",
        variant: "destructive"
      });
    } finally {
      setIsGeneratingWalletPass(false);
    }
  };

  const capacityInfo = getCapacityInfo();

  // Function to check payment status
  const checkPaymentStatus = async () => {
    if (!user || !eventData) return;

    try {
      const status = await getPaymentStatus(eventData.id, user.id);
      setPaymentStatus(status);
    } catch (error) {
    }
  };

  // Function to load pending payments count
  const loadPendingPaymentsCount = async () => {
    if (!eventData) return;

    try {
      const pendingPayments = await getPendingPayments(eventData.id);
      setPendingPaymentsCount(pendingPayments.length);
    } catch (error) {
      setPendingPaymentsCount(0);
    }
  };

  // Function to reload attendees
  const reloadAttendees = async (eventId: string) => {
    try {

      const { data: attendeesData, error: attendeesError } = await supabase
        .from('event_attendees')
        .select('user_id')
        .eq('event_id', eventId);

      if (!attendeesError && attendeesData) {
        const userIds = attendeesData.map(a => a.user_id);

        // Single query for all profiles is much faster than individual calls
        const { data: profiles, error: profileError } = await supabase
          .from('profiles')
          .select('full_name, avatar_url')
          .in('user_id', userIds);

        if (!profileError && profiles) {
          setAttendees(profiles);
        } else {
          setAttendees([]);
        }
      } else {
        setAttendees([]);
      }

    } catch (attendeesError) {
      setAttendees([]);
    }
  };

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        const newUser = session?.user ?? null;
        setUser(prev => (prev?.id === newUser?.id ? prev : newUser));
        setSessionChecked(true);
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      const newUser = session?.user ?? null;
      setUser(prev => (prev?.id === newUser?.id ? prev : newUser));
      setSessionChecked(true);
    });

    // Clean up subscription when component unmounts
    return () => subscription.unsubscribe();
  }, [navigate]);

  // Real-time subscription for payment status changes
  useEffect(() => {
    if (!user || !eventData) return;

    const subscription = supabase
      .channel('payment-status-changes')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'event_attendees',
          filter: `event_id=eq.${eventData.id} AND user_id=eq.${user.id}`,
        },
        (payload) => {
          const newStatus = payload.new.payment_status;
          if (newStatus) {
            setPaymentStatus(newStatus);

            // If payment was rejected, close ticket modal immediately
            if (newStatus === 'rejected') {
              setShowTicket(false);
            }
          }
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [user, eventData]);

  // Mobile detection
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);

    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Close calendar dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element;
      if (!target.closest('.calendar-dropdown')) {
        setShowCalendarDropdown(false);
      }
    };

    if (showCalendarDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showCalendarDropdown]);

  useEffect(() => {
    const loadProfileData = async () => {
      if (user) {
        try {
          const { data: profile, error } = await supabase
            .from('profiles')
            .select('full_name, avatar_url')
            .eq('user_id', user.id)
            .maybeSingle();

          if (!error && profile) {
            setProfileData(profile);
          } else {
          }
        } catch (error) {
        }
      }
    };

    const loadEventData = async () => {
      if (eventId) {
        // Only show skeleton if we don't have data for this event yet
        if (!eventData || (eventData.id !== eventId && (eventData.slug !== eventId))) {
          setIsLoading(true);
        }
        try {
          // First, let's check if the event_attendees table exists
          const { data: tableCheck, error: tableError } = await supabase
            .from('event_attendees')
            .select('*')
            .limit(1);

          if (tableError) {
            // If table doesn't exist, we'll handle it gracefully
          }

          const { data: rawEvent, error } = await getEventBySlugOrId(eventId);
          const event = rawEvent as { id: string;[key: string]: unknown } | null;

          if (error || !event) {
            toast({
              title: "Event Not Found",
              description: "This event could not be found or may have been removed.",
              variant: "destructive",
            });
            return;
          }

          if (event) {
            setEventData(event);

            // Load custom fields for this event
            await loadCustomFields(event.id);

            let isCertFeatureActive = false;
            let certRestrictionEnabled = false;
            try {
              const { data: certData } = await supabase
                .from('event_certificates')
                .select('id, is_active, only_checked_in')
                .eq('event_id', event.id)
                .maybeSingle();
              isCertFeatureActive = !!certData && !!(certData as any).is_active;
              certRestrictionEnabled = !!certData && !!(certData as any).only_checked_in;

              setHasCertificate(isCertFeatureActive);
            } catch (certError) {
              console.error('Error checking for certificates:', certError);
              setHasCertificate(false);
            }

            // Load pending payments count for paid events
            if (event.ticket_price && Number(event.ticket_price) > 0) {
              await loadPendingPaymentsCount();
            }

            // Check access for private events
            if (!event.is_public) {

              // For private events, allow access if:
              // 1. User is the creator (using either creator_id or user_id)
              // 2. User is an attendee
              // 3. User has been invited (we'll implement this later)
              const isCreator = event.creator_id === user?.id || (event as any).user_id === user?.id;

              let isAttendee = false;

              if (user && !isCreator) {
                // Check if user is an attendee
                const { data: attendeeCheck } = await supabase
                  .from('event_attendees')
                  .select('user_id')
                  .eq('event_id', event.id)
                  .eq('user_id', user.id)
                  .maybeSingle();

                isAttendee = !!attendeeCheck;
              }

              // For now, allow access to private events via direct link
              // In the future, we can add invite-based access control
              if (!isCreator && !isAttendee) {
                // Instead of blocking access, show a message that this is a private event
                // but allow them to view it (they can RSVP if they want)
                // We'll keep the event visible but show appropriate messaging
              } else {
              }
            }

            // Load host data
            if (event.creator_id || (event as any).user_id) {
              const hostUserId = event.creator_id || (event as any).user_id;

              // First try to get from profiles table
              const { data: host, error: hostError } = await supabase
                .from('profiles')
                .select('full_name, avatar_url')
                .eq('user_id', hostUserId)
                .maybeSingle();

              if (!hostError && host) {
                // Check if the host profile has a valid name (avatar can be null)
                if (host.full_name) {
                  // Add email if current user is the host
                  const hostWithEmail = {
                    ...host,
                    email: event.creator_id === user?.id ? user.email : null
                  };
                  setHostData(hostWithEmail);
                } else {
                  // Use fallback logic since profile exists but has no name
                  if (user && hostUserId === user.id) {
                    // Current user is the host - use their profile data
                    setHostData({
                      full_name: profileData?.full_name || user.email?.split('@')[0] || 'Event Host',
                      avatar_url: profileData?.avatar_url || null,
                      email: user.email
                    });
                  } else {
                    // Someone else is the host but their profile has no data
                    // Try to get their email from auth if possible
                    setHostData({
                      full_name: `Host (${hostUserId.slice(0, 8)}...)`,
                      avatar_url: null,
                      email: null
                    });
                  }
                }
              } else {

                // If profile not found, try to get basic user info
                // For now, let's use the current user's data as a fallback
                if (user && hostUserId === user.id) {
                  setHostData({
                    full_name: profileData?.full_name || user.email?.split('@')[0] || 'Event Host',
                    avatar_url: profileData?.avatar_url || null,
                    email: user.email
                  });
                } else {
                  // Set a more descriptive fallback
                  setHostData({
                    full_name: `Host (${hostUserId.slice(0, 8)}...)`,
                    avatar_url: null,
                    email: null
                  });
                }
              }
            } else {
              setHostData({
                full_name: 'Event Host',
                avatar_url: null,
                email: null
              });
            }

            // Load attendees - fixed foreign key relationship
            await reloadAttendees(event.id);

            // Check if current user is RSVPed
            if (user) {
              try {
                const { data: userRSVP, error: rsvpError } = await supabase
                  .from('event_attendees')
                  .select('*')
                  .eq('event_id', event.id)
                  .eq('user_id', user.id)
                  .maybeSingle();

                if (!rsvpError && userRSVP) {
                  setIsRSVPed(true);
                  setRegistration(userRSVP);
                  // Check payment status for paid events
                  if (event.ticket_price && Number(event.ticket_price) > 0) {
                    setIsPaidEvent(true);
                    await checkPaymentStatus();
                  }

                  // Check check-in status
                  const { data: checkInData } = await supabase
                    .from('event_check_ins')
                    .select('id')
                    .eq('event_id', event.id)
                    .eq('attendee_id', userRSVP.id)
                    .maybeSingle();

                  const checkedIn = !!checkInData;
                  setHasCheckedIn(checkedIn);

                  // Update certificate visibility based on restriction
                  if (isCertFeatureActive) {
                    if (certRestrictionEnabled && !checkedIn) {
                      setHasCertificate(false);
                    } else {
                      setHasCertificate(true);
                    }
                  }

                  // Check if this specific attendee has additional certificates
                  const { data: addCerts } = await supabase
                    .from('event_additional_certificates')
                    .select('id')
                    .eq('attendee_id', userRSVP.id);

                  // Only show certificate button if the feature is globally active
                  if (addCerts && addCerts.length > 0 && isCertFeatureActive) {
                    // Additional certs follow the same restriction rule? 
                    // Usually yes, but they are manual so maybe not. 
                    // Let's assume they also follow the rule for consistency.
                    if (!certRestrictionEnabled || checkedIn) {
                      setHasCertificate(true);
                    }
                  }
                } else {
                  setIsRSVPed(false);
                  setRegistration(null);
                }
              } catch (rsvpError) {
                setIsRSVPed(false);
              }
            }

            // Load all hosts for the event
            try {
              const hostsData = await loadEventHosts(event.id);

              // Add the event creator to the hosts list if they're not already there
              const creatorHost = hostsData.find(h => h.user_id === event.creator_id || h.user_id === (event as any).user_id);
              if (!creatorHost) {
                // Get creator's profile data
                const creatorUserId = event.creator_id || (event as any).user_id;
                const { data: creatorProfile } = await supabase
                  .from('profiles')
                  .select('full_name, avatar_url, email')
                  .eq('user_id', creatorUserId)
                  .maybeSingle();

                const creatorHostData = {
                  id: 'creator-host',
                  event_id: event.id,
                  user_id: creatorUserId,
                  role: 'host' as const,
                  permissions: {
                    can_edit: true,
                    can_manage_guests: true,
                    can_manage_hosts: true
                  },
                  added_by: creatorUserId,
                  added_at: new Date().toISOString(),
                  profile: creatorProfile ? (creatorProfile as any) : null
                };


                hostsData.unshift(creatorHostData); // Add creator at the beginning
              }

              setAllHosts(hostsData);
            } catch (hostsError) {
              console.error('❌ EventDetails - Error loading hosts:', hostsError);
              setAllHosts([]);
            }

            // Track this as a legitimate event view - only when we've successfully loaded the event
            // This ensures we only count actual event detail page views
            trackEventView(event.id);
          }
        } catch (error) {
          toast({
            title: "Error",
            description: "Failed to load event details. Please try again.",
            variant: "destructive",
          });
        } finally {
          setIsLoading(false);
        }
      }
    };

    loadProfileData();
    loadEventData();
  }, [eventId, user]);

  useEffect(() => {
  }, [profileData]);

  useEffect(() => {
  }, [hostData]);

  // Load payment status when component mounts for paid events
  useEffect(() => {
    if (user && eventData && isPaidEvent && !paymentStatus) {
      checkPaymentStatus();
    }
  }, [user, eventData, isPaidEvent, paymentStatus]);


  // Check if current user has already submitted feedback
  useEffect(() => {
    const run = async () => {
      try {
        if (!user || !eventData?.id) return;
        const { data: form } = await (supabase as any)
          .from('feedback_forms')
          .select('id')
          .eq('event_id', eventData.id)
          .maybeSingle();
        if (!form?.id) { setHasSubmittedFeedback(false); return; }
        const { data: resp } = await (supabase as any)
          .from('feedback_responses')
          .select('id')
          .eq('form_id', form.id)
          .eq('user_id', user.id)
          .maybeSingle();
        setHasSubmittedFeedback(!!resp?.id);
      } catch {
        setHasSubmittedFeedback(false);
      }
    };
    run();
  }, [user?.id, eventData?.id]);

  // Reload host data when profileData becomes available
  useEffect(() => {
    if (profileData && eventData && user && (eventData.creator_id === user.id || (eventData as any).user_id === user.id)) {
      setHostData({
        full_name: profileData.full_name || user.email?.split('@')[0] || 'Event Host',
        avatar_url: profileData.avatar_url || null,
        email: user.email
      });
    }
  }, [profileData, eventData, user]);

  // Refresh attendees when user changes to ensure consistency
  useEffect(() => {
    if (eventData && user) {
      reloadAttendees(eventData.id);
    }
  }, [user?.id]); // Only trigger when user ID changes

  // FOOLPROOF LAYER 2: Auto-restore custom fields from localStorage on mount
  useEffect(() => {
    if (eventId && user?.id) {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          customFieldResponsesRef.current = parsed;
          setPendingCustomFieldResponses(parsed);
          // Restored from localStorage
        } catch (e) {
          console.error('Failed to restore custom fields from localStorage:', e);
          localStorage.removeItem(STORAGE_KEY);
        }
      }
    }
  }, [eventId, user?.id, STORAGE_KEY]);

  const handleRSVP = async () => {
    triggerHapticFeedback();

    if (!eventData) {
      toast({
        title: "Error",
        description: "Event data not available.",
        variant: "destructive",
      });
      return;
    }

    // Proactive check: re-fetch latest event data to ensure we have the most up-to-date capacity/status
    // before opening modals. (Additional final check is performed in processRSVP).
    let currentCapacity = eventData.capacity;
    let isPaused = eventData.registration_paused;

    try {
      const { data: latest, error: fetchError } = await (supabase as any)
        .from('events')
        .select('capacity, registration_paused')
        .eq('id', eventData.id)
        .maybeSingle();

      if (!fetchError && latest) {
        currentCapacity = latest.capacity;
        isPaused = latest.registration_paused;
      }
    } catch (e) {
      console.warn("Failed to pre-fetch event status:", e);
    }

    // Check if registration is paused
    if (isPaused) {
      toast({
        title: "Registration Paused",
        description: "Registration for this event has been temporarily paused by the host. Please check back later.",
        variant: "warning",
      });
      return;
    }

    // Re-check capacity limits with the freshest data
    if (currentCapacity && currentCapacity > 0) {
      const { count, error: countError } = await supabase
        .from('event_attendees')
        .select('*', { count: 'exact', head: true })
        .eq('event_id', eventData.id);

      if (!countError && count !== null && count >= currentCapacity) {
        triggerHapticError();
        toast({
          title: "Event Full",
          description: "Sorry, this event just reached its maximum capacity. No more registrations are being accepted.",
          variant: "destructive",
        });

        // Refresh attendees list and local state
        await reloadAttendees(eventData.id);
        return;
      }
    }


    if (!user) {
      toast({
        title: "Sign In Required",
        description: "Please sign in to register for this event.",
        variant: "destructive",
      });
      navigate(`/auth?redirectTo=${encodeURIComponent(window.location.pathname)}`);
      return;
    }

    // Enforce email suffix restriction for private events (optional setting)
    try {
      const userEmail = user?.email || '';
      let allowedSuffix = (eventData as any)?.restricted_email_suffix as string | undefined;
      const isPrivate = (eventData as any)?.is_public === false;
      if (isPrivate && allowedSuffix && allowedSuffix.trim().length > 0) {
        const suffix = allowedSuffix.trim().toLowerCase().startsWith('@')
          ? allowedSuffix.trim().toLowerCase()
          : `@${allowedSuffix.trim().toLowerCase()}`;
        if (!userEmail.toLowerCase().endsWith(suffix)) {
          toast({
            title: "Registration Restricted",
            description: `Registration is only available for ${suffix} emails.`,
            variant: "destructive",
          });
          return;
        }
      }
    } catch (_) { }

    const isPaidEventNow = Boolean(eventData.ticket_price && Number(eventData.ticket_price) > 0);
    const paymentMethod = (eventData.payment_method as any) || 'upi';
    const hasUpiId = Boolean(eventData.upi_id && eventData.upi_id.trim());

    if (isPaidEventNow) setIsPaidEvent(true);

    if (isPaidEventNow && paymentMethod === 'upi' && !hasUpiId) {
      toast({
        title: "Payment Not Configured",
        description: "This event requires payment but the host hasn't configured payment settings yet. Please contact the host.",
        variant: "destructive",
      });
      return;
    }

    // Progressive disclosure: show custom fields step first (inline)
    if (customFields.length > 0) {
      setInlineFieldResponses({});
      setRegistrationStep('fields');
      return;
    }

    // Show payment choice inline (not a separate modal chain)
    if (isPaidEventNow) {
      setSelectedPaymentMethod(paymentMethod === 'both' ? 'upi' : paymentMethod);
      setRegistrationStep('payment-choice');
      return;
    }

    // Free event with no custom fields: register directly
    await processRSVP();
    setRegistrationStep('registered');
  };

  const handleInlineFieldsSubmit = async () => {
    const allFilled = customFields.every(f => !f.is_required || inlineFieldResponses[f.id]);
    if (!allFilled) {
      toast({ title: "Required Fields", description: "Please fill in all required fields.", variant: "destructive" });
      return;
    }
    customFieldResponsesRef.current = inlineFieldResponses;
    setPendingCustomFieldResponses(inlineFieldResponses);
    setCustomFieldsSubmitted(true);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(inlineFieldResponses));

    const isPaid = Boolean(eventData?.ticket_price && Number(eventData.ticket_price) > 0);
    if (isPaid) {
      setRegistrationStep('payment-choice');
    } else {
      await processRSVP(inlineFieldResponses);
      setRegistrationStep('registered');
    }
  };

  const handlePaymentMethodSelect = (method: 'upi' | 'offline') => {
    setSelectedPaymentMethod(method);
    if (method === 'upi') {
      setShowUPIPaymentModal(true);
    } else {
      setShowOfflinePaymentModal(true);
    }
  };

  const handlePaymentModalClose = () => {
    setShowUPIPaymentModal(false);
    setShowOfflinePaymentModal(false);
    setShowPaymentChoiceModal(false);
    if (isRSVPed) {
      setRegistrationStep('registered');
    } else if (paymentStatus === 'pending') {
      setRegistrationStep('verifying');
    } else {
      setRegistrationStep('idle');
    }
  };

  const handleCancelRegistration = () => {
    setRegistrationStep('idle');
    setInlineFieldResponses({});
    setCustomFieldsSubmitted(false);
    setPendingCustomFieldResponses(null);
    customFieldResponsesRef.current = null;
  };

  const handleCustomFieldsSubmit = async (customFieldResponses: Record<string, string>) => {
    try {
      // Close custom fields modal
      setShowCustomFieldsModal(false);
      setCustomFieldsSubmitted(true);

      // FOOLPROOF: Save to ALL THREE LAYERS immediately
      // Layer 1: useRef (survives re-renders)
      customFieldResponsesRef.current = customFieldResponses;
      // Layer 2: React state (for UI updates)
      setPendingCustomFieldResponses(customFieldResponses);
      // Layer 3: localStorage (survives crashes/refreshes)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(customFieldResponses));
      // Custom fields saved to all 3 layers

      // If payment data is pending (user already completed payment), proceed with registration
      if (pendingPaymentData) {
        const rsvpResult = await processRSVP(customFieldResponses);

        // CRITICAL: Save payment screenshot to DB - use attendee id from insert when available
        // (avoids lookup race); fallback to submitPaymentVerification
        if (!pendingPaymentData.isOffline && pendingPaymentData.screenshotUrl && user && eventData) {
          const attendeeId = rsvpResult && typeof rsvpResult === 'object' ? rsvpResult.attendeeId : undefined;
          const saved = attendeeId
            ? await updateAttendeePaymentScreenshot(
              attendeeId,
              pendingPaymentData.screenshotUrl,
              pendingPaymentData.aiValidationResult
            )
            : await submitPaymentVerification(
              eventData.id,
              user.id,
              pendingPaymentData.screenshotUrl,
              pendingPaymentData.aiValidationResult
            );
          if (!saved) {
            console.error('Failed to link payment screenshot after registration');
            throw new Error('Screenshot Link Failed');
          }
        }

        await checkPaymentStatus();

        // Clear pending payment data
        setPendingPaymentData(null);
        return;
      }

      // Check if this is a paid event
      if (eventData && eventData.ticket_price && Number(eventData.ticket_price) > 0) {
        setIsPaidEvent(true);

        // Check payment method
        if (eventData.payment_method === 'offline') {
          // For offline payments, show offline payment modal
          setShowOfflinePaymentModal(true);
          return;
        } else if (eventData.payment_method === 'both') {
          // For both payment methods, check if UPI ID is configured
          if (!eventData.upi_id || !eventData.upi_id.trim()) {
            toast({
              title: "Payment Not Configured",
              description: "This event requires payment but the host hasn't configured UPI payment settings yet. Only offline payment is available.",
              variant: "destructive",
            });
            // Still allow offline payment
            setShowOfflinePaymentModal(true);
            return;
          }
          // For both payment methods, show payment choice modal
          setShowPaymentChoiceModal(true);
          return;
        } else {
          // Default to UPI payment - check if UPI ID is configured
          if (!eventData.upi_id || !eventData.upi_id.trim()) {
            toast({
              title: "Payment Not Configured",
              description: "This event requires payment but the host hasn't configured payment settings yet. Please contact the host.",
              variant: "destructive",
            });
            return;
          }
          openPaymentSheet();
          return;
        }
      }

      // If no payment required, proceed with registration
      await processRSVP(customFieldResponses);

    } catch (error) {
      console.error('Error handling custom fields submission:', error);
      toast({
        title: "Error",
        description: "Failed to process custom fields. Please try again.",
        variant: "destructive",
      });
    }
  };

  const processRSVP = async (
    customFieldResponses?: Record<string, string>,
    initialPaymentData?: {
      payment_status?: string;
      ai_validation_result?: any;
      payment_verified_at?: string;
      payment_verified_by?: string | null;
    }
  ): Promise<{ attendeeId?: string } | void> => {
    try {

      // First, check if user is already RSVPed
      const { data: existingRSVP, error: checkError } = await supabase
        .from('event_attendees')
        .select('*')
        .eq('event_id', eventData.id)
        .eq('user_id', user.id)
        .maybeSingle();

      if (checkError && checkError.code !== 'PGRST116') { // PGRST116 is "not found" error
        toast({
          title: "Error",
          description: "Unable to check registration status.",
          variant: "destructive",
        });
        return;
      }

      if (existingRSVP) {
        setIsRSVPed(true);
        toast({
          title: "Already Registered",
          description: "You're already registered for this event.",
        });
        return;
      }

      // FOOLPROOF REGISTRATION CHECK: Re-verify everything right before insertion
      // This prevents race conditions where someone else registers or pauses the event
      // while the current user was filling out the custom fields modal.
      const { data: latestEvent, error: eventRefreshError } = await supabase
        .from('events')
        .select('capacity, registration_paused')
        .eq('id', eventData.id)
        .single();

      if (!eventRefreshError && latestEvent) {
        // Check if registration was paused in the meantime
        if (latestEvent.registration_paused) {
          triggerHapticError();
          toast({
            title: "Registration Paused",
            description: "Registrations for this event have been temporarily paused.",
            variant: "destructive",
          });
          return;
        }

        // Check capacity one last time from the source of truth
        if (latestEvent.capacity && latestEvent.capacity > 0) {
          const { count, error: countError } = await supabase
            .from('event_attendees')
            .select('*', { count: 'exact', head: true })
            .eq('event_id', eventData.id);

          if (!countError && count !== null && count >= latestEvent.capacity) {
            triggerHapticError();
            toast({
              title: "Capacity Full!",
              description: "We're sorry, this event just reached its capacity while you were filling out your details.",
              variant: "destructive",
            });

            // Refresh attendees list and UI to show it's full now
            await reloadAttendees(eventData.id);
            return;
          }
        }
      }



      // Insert new RSVP
      const ticketId = generateTicketId(eventData.title, eventData.start_date);
      const { data, error } = await supabase
        .from('event_attendees')
        .insert({
          user_id: user.id,
          event_id: eventData.id,
          ticket_id: ticketId,
          ...initialPaymentData
        })
        .select();

      if (error) {

        let errorMessage = "Failed to register for this event.";
        if (error.code === '23505') {
          errorMessage = "You're already registered for this event.";
        } else if (error.code === '23503') {
          errorMessage = "Invalid event or user data.";
        } else if (error.message) {
          errorMessage = error.message;
        }

        toast({
          title: "Error Registering",
          description: errorMessage,
          variant: "destructive",
        });
        return;
      }

      const createdAttendeeId = Array.isArray(data) && data[0]?.id ? data[0].id as string : undefined;

      // FOOLPROOF LAYER 3: Database-first save with retry mechanism
      // Use ref as primary source (most reliable), fallback to parameter
      const fieldsToSave = customFieldResponses || customFieldResponsesRef.current || pendingCustomFieldResponses;

      if (fieldsToSave && Object.keys(fieldsToSave).length > 0) {
        let saveSuccess = false;
        let retries = 3;

        while (!saveSuccess && retries > 0) {
          try {
            await saveCustomFieldResponses(eventData.id, user.id, fieldsToSave);
            saveSuccess = true;
            // Database save successful
          } catch (customFieldsError) {
            retries--;
            console.error(`❌ Failed to save custom fields, ${retries} retries left:`, customFieldsError);
            if (retries > 0) {
              // Wait 1 second before retry
              await new Promise(resolve => setTimeout(resolve, 1000));
            } else {
              // Last resort: keep in localStorage for manual recovery
              toast({
                title: "Warning",
                description: "Your additional details were saved locally but may need resubmission. Please contact support if this persists.",
                variant: "destructive",
              });
              console.error('❌ All retries exhausted. Data preserved in localStorage.');
            }
          }
        }
      }

      setIsRSVPed(true);

      // SAFE CLEARING: Only clear state, keep ref and localStorage as backup until final confirmation
      setPendingCustomFieldResponses(null);
      setCustomFieldsSubmitted(false);
      // NOTE: customFieldResponsesRef and localStorage remain intact for recovery

      // Trigger success haptic feedback
      triggerHapticConfirm();

      // Notify event creator about new attendee
      try {
        const attendeeName = profileData?.full_name || user.email || 'Someone';
        await NotificationService.notifyHostOnJoin(eventData.id, attendeeName, user.id);
      } catch (notificationError) {
        // Don't fail the registration if notification fails
      }

      // Refresh attendees list completely to ensure consistency
      await reloadAttendees(eventData.id);

      // Schedule event reminder notifications
      try {
        await notificationManager.scheduleEventReminders(
          eventData.id,
          eventData.title,
          eventData.start_date,
          eventData.is_virtual ? 'Online Event' : eventData.location,
          eventData.image_url
        );
      } catch (notificationError) {
        // Don't fail the registration if notification scheduling fails
      }

      toast({
        title: "Registration Successful!",
        description: "You're now on the guest list for this event.",
        variant: "success",
      });

      if (!eventData.ticket_price || Number(eventData.ticket_price) <= 0) {
        setEndingMessageContext('free');
        setShowEndingMessage(true);

        if (createdAttendeeId) {
          await sendTicketEmail(eventData.id, createdAttendeeId, 'free');
        }
      }

      // Check if user needs to be prompted for notification permission
      const notificationPermission = notificationManager.getNotificationPermission();
      if (notificationPermission === 'default') {
        // Show notification prompt after a brief delay
        setTimeout(() => {
          setShowNotificationPrompt(true);
        }, 1000);
      }

      return { attendeeId: createdAttendeeId };
    } catch (error: any) {

      // Trigger error haptic feedback
      triggerHapticError();

      toast({
        title: "Error Registering",
        description: error.message || "An unexpected error occurred",
        variant: "destructive",
      });
    }

  };

  const handlePaymentComplete = async (upiId: string, screenshotUrl?: string, aiValidationResult?: any, finalPrice?: number) => {
    try {
      const customFieldData = customFieldResponsesRef.current || undefined;
      const isFreeByCoupon = finalPrice !== undefined && finalPrice <= 0;

      // If custom fields are pending and haven't been submitted yet, store payment data and show custom fields modal
      if (customFields.length > 0 && !pendingPaymentData && !customFieldsSubmitted) {
        setPendingPaymentData({
          upiId,
          screenshotUrl,
          aiValidationResult,
          isOffline: false
        });
        openCustomFieldsOnlySheet();
        return;
      }

      if (!isFreeByCoupon) {
        // Set payment status to pending immediately for better UX (paid path only)
        setPaymentStatus('pending');
      }

      if (isFreeByCoupon) {
        // Pass payment status directly to processRSVP for a single robust transaction
        const rsvpResult = await processRSVP(customFieldData, {
          payment_status: 'verified',
          ai_validation_result: aiValidationResult,
          payment_verified_at: new Date().toISOString(),
          payment_verified_by: null,
          payment_verification_source: 'system (AI auto-verify)'
        });

        let attendeeId = rsvpResult && typeof rsvpResult === 'object' ? rsvpResult.attendeeId : undefined;

        // If we already had an RSVP from a previous attempt, fetch and force-verify it
        if (!attendeeId && user && eventData) {
          const { data: existingAttendee } = await supabase
            .from('event_attendees')
            .select('id')
            .eq('event_id', eventData.id)
            .eq('user_id', user.id)
            .maybeSingle();
          attendeeId = existingAttendee?.id;
        }

        if (attendeeId) {
          // Ensure DB status is verified (override any trigger-set pending)
          await supabase
            .from('event_attendees')
            .update({
              payment_status: 'verified',
              payment_verified_at: new Date().toISOString(),
              payment_verified_by: null,
              payment_verification_source: 'system (AI auto-verify)',
              ai_validation_result: aiValidationResult
            })
            .eq('id', attendeeId);

          // Avoid duplicate history rows
          const { data: existingHis } = await supabase
            .from('payment_history')
            .select('id')
            .eq('event_id', eventData.id)
            .eq('user_id', user.id)
            .eq('status', 'verified')
            .maybeSingle();

          if (!existingHis) {
            await supabase.from('payment_history').insert({
              event_id: eventData.id,
              user_id: user.id,
              status: 'verified',
              processed_by: null, // Indicates auto-verification by system
              amount: 0,
              ai_validation_reason: `Free registration via coupon: ${aiValidationResult?.appliedCouponCode || 'N/A'}`,
              ai_validation_result: aiValidationResult,
              occurred_at: new Date().toISOString()
            });
          }

          await sendTicketEmail(eventData.id, attendeeId, 'free');
          // Update local state explicitly for instant UI feedback
          setPaymentStatus('verified');
          setIsRSVPed(true);
        }
      } else {
        const rsvpResult = await processRSVP(customFieldData);
        const attendeeId = rsvpResult && typeof rsvpResult === 'object' ? rsvpResult.attendeeId : undefined;
        if (screenshotUrl && user && attendeeId) {
          await updateAttendeePaymentScreenshot(attendeeId, screenshotUrl, aiValidationResult);
        }
      }

      if (!isFreeByCoupon) {
        await checkPaymentStatus();
      }

      // FINAL CLEANUP: Only after everything succeeds, clear all backup layers
      if (customFieldResponsesRef.current) {
        localStorage.removeItem(STORAGE_KEY);
        customFieldResponsesRef.current = null;
      }

      setEndingMessageContext('paid');
      setShowEndingMessage(true);

    } catch (error) {
      console.error('Error in handlePaymentComplete:', error);
      toast({
        title: "Error",
        description: "Failed to complete payment process. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Combined handler: custom fields + UPI payment submitted from UPIPaymentModal in one flow
  const handleCustomFieldsAndPaymentComplete = async (
    customFieldResponses: Record<string, string>,
    upiId: string,
    screenshotUrl?: string,
    aiValidationResult?: any,
    finalPrice?: number
  ) => {
    try {
      customFieldResponsesRef.current = customFieldResponses;
      setPendingCustomFieldResponses(customFieldResponses);
      setCustomFieldsSubmitted(true);
      const isFreeByCoupon = finalPrice !== undefined && finalPrice <= 0;
      if (!isFreeByCoupon) {
        setPaymentStatus('pending');
      }
      if (isFreeByCoupon) {
        const rsvpResult = await processRSVP(customFieldResponses, {
          payment_status: 'verified',
          ai_validation_result: aiValidationResult,
          payment_verified_at: new Date().toISOString(),
          payment_verified_by: null,
          payment_verification_source: 'system (AI auto-verify)'
        });
        let attendeeId = rsvpResult && typeof rsvpResult === 'object' ? rsvpResult.attendeeId : undefined;
        if (!attendeeId && user && eventData) {
          const { data: existingAttendee } = await supabase
            .from('event_attendees')
            .select('id')
            .eq('event_id', eventData.id)
            .eq('user_id', user.id)
            .maybeSingle();
          attendeeId = existingAttendee?.id;
        }
        if (attendeeId) {
          // Ensure DB status is verified (override any trigger-set pending)
          await supabase
            .from('event_attendees')
            .update({
              payment_status: 'verified',
              payment_verified_at: new Date().toISOString(),
              payment_verified_by: null,
              payment_verification_source: 'system (AI auto-verify)',
              ai_validation_result: aiValidationResult
            })
            .eq('id', attendeeId);

          // Avoid duplicate history rows
          const { data: existingHis } = await supabase
            .from('payment_history')
            .select('id')
            .eq('event_id', eventData!.id)
            .eq('user_id', user.id)
            .eq('status', 'verified')
            .maybeSingle();

          if (!existingHis) {
            await supabase.from('payment_history').insert({
              event_id: eventData!.id,
              user_id: user.id,
              status: 'verified',
              processed_by: null,
              amount: 0,
              ai_validation_reason: `Free registration via coupon: ${aiValidationResult?.appliedCouponCode || 'N/A'}`,
              ai_validation_result: aiValidationResult,
              occurred_at: new Date().toISOString()
            });
          }

          await sendTicketEmail(eventData!.id, attendeeId, 'free');
          // Update local state explicitly before checkPaymentStatus for instant UI feedback
          setPaymentStatus('verified');
          setIsRSVPed(true);
        }
      } else {
        const rsvpResult = await processRSVP(customFieldResponses);
        const attendeeId = rsvpResult && typeof rsvpResult === 'object' ? rsvpResult.attendeeId : undefined;
        if (screenshotUrl && user && eventData && attendeeId) {
          await updateAttendeePaymentScreenshot(attendeeId, screenshotUrl, aiValidationResult);
        }
      }
      if (!isFreeByCoupon) {
        await checkPaymentStatus();
      }
      if (customFieldResponsesRef.current) {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(`nx_modal_data_${eventData?.id}_${user?.id || 'guest'}`);
        customFieldResponsesRef.current = null;
      }
      setEndingMessageContext('paid');
      setShowEndingMessage(true);
    } catch (error) {
      console.error('Error in handleCustomFieldsAndPaymentComplete:', error);
      toast({ title: 'Error', description: 'Failed to complete registration. Please try again.', variant: 'destructive' });
    }
  };

  // Handler: custom fields only (free event with no payment)
  const handleCustomFieldsOnlyComplete = async (customFieldResponses: Record<string, string>) => {
    try {
      customFieldResponsesRef.current = customFieldResponses;
      setPendingCustomFieldResponses(customFieldResponses);
      setCustomFieldsSubmitted(true);

      if (pendingPaymentData) {
        const rsvpResult = await processRSVP(customFieldResponses);

        if (!pendingPaymentData.isOffline && pendingPaymentData.screenshotUrl && user && eventData) {
          const attendeeId = rsvpResult && typeof rsvpResult === 'object' ? rsvpResult.attendeeId : undefined;
          const saved = attendeeId
            ? await updateAttendeePaymentScreenshot(
              attendeeId,
              pendingPaymentData.screenshotUrl,
              pendingPaymentData.aiValidationResult
            )
            : await submitPaymentVerification(
              eventData.id,
              user.id,
              pendingPaymentData.screenshotUrl,
              pendingPaymentData.aiValidationResult
            );
          if (!saved) {
            console.error('Failed to link payment screenshot after registration');
            throw new Error('Screenshot Link Failed');
          }
        }

        await checkPaymentStatus();
        setPendingPaymentData(null);

        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(`nx_modal_data_${eventData?.id}_${user?.id || 'guest'}`);
        if (customFieldResponsesRef.current) {
          customFieldResponsesRef.current = null;
        }
        return;
      }

      await processRSVP(customFieldResponses);

      // Clear saved fields on success
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(`nx_modal_data_${eventData?.id}_${user?.id || 'guest'}`);
      if (customFieldResponsesRef.current) {
        customFieldResponsesRef.current = null;
      }
    } catch (error) {
      console.error('Error in handleCustomFieldsOnlyComplete:', error);
      toast({ title: 'Error', description: 'Failed to complete registration. Please try again.', variant: 'destructive' });
    }
  };

  const handleOfflinePaymentCompleteFromSheet = async (customFieldResponses?: Record<string, string>) => {
    if (customFieldResponses && Object.keys(customFieldResponses).length > 0) {
      customFieldResponsesRef.current = customFieldResponses;
      setPendingCustomFieldResponses(customFieldResponses);
      setCustomFieldsSubmitted(true);
    }
    await handleOfflinePaymentComplete({ skipCustomFieldsPrompt: true });
  };

  const handleOfflinePaymentComplete = async (options?: { skipCustomFieldsPrompt?: boolean }) => {
    try {

      // Set payment status to pending immediately for better UX
      setPaymentStatus('pending');

      // If custom fields are pending and haven't been submitted yet, store payment data and show custom fields modal
      if (customFields.length > 0 && !pendingPaymentData && !customFieldsSubmitted && !options?.skipCustomFieldsPrompt) {
        setPendingPaymentData({
          isOffline: true
        });
        openPaymentSheet();
        return;
      }

      // If custom fields have already been submitted or there are no custom fields, proceed with registration and payment verification
      // FOOLPROOF: Use ref as primary source (most reliable)
      const customFieldData = customFieldResponsesRef.current || pendingCustomFieldResponses || undefined;
      await processRSVP(customFieldData);
      await submitPaymentVerification(eventData!.id, user!.id, 'offline_payment_requested');
      await checkPaymentStatus();
      setPendingPaymentData(null);

      setEndingMessageContext('paid');
      setShowEndingMessage(true);

      // FINAL CLEANUP: Only after everything succeeds, clear all backup layers
      if (customFieldResponsesRef.current) {
        localStorage.removeItem(STORAGE_KEY);
        customFieldResponsesRef.current = null;
      }

    } catch (error) {
      console.error('Error in handleOfflinePaymentComplete:', error);
      toast({
        title: "Error",
        description: "Failed to complete offline payment process. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleUPISelected = () => {
    setShowPaymentChoiceModal(false);
    openPaymentSheet();
  };

  const handleOfflineSelected = () => {
    setShowPaymentChoiceModal(false);
    openPaymentSheet();
  };

  const handlePaymentStatusChange = async (attendeeId: string, status: 'verified' | 'rejected') => {
    try {
      // If the current user is the one whose payment status changed, update the UI immediately
      if (user && eventData) {
        const { data: attendee } = await supabase
          .from('event_attendees')
          .select('user_id, payment_status')
          .eq('id', attendeeId)
          .maybeSingle();

        if (attendee && attendee.user_id === user.id) {
          // Update payment status immediately
          setPaymentStatus(status);

          // If payment was rejected, ensure ticket access is blocked
          if (status === 'rejected') {
            setShowTicket(false); // Close ticket modal if open
          }

        }
      }

      // Reload pending payments count after any payment status change
      if (eventData && eventData.ticket_price && Number(eventData.ticket_price) > 0) {
        await loadPendingPaymentsCount();
      }
    } catch (error) {
    }
  };

  const handleCancelRSVP = async () => {
    triggerHapticFeedback();

    if (!eventData) {
      toast({
        title: "Error",
        description: "Event data not available.",
        variant: "destructive",
      });
      return;
    }

    if (!user) {
      toast({
        title: "Sign In Required",
        description: "Please sign in to manage your registration.",
        variant: "destructive",
      });
      navigate(`/auth?redirectTo=${encodeURIComponent(window.location.pathname)}`);
      return;
    }

    try {

      const { error } = await supabase
        .from('event_attendees')
        .delete()
        .eq('event_id', eventData.id)
        .eq('user_id', user.id);

      if (error) {
        toast({
          title: "Error cancelling registration",
          description: error.message,
          variant: "destructive",
        });
        return;
      }

      setIsRSVPed(false);

      // Clean up any associated transactions
      try {
        // Get the attendee record to find transaction ID if any
        const { data: attendeeData } = await supabase
          .from('event_attendees')
          .select('payment_screenshot_url')
          .eq('event_id', eventData.id)
          .eq('user_id', user.id)
          .maybeSingle();

        if (attendeeData?.payment_screenshot_url) {
          // Try to extract transaction ID from the screenshot URL or stored data
          // This would need to be enhanced to store transaction ID in event_attendees
          // For now, we'll clean up based on user_id and event_id
          const { data: transactions } = await supabase
            .from('transactions')
            .select('transaction_id')
            .eq('event_id', eventData.id)
            .eq('user_id', user.id)
            .eq('status', 'pending');

          if (transactions && transactions.length > 0) {
            for (const transaction of transactions) {
              await cleanupTransaction(transaction.transaction_id);
            }
          }
        }
      } catch (transactionError) {
        // Don't fail the cancellation if transaction cleanup fails
        console.warn('Failed to cleanup transactions:', transactionError);
      }

      // Notify event creator about attendee leaving
      try {
        const attendeeName = profileData?.full_name || user.email || 'Someone';
        await NotificationService.notifyHostOnLeave(eventData.id, attendeeName, user.id);
      } catch (notificationError) {
        // Don't fail the cancellation if notification fails
      }

      // Refresh attendees list completely to ensure consistency
      await reloadAttendees(eventData.id);

      // A seat just freed — promote the next waitlisted person, if any (PRD-6).
      try {
        const promoted = await promoteFromWaitlist(eventData.id);
        if (promoted?.status === 'offered') {
          await NotificationService.notifyWaitlistOffer(eventData.id, promoted.userId);
        } else if (promoted?.status === 'promoted') {
          await NotificationService.notifyWaitlistPromoted(eventData.id, promoted.userId);
        }
      } catch (promoteError) {
        console.warn('Waitlist promotion after cancellation failed:', promoteError);
      }

      toast({
        title: "Registration Cancelled",
        description: "Your registration has been cancelled.",
      });
    } catch (error: any) {
      toast({
        title: "Error cancelling registration",
        description: error.message || "An unexpected error occurred",
        variant: "destructive",
      });
    }
  };

  const handleShareEvent = async () => {
    const eventLink = eventData ? getEventShareUrl(eventData) : `${window.location.origin}/event/${eventId}`;
    const shareData = {
      title: eventData?.title || 'Event',
      text: `${eventData?.title}`,
      url: eventLink
    };

    // Check if we're on a mobile device and have native sharing
    const isMobileDevice = /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const isSecureContext = window.location.protocol === 'https:' || window.location.hostname === 'localhost';
    const hasNativeSharing = navigator.share && typeof navigator.share === 'function';

    if (isMobileDevice && isSecureContext && hasNativeSharing) {
      try {
        await navigator.share(shareData);
        // Track the share event (always use the real event ID when available)
        trackEventShare(eventData?.id || eventId, 'other', eventLink);
        toast({
          title: "Shared successfully!",
          description: "Event has been shared.",
        });
      } catch (error) {
        // User cancelled or sharing failed
        if (error.name === 'AbortError') {
          toast({
            title: "Share cancelled",
            description: "Sharing was cancelled.",
          });
        } else {
          // Fallback to copy link on mobile if sharing fails
          const eventLink = eventData ? getEventShareUrl(eventData) : `${window.location.origin}/event/${eventId}`;
          const success = await copyAction(eventLink);
          if (success) {
            // Track the share as a copy action
            trackEventShare(eventData?.id || eventId, 'copy', eventLink);
            toast({
              title: "Link copied!",
              description: "Event link has been copied to clipboard.",
            });
          } else {
            toast({
              title: "Failed to copy",
              description: "Please copy the link manually: " + eventLink,
              variant: "destructive",
            });
          }
        }
      }
    } else {
      // Desktop or no native sharing available - copy link
      const eventLink = eventData ? getEventShareUrl(eventData) : `${window.location.origin}/event/${eventId}`;
      const success = await copyAction(eventLink);
      if (success) {
        // Track the share as a copy action
        trackEventShare(eventData?.id || eventId, 'copy', eventLink);
        toast({
          title: "Link copied!",
          description: "Event link has been copied to clipboard.",
        });
      } else {
        toast({
          title: "Failed to copy",
          description: "Please copy the link manually: " + eventLink,
          variant: "destructive",
        });
      }
    }
  };

  const resourceEventId = (eventData as any)?.slug || eventData?.id || eventId || '';

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    const loadResources = async () => {
      if (!resourceEventId) return;
      // We now load resources even if !user so we can decide whether to show the resources section
      // The individual files will still check visibility/user state inside the modal if needed

      try {
        setIsLoadingResources(true);
        setResourcesError(null);
        const res = await fetch(
          `/.netlify/functions/list-resources?eventId=${encodeURIComponent(resourceEventId)}`,
          { signal: controller.signal }
        );
        if (cancelled) return;
        if (!res.ok) {
          const text = await res.text();
          console.error('Failed to load event resources:', text);
          setResourcesError('Failed to load resources.');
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
          console.error('Failed to load resource metadata (details view):', metaError);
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
              } as ResourceFile;
            })
            : []
        );
      } catch (error: any) {
        if (error?.name === 'AbortError') return;
        console.error('Error loading event resources:', error);
        if (!cancelled) setResourcesError('Failed to load resources.');
      } finally {
        if (!cancelled) setIsLoadingResources(false);
      }
    };

    loadResources();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [eventData?.id, (eventData as any)?.slug, resourceEventId, user?.id]);

  if (!sessionChecked || isLoading) {
    return (
      <div className="min-h-screen w-full">
        {/* Header is now rendered globally in App.tsx */}

        {/* Loading Content */}
        <div className="pt-safe lg:pt-safe-lg pb-6 lg:pb-8 relative z-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 xl:px-8">
            <div className="max-w-2xl mx-auto">
              <div className="space-y-6">
                {/* Back Navigation Skeleton */}
                <div className="flex items-center">
                  <Skeleton className="h-4 w-32 bg-[#292d30]" />
                </div>

                {/* Event Title Skeleton */}
                <div className="space-y-2">
                  <Skeleton className="h-10 w-3/4 bg-[#292d30]" />
                </div>

                {/* Single Column Layout Skeleton */}
                <div className="flex flex-col gap-6">
                  {/* Event Overview */}
                  <div className="space-y-6">
                    {/* Event Image Skeleton */}
                    <div className="w-full h-64 rounded-2xl overflow-hidden">
                      <Skeleton className="w-full h-full bg-[#292d30]" />
                    </div>

                    {/* Manage Access Skeleton */}
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-48 bg-[#292d30]" />
                      <Skeleton className="h-9 w-24 rounded-lg bg-[#292d30]" />
                    </div>

                    {/* Hosted By Skeleton */}
                    <div className="space-y-3">
                      <Skeleton className="h-5 w-20 bg-[#292d30]" />
                      <div className="flex items-center gap-3">
                        <Skeleton className="h-10 w-10 rounded-full bg-[#292d30]" />
                        <div className="space-y-1">
                          <Skeleton className="h-4 w-32 bg-[#292d30]" />
                          <Skeleton className="h-3 w-24 bg-[#292d30]" />
                        </div>
                      </div>
                    </div>

                    {/* Attendees Skeleton */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <Skeleton className="h-4 w-24 bg-[#292d30]" />
                        <Skeleton className="h-4 w-20 bg-[#292d30]" />
                      </div>
                      <div className="flex gap-2">
                        {Array.from({ length: 10 }).map((_, i) => (
                          <Skeleton key={i} className="h-8 w-8 rounded-full bg-[#292d30]" />
                        ))}
                      </div>
                      <Skeleton className="h-4 w-48 bg-[#292d30]" />
                      <Skeleton className="h-2 w-full rounded-full bg-[#292d30]" />
                    </div>

                    {/* Contact Host Skeleton */}
                    <Skeleton className="h-4 w-28 bg-[#292d30]" />
                  </div>

                  {/* Right Column - Event Details */}
                  <div className="lg:col-span-2 space-y-6">
                    {/* Date and Time Skeleton */}
                    <div className="flex items-start gap-4">
                      <Skeleton className="h-16 w-16 rounded-lg flex-shrink-0 bg-[#292d30]" />
                      <div className="space-y-2">
                        <Skeleton className="h-5 w-48 bg-[#292d30]" />
                        <Skeleton className="h-4 w-32 bg-[#292d30]" />
                      </div>
                    </div>

                    {/* Online Event Skeleton */}
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-4 w-4 bg-[#292d30]" />
                      <Skeleton className="h-4 w-24 bg-[#292d30]" />
                      <Skeleton className="h-4 w-32 bg-[#292d30]" />
                    </div>

                    {/* User Status Skeleton */}
                    <div className="flex items-center gap-3">
                      <Skeleton className="h-8 w-8 rounded-full bg-[#292d30]" />
                      <Skeleton className="h-4 w-20 bg-[#292d30]" />
                      <Skeleton className="h-5 w-12 rounded-full bg-[#292d30]" />
                    </div>

                    {/* Action Buttons Skeleton */}
                    <div className="flex flex-wrap gap-3">
                      <Skeleton className="h-10 w-28 rounded-lg bg-[#292d30]" />
                      <Skeleton className="h-10 w-36 rounded-lg bg-[#292d30]" />
                      <Skeleton className="h-10 w-32 rounded-lg bg-[#292d30]" />
                    </div>

                    {/* Cancellation Info Skeleton */}
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-full bg-[#292d30]" />
                      <Skeleton className="h-4 w-64 bg-[#292d30]" />
                    </div>

                    {/* About Event Skeleton */}
                    <div className="space-y-3">
                      <Skeleton className="h-5 w-24 bg-[#292d30]" />
                      <Skeleton className="h-4 w-full bg-[#292d30]" />
                      <div className="rounded-lg p-3 border border-[#292d30]">
                        <div className="flex items-center justify-between">
                          <Skeleton className="h-4 w-24 bg-[#292d30]" />
                          <Skeleton className="h-4 w-4 bg-[#292d30]" />
                        </div>
                      </div>
                    </div>

                    {/* Meeting Details Skeleton */}
                    <div className="space-y-3">
                      <Skeleton className="h-5 w-32 bg-[#292d30]" />
                      <div className="rounded-lg p-4 border border-[#292d30]">
                        <div className="flex items-center justify-between">
                          <div className="space-y-1">
                            <Skeleton className="h-4 w-24 bg-[#292d30]" />
                            <Skeleton className="h-3 w-32 bg-[#292d30]" />
                          </div>
                          <Skeleton className="h-9 w-24 rounded-lg bg-[#292d30]" />
                        </div>
                      </div>
                    </div>
                  </div>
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
      <div className="min-h-screen bg-[#000000] flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-lg font-semibold text-[#ffffff] mb-2">Event Not Found</h2>
          <p className="text-sm text-[#a1a4a5] mb-4">This event could not be found or may have been removed.</p>
          <Button onClick={() => { triggerHapticFeedback(); navigate("/explore"); }} className="bg-[#0b0e14] hover:bg-[#292d30] text-[#f0f0f0]">
            Browse Events
          </Button>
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

  const formatEndTime = (dateString: string) => {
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

  // Check if user can see meeting details (registered and within 1 hour of event)
  const canSeeMeetingDetails = () => {
    if (!isRSVPed || !eventData.start_date) return false;

    const now = new Date();
    const eventStart = new Date(eventData.start_date);
    const oneHourBefore = new Date(eventStart.getTime() - 60 * 60 * 1000); // 1 hour before

    return now >= oneHourBefore;
  };

  // Extract location details (venue name = first part, address = remainder)
  const fullLocation = eventData.location || '';
  let venueName = 'Event Venue';
  let addressRest = '';

  if (fullLocation.includes(' | ')) {
    const parts = fullLocation.split(' | ');
    venueName = parts[0];
    addressRest = parts[1] || '';
  } else {
    const parts = fullLocation ? fullLocation.split(', ') : [];
    venueName = parts[0] || 'Event Venue';
    addressRest = parts.length > 1 ? parts.slice(1).join(', ') : '';
  }

  // Extract city/state from the address part (last two comma-separated segments)
  const addressToParse = addressRest || venueName;
  const cityStateParts = addressToParse.split(', ');
  const cityState = cityStateParts.length >= 2
    ? cityStateParts.slice(-2).join(', ')
    : (cityStateParts[0] || 'Location TBD');

  // Google Maps URL
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(eventData.location || '')}`;

  // Get category icon
  const getCategoryIcon = (categoryName: string) => {
    const iconMap: { [key: string]: any } = {
      "Arts and Culture": Palette,
      "Business": Briefcase,
      "Education": GraduationCap,
      "Entertainment": Music,
      "Family and Kids": Baby,
      "Food and Drink": Utensils,
      "Hobbies and Interest": Gamepad2,
      "Lifestyle and Fashion": Sparkles,
      "Social Gatherings": Users,
      "Sports and Recreation": Trophy,
      "Technology": Cpu,
      "Travel": Plane
    };
    return iconMap[categoryName] || Palette;
  };

  const hasEnded = (() => {
    if (!eventData?.end_date) return false;
    return new Date(eventData.end_date) <= new Date();
  })();

  return (
    <div className="min-h-screen ambient-bg overflow-x-hidden relative">
      <motion.div
        animate={{
          paddingRight: isAISidebarOpen && !isMobile ? "min(500px, max(400px, 32vw))" : 0,
        }}
        transition={{ type: "spring", damping: 28, stiffness: 180 }}
        className="min-h-screen w-full"
      >
        {/* Header is now rendered globally in App.tsx */}

        {/* Main Content (extra bottom room on mobile for the sticky Register bar) */}
        <div className="pt-safe lg:pt-safe-lg pb-28 sm:pb-6 lg:pb-8">
          <div className="max-w-7xl mx-auto px-4 lg:px-6 xl:px-6">
            <div className="max-w-2xl mx-auto">
              {/* Back Button */}
              <div className="mb-4">
                <button
                  onClick={() => { triggerHapticFeedback(); navigate("/explore"); }}
                  className="flex items-center gap-2 text-[#a1a4a5] hover:text-[#ffffff] transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span className="text-sm">Back to Explore</span>
                </button>
              </div>

              {/* Event hero: the image is the substrate; the title sits over it
                  in a glass card that samples and blooms its colors (Liquid Glass). */}
              {eventData.image_url ? (
                <div className="relative rounded-3xl overflow-hidden mb-6 shadow-2xl">
                  <img
                    src={eventData.image_url.startsWith('http')
                      ? eventData.image_url
                      : getStoragePublicUrl('event-images', eventData.image_url)}
                    alt={eventData.title}
                    className="w-full h-[260px] lg:h-[380px] object-cover"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).style.visibility = 'hidden'; }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent pointer-events-none" />
                  <div className="absolute inset-x-0 bottom-0 p-4 lg:p-6">
                    <div className="glass rounded-2xl px-5 py-4 lg:px-6 lg:py-5">
                      <h1 className="text-3xl lg:text-4xl font-bold text-white tracking-tight text-balance">{eventData.title}</h1>
                      <div className="flex flex-wrap gap-2 mt-3">
                        <span className="inline-flex items-center gap-1.5 text-[13px] text-white/85 bg-white/10 border border-white/15 rounded-full px-3 py-1.5">
                          <Calendar className="w-3.5 h-3.5" />
                          {new Date(eventData.start_date).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[13px] text-white/85 bg-white/10 border border-white/15 rounded-full px-3 py-1.5">
                          <MapPin className="w-3.5 h-3.5" />
                          {cityState}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mb-6">
                  <h1 className="text-3xl lg:text-4xl font-bold text-[#ffffff] mb-2">{eventData.title}</h1>
                </div>
              )}

              <div className="flex flex-col gap-6">
                {/* Event Status and Host Info (facts-first: this sits below the
                    event details via flex order) */}
                <div className="space-y-6 order-2">
                  {/* Guest List Card (the event image now leads the page as a hero) */}
                  {isRSVPed ? (
                    <div className="bg-green-400 dark:bg-green-600 rounded-lg p-6 shadow-sm">
                      <div className="text-center">
                        <h2 className="text-2xl font-bold text-white mb-2">YOU'RE ON THE GUEST-LIST*</h2>
                        <p className="text-sm text-white text-right">*HOW LUCKY YOU ARE</p>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-blue-400 dark:bg-blue-600 rounded-lg p-6 shadow-sm">
                      <div className="text-center">
                        <h2 className="text-2xl font-bold text-white mb-2">JOIN THE GUEST-LIST*</h2>
                        <p className="text-sm text-white text-right">*BE PART OF THE EVENT</p>
                      </div>
                    </div>
                  )}

                  {/* Manage + Resources grouped together */}
                  <div className="space-y-2">
                    {/* Manage Access - Only show if user is the creator or a host */}
                    {!!user?.id && (
                      (eventData.creator_id === user.id ||
                        (eventData as any).user_id === user.id ||
                        allHosts.some((host) => host?.user_id && host.user_id === user.id))
                    ) && (
                        <div className="glass p-3 space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="text-xs text-[#f0f0f0]">
                              <div>You have manage</div>
                              <div>access for this event.</div>
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              className="bg-bg-[#3b9eff] text-[#000000] hover:bg-[#3b9eff]/90 border-[#3b9eff] rounded-full px-2 py-1 text-xs h-6"
                              onClick={() => { triggerHapticFeedback(); navigate(`/event/${eventData?.slug || eventData?.id || eventId}/manage`); }}
                            >
                              Manage
                            </Button>
                          </div>

                          {/* Payment Verification Button for Paid Events */}
                          {isPaidEvent && eventData.ticket_price && Number(eventData.ticket_price) > 0 && (
                            <div className="flex items-center justify-between">
                              <div className="text-xs text-[#f0f0f0]">
                                <div>Payment</div>
                                <div>verifications</div>
                              </div>
                              <Button
                                variant="outline"
                                size="sm"
                                className="bg-blue-600 text-white hover:bg-blue-700 border-blue-600 rounded-full px-2 py-1 text-xs h-6"
                                onClick={() => { triggerHapticFeedback(); setShowPaymentVerificationModal(true); }}
                              >
                                Verify {pendingPaymentsCount > 0 && `(${pendingPaymentsCount})`}
                              </Button>
                            </div>
                          )}
                        </div>
                      )}

                    {/* Resources — only show if files actually exist (allows logged-out users to see the section if resources are available) */}
                    {(resourceFiles.length > 0) && !isLoadingResources && (
                      <div className="flex items-center justify-between glass px-3 py-2">
                        <h3 className="text-sm font-medium text-[#ffffff]">
                          Resources
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHapticFeedback();
                            setShowResourcesModal(true);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-300 hover:text-blue-900 dark:hover:text-blue-100 transition-colors"
                        >
                          {!user
                            ? 'View resources'
                            : resourceFiles.length === 1
                              ? '1 resource'
                              : resourceFiles.length > 1
                                ? `${resourceFiles.length} resources`
                                : 'View resources'}
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Date and Time - Mobile only */}
                  {dateInfo && (
                    <div className="lg:hidden flex items-start gap-4">
                      <div className="glass p-3 text-center min-w-[60px] flex-shrink-0">
                        <div className="text-sm font-semibold text-[#a1a4a5]">{dateInfo.month}</div>
                        <div className="text-xl font-bold text-[#ffffff]">{dateInfo.day}</div>
                      </div>
                      <div className="flex-1">
                        {areDatesDifferent() ? (
                          // Multi-day event
                          <>
                            <div className="font-bold text-[#ffffff]">
                              {dateInfo.fullDate} - {endDateInfo?.fullDate}
                            </div>
                            <div className="text-[#a1a4a5]">
                              {dateInfo.time} - {endTime || endDateInfo?.time}
                            </div>
                          </>
                        ) : (
                          // Single-day event - show end date separately
                          <>
                            <div className="font-bold text-[#ffffff]">{dateInfo.fullDate}</div>
                            <div className="text-[#a1a4a5]">
                              Start: {dateInfo.time}
                            </div>
                            <div className="text-[#a1a4a5]">
                              End: {endTime || endDateInfo?.time || dateInfo.time}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Location/Meeting Link - Mobile only */}
                  <div className="lg:hidden flex items-start gap-4">
                    <div className="glass p-3 text-center min-w-[60px] flex-shrink-0">
                      {eventData.is_hybrid ? (
                        <div className="flex flex-col items-center gap-1">
                          <MapPin className="w-4 h-4 text-[#a1a4a5]" />
                          <Monitor className="w-4 h-4 text-[#a1a4a5]" />
                        </div>
                      ) : (eventData as any).is_virtual ? (
                        <Monitor className="w-6 h-6 text-[#a1a4a5] mx-auto" />
                      ) : (
                        <MapPin className="w-6 h-6 text-[#a1a4a5] mx-auto" />
                      )}
                    </div>
                    <div>
                      {(eventData as any).is_hybrid ? (
                        // Hybrid Event - Show both location and meeting link
                        <>
                          <div className="font-bold text-[#ffffff]">
                            Hybrid Event
                          </div>
                          <div className="text-[#a1a4a5]">
                            In-person & online available
                          </div>
                        </>
                      ) : (eventData as any).is_virtual ? (
                        // Online Event - Show meeting link
                        <>
                          <div className="font-bold text-[#ffffff]">
                            Online Event
                          </div>
                          <div className="text-[#a1a4a5]">Join via video call</div>
                        </>
                      ) : (
                        // Offline Event - Show location and map
                        <>
                          <div className="font-bold text-[#ffffff] flex flex-wrap items-start gap-2">
                            <span className="break-words min-w-0 flex-1">{venueName}</span>

                          </div>
                          <div className="text-[#a1a4a5]">{cityState}</div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Price - Mobile only */}
                  {eventData.ticket_price && Number(eventData.ticket_price) > 0 ? (
                    <div className="lg:hidden flex items-start gap-4">
                      <div className="glass p-3 text-center min-w-[60px] flex-shrink-0">
                        <IndianRupee className="w-6 h-6 text-[#a1a4a5] mx-auto" />
                      </div>
                      <div>
                        <div className="font-bold text-[#ffffff]">
                          ₹{eventData.ticket_price}
                        </div>
                        <div className="text-[#a1a4a5]">
                          Paid Event
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="lg:hidden flex items-start gap-4">
                      <div className="glass p-3 text-center min-w-[60px] flex-shrink-0">
                        <IndianRupee className="w-6 h-6 text-[#ffffff] mx-auto" />
                      </div>
                      <div>
                        <div className="font-bold text-[#ffffff]">
                          Free
                        </div>
                        <div className="text-[#a1a4a5]">
                          Free Event
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Hosted By + Who's Going now render as glass cards under
                      the About Event section (Liquid Glass). */}

                  {/* Contact Host & Report Event */}
                  <div className="space-y-2 w-full sm:max-w-[640px] sm:mx-auto">

                    <div className="flex gap-3">
                      <button
                        onClick={() => { triggerHapticFeedback(); setShowContactModal(true); }}
                        className="flex-1 px-4 py-2 text-sm font-medium text-[#f0f0f0] border border-[#292d30] rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:border-blue-500 dark:hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer text-center whitespace-nowrap"
                      >
                        Contact the Host
                      </button>

                      {/* Report Event Button */}
                      {user && eventData?.creator_id !== user.id && (
                        <button
                          onClick={() => { triggerHapticWarning(); setShowReportModal(true); }}
                          className="flex-1 px-4 py-2 text-sm font-medium text-[#f0f0f0] border border-[#292d30] rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 hover:border-red-500 dark:hover:border-red-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer text-center whitespace-nowrap"
                        >
                          Report Event
                        </button>
                      )}
                    </div>

                    {/* Ask AI Button */}
                    {user && (
                      <button
                        onClick={() => { triggerHapticMagic(); setIsAISidebarOpen(true); }}
                        className="w-full px-4 py-2 text-sm font-medium text-[#f0f0f0] border border-[#292d30] rounded-[6px] hover:border-[#9281f7] hover:text-[#9281f7] transition-colors duration-200 cursor-pointer text-center whitespace-nowrap"
                      >
                        Ask AI Assistant
                      </button>
                    )}
                  </div>
                </div>

                {/* Event Details — rendered first (facts-first) via flex order */}
                <div className="space-y-4 lg:space-y-6 order-1">
                  {/* Date and Time Details - Desktop only */}
                  {dateInfo && (
                    <div className="hidden lg:flex items-start gap-4 mb-6">
                      <div className="glass p-3 text-center min-w-[60px] flex-shrink-0">
                        <div className="text-sm font-semibold text-[#a1a4a5]">{dateInfo.month}</div>
                        <div className="text-xl font-bold text-[#ffffff]">{dateInfo.day}</div>
                      </div>
                      <div className="flex-1">
                        {areDatesDifferent() ? (
                          // Multi-day event
                          <>
                            <div className="font-bold text-[#ffffff]">
                              {dateInfo.fullDate} - {endDateInfo?.fullDate}
                            </div>
                            <div className="text-[#a1a4a5]">
                              {dateInfo.time} - {endTime || endDateInfo?.time}
                            </div>
                          </>
                        ) : (
                          // Single-day event - show end date separately
                          <>
                            <div className="font-bold text-[#ffffff]">{dateInfo.fullDate}</div>
                            <div className="text-[#a1a4a5]">
                              Start: {dateInfo.time}
                            </div>
                            <div className="text-[#a1a4a5]">
                              End: {endTime || endDateInfo?.time || dateInfo.time}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Location/Meeting Link - Desktop only */}
                  <div className="hidden lg:flex items-start gap-4 mb-6">
                    <div className="glass p-3 text-center min-w-[60px] flex-shrink-0">
                      {eventData.is_hybrid ? (
                        <div className="flex flex-col items-center gap-1">
                          <MapPin className="w-4 h-4 text-[#a1a4a5]" />
                          <Monitor className="w-4 h-4 text-[#a1a4a5]" />
                        </div>
                      ) : (eventData as any).is_virtual ? (
                        <Monitor className="w-6 h-6 text-[#a1a4a5] mx-auto" />
                      ) : (
                        <MapPin className="w-6 h-6 text-[#a1a4a5] mx-auto" />
                      )}
                    </div>
                    <div>
                      {(eventData as any).is_hybrid ? (
                        // Hybrid Event - Show both location and meeting link
                        <>
                          <div className="font-bold text-[#ffffff]">
                            Hybrid Event
                          </div>
                          <div className="text-[#a1a4a5]">
                            In-person & online available
                          </div>
                        </>
                      ) : (eventData as any).is_virtual ? (
                        // Online Event - Show meeting link
                        <>
                          <div className="font-bold text-[#ffffff]">
                            Online Event
                          </div>
                          <div className="text-[#a1a4a5]">Join via video call</div>
                        </>
                      ) : (
                        // Offline Event - Show location and map
                        <>
                          <div className="font-bold text-[#ffffff] flex flex-wrap items-start gap-2">
                            <span className="break-words min-w-0 flex-1">{venueName}</span>

                          </div>
                          <div className="text-[#a1a4a5]">{cityState}</div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Price - Desktop only */}
                  {eventData.ticket_price && Number(eventData.ticket_price) > 0 ? (
                    <div className="hidden lg:flex items-start gap-4 mb-6">
                      <div className="glass p-3 text-center min-w-[60px] flex-shrink-0">
                        <IndianRupee className="w-6 h-6 text-[#a1a4a5] mx-auto" />
                      </div>
                      <div>
                        <div className="font-bold text-[#ffffff]">
                          ₹{eventData.ticket_price}
                        </div>
                        <div className="text-[#a1a4a5]">
                          Paid Event
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="hidden lg:flex items-start gap-4 mb-6">
                      <div className="glass p-3 text-center min-w-[60px] flex-shrink-0">
                        <IndianRupee className="w-6 h-6 text-[#ffffff] mx-auto" />
                      </div>
                      <div>
                        <div className="font-bold text-[#ffffff]">
                          Free
                        </div>
                        <div className="text-[#a1a4a5]">
                          Free Event
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Registration Section */}
                  {!isRSVPed && !isEventOver() ? (
                    <div className="glass-raised p-6">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="text-sm font-medium text-[#a1a4a5]">Registration</h3>
                        {getTimeUntilEvent() ? (
                          <div className="bg-[#0b0e14] text-[#f0f0f0] px-3 py-1.5 rounded-full text-xs font-medium">
                            Starting in {getTimeUntilEvent()}
                          </div>
                        ) : null}
                      </div>

                      {/* Pause Registration Check */}
                      {eventData.registration_paused ? (
                        <div className="text-center py-4">
                          <div className="w-12 h-12 bg-yellow-100 dark:bg-yellow-900/20 rounded-full flex items-center justify-center mx-auto mb-3">
                            <Pause className="w-6 h-6 text-yellow-600 dark:text-yellow-400" />
                          </div>
                          <h4 className="text-lg font-semibold text-[#ffffff] mb-2">Registration Paused</h4>

                          {(eventData as any).pause_reason ? (
                            // Admin paused
                            <>
                              <p className="text-[#a1a4a5] mb-4">
                                Registration for this event has been temporarily paused. Please check back later.
                              </p>
                              <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3 mb-3">
                                <p className="text-sm text-yellow-800 dark:text-yellow-200">
                                  <strong>Note:</strong> You can still contact the host to inquire about registration status.
                                </p>
                              </div>
                            </>
                          ) : (
                            // Host paused
                            <>
                              <p className="text-[#a1a4a5] mb-4">
                                Registration for this event has been temporarily paused by the host. Please check back later.
                              </p>
                              <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3">
                                <p className="text-sm text-yellow-800 dark:text-yellow-200">
                                  <strong>Note:</strong> You can still contact the host to inquire about registration status.
                                </p>
                              </div>
                            </>
                          )}
                        </div>
                      ) : (
                        <>
                          {/* Capacity Information */}
                          {capacityInfo.hasCapacity && (
                            <>
                              <div className="flex items-center gap-2 mb-3">
                                <div className={`w-2 h-2 rounded-full ${capacityInfo.isFull ? 'bg-red-500' :
                                  capacityInfo.isHurryUp ? 'bg-orange-500' : 'bg-green-500'
                                  }`}></div>
                                <span className={`text-sm font-medium ${capacityInfo.isFull ? 'text-red-600 dark:text-red-400' :
                                  capacityInfo.isHurryUp ? 'text-orange-600 dark:text-orange-400' : 'text-green-600 dark:text-green-400'
                                  }`}>
                                  {capacityInfo.isFull ? 'Event Full' :
                                    capacityInfo.isHurryUp ? 'Hurry Up' : 'Spots Available'}
                                </span>
                              </div>

                              <div className="mb-4">
                                <div className="w-full bg-[#0b0e14] rounded-full h-2 mb-2">
                                  <div
                                    className={`h-2 rounded-full transition-all duration-300 ${capacityInfo.isFull ? 'bg-red-500' :
                                      capacityInfo.isHurryUp ? 'bg-orange-500' : 'bg-green-500'
                                      }`}
                                    style={{ width: `${capacityInfo.percentageFilled}%` }}
                                  ></div>
                                </div>

                                <div className="text-xs text-[#a1a4a5] mt-1">
                                  {capacityInfo.totalCapacity > 0 ? `${attendees.length} of ${capacityInfo.totalCapacity} spots filled` : 'No capacity limit'}
                                </div>
                              </div>
                            </>
                          )}

                          {/* Event Full → waitlist (PRD-6); falls back to the
                              original full-event message when no waitlist. */}
                          {capacityInfo.isFull ? (
                            <WaitlistPanel
                              eventId={eventData.id}
                              userId={user?.id ?? null}
                              waitlistEnabled={!!(eventData as any).waitlist_enabled}
                              waitlistMode={((eventData as any).waitlist_mode as 'auto' | 'claim') ?? 'auto'}
                              onPromoted={async () => {
                                await reloadAttendees(eventData.id);
                                if (user) {
                                  const { data } = await supabase
                                    .from('event_attendees')
                                    .select('*')
                                    .eq('event_id', eventData.id)
                                    .eq('user_id', user.id)
                                    .maybeSingle();
                                  if (data) {
                                    setIsRSVPed(true);
                                    setRegistration(data);
                                  }
                                }
                              }}
                            />
                          ) : !user ? (
                            // Unauthenticated user
                            <>
                              <p className="text-[#ffffff] mb-4">
                                {!eventData.is_public
                                  ? "This is a private event. To join, please sign in or create an account."
                                  : "Welcome! To join this event, please sign in or create an account."
                                }
                              </p>
                              {(() => {
                                const rawSuffix = (eventData as any)?.restricted_email_suffix as string | undefined;
                                const restrictedDomain = rawSuffix && rawSuffix.trim().length > 0
                                  ? (rawSuffix.trim().toLowerCase().startsWith('@')
                                    ? rawSuffix.trim().toLowerCase()
                                    : `@${rawSuffix.trim().toLowerCase()}`)
                                  : null;
                                return restrictedDomain ? (
                                  <p className="text-sm text-amber-700 dark:text-amber-200 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2 mb-4">
                                    This event is restricted to <strong>{restrictedDomain}</strong> emails. Please sign in or sign up using an account with that domain.
                                  </p>
                                ) : null;
                              })()}
                              <div className="space-y-3">
                                <Button
                                  onClick={() => { triggerHapticFeedback(); navigate(`/auth?redirectTo=${encodeURIComponent(window.location.pathname)}`); }}
                                  className="w-full bg-[#3b9eff] hover:bg-[#3b9eff]/90 text-[#000000]"
                                >
                                  Sign In to Register
                                </Button>
                                <p className="text-xs text-[#a1a4a5] text-center">
                                  Don't have an account? <button
                                    onClick={() => { triggerHapticFeedback(); navigate(`/auth?redirectTo=${encodeURIComponent(window.location.pathname)}`); }}
                                    className="text-blue-600 dark:text-blue-400 hover:underline"
                                  >
                                    Sign up here
                                  </button>
                                </p>
                              </div>
                            </>
                          ) : (
                            // Authenticated user
                            <>
                              <p className="text-[#ffffff] mb-4">
                                {eventData.is_public ? "Welcome! To join the event, please register below." : ""}
                              </p>
                              <div className="flex items-center gap-3 mb-4">
                                <ProfileImage
                                  avatarUrl={profileData?.avatar_url}
                                  fullName={profileData?.full_name}
                                  email={user?.email}
                                  size="sm"
                                />
                                <div className="flex flex-col min-w-0">
                                  <span className="text-[#ffffff] truncate">
                                    {profileData?.full_name || 'User'}
                                  </span>
                                  <span className="text-sm text-[#a1a4a5] break-all">
                                    {user?.email}
                                  </span>
                                </div>
                              </div>
                              {(() => {
                                const rawSuffix = (eventData as any)?.restricted_email_suffix as string | undefined;
                                const isPrivateEvent = (eventData as any)?.is_public === false;
                                const normalized = rawSuffix && rawSuffix.trim().length > 0
                                  ? (rawSuffix.trim().toLowerCase().startsWith('@')
                                    ? rawSuffix.trim().toLowerCase()
                                    : `@${rawSuffix.trim().toLowerCase()}`)
                                  : undefined;
                                const email = (user?.email || '').toLowerCase();
                                const isRestrictedMismatch = Boolean(isPrivateEvent && normalized && !email.endsWith(normalized));

                                if (isRestrictedMismatch) {
                                  return (
                                    <div className="glass-raised p-6 text-center">
                                      <div className="flex flex-col items-center justify-center gap-2">
                                        <div className="flex items-center gap-1.5 bg-[#464a4d] text-[#f0f0f0] px-3 py-1.5 rounded-full text-xs font-semibold">
                                          <span>Restricted</span>
                                        </div>
                                        <div className="text-[#a1a4a5] mt-2">
                                          Registration is only available for {normalized} emails.
                                        </div>
                                      </div>
                                    </div>
                                  );
                                }

                                return (
                                  <>
                                    <div className="flex flex-col sm:flex-row gap-2">
                                      <button
                                        onClick={handleRSVP}
                                        className="flex-1 bg-[#3b9eff] hover:bg-[#3b9eff]/90 text-[#000000] py-2.5 px-4 rounded-[6px] font-semibold transition-colors duration-200 disabled:opacity-50"
                                        disabled={!eventData}
                                      >
                                        {isPaidEvent && eventData.ticket_price
                                          ? `Register — ₹${eventData.ticket_price}`
                                          : 'Join Free'}
                                      </button>
                                      <button
                                        onClick={() => { triggerHapticFeedback(); handleShareEvent(); }}
                                        className="sm:w-auto bg-[#000000] hover:bg-[#0b0e14] text-[#f0f0f0] border border-[#292d30] py-2.5 px-4 rounded-[6px] font-medium transition-colors duration-200 whitespace-nowrap"
                                      >
                                        Share Event
                                      </button>
                                    </div>

                                    {/* Typeform-style step registration (one custom field per step,
                                        review, then payment continues as the final step). */}
                                    {registrationStep === 'fields' && (
                                      <StepRegistration
                                        fields={customFields}
                                        responses={inlineFieldResponses}
                                        setResponses={setInlineFieldResponses}
                                        onComplete={handleInlineFieldsSubmit}
                                        onCancel={handleCancelRegistration}
                                        submitLabel={
                                          isPaidEvent && eventData?.ticket_price
                                            ? `Continue — ₹${eventData.ticket_price}`
                                            : 'Register free'
                                        }
                                      />
                                    )}

                                    {registrationStep === 'payment-choice' && (
                                      <div className="mt-4 space-y-3 border-t border-[#292d30] pt-4">
                                        <p className="text-sm font-medium text-[#ffffff]">Payment Method</p>
                                        <p className="text-xs text-[#a1a4a5]">Select how you'd like to pay ₹{eventData?.ticket_price}</p>
                                        <div className="flex gap-2">
                                          {(eventData?.payment_method === 'upi' || eventData?.payment_method === 'both') && (
                                            <button
                                              onClick={() => handlePaymentMethodSelect('upi')}
                                              className="flex-1 bg-[#000000] border border-[#292d30] hover:border-[#9281f7] rounded-[6px] p-3 text-center transition-colors"
                                            >
                                              <span className="text-sm font-medium text-[#f0f0f0]">UPI</span>
                                              <span className="block text-xs text-[#a1a4a5] mt-0.5">Pay via UPI app</span>
                                            </button>
                                          )}
                                          {(eventData?.payment_method === 'offline' || eventData?.payment_method === 'both') && (
                                            <button
                                              onClick={() => handlePaymentMethodSelect('offline')}
                                              className="flex-1 bg-[#000000] border border-[#292d30] hover:border-[#9281f7] rounded-[6px] p-3 text-center transition-colors"
                                            >
                                              <span className="text-sm font-medium text-[#f0f0f0]">Offline</span>
                                              <span className="block text-xs text-[#a1a4a5] mt-0.5">Pay at venue</span>
                                            </button>
                                          )}
                                        </div>
                                        <button onClick={handleCancelRegistration} className="text-xs text-[#a1a4a5] hover:text-[#f0f0f0]">Cancel</button>
                                      </div>
                                    )}

                                    {registrationStep === 'verifying' && (
                                      <div className="mt-4 border-t border-[#292d30] pt-4">
                                        <div className="glass p-3">
                                          <div className="flex items-center gap-2">
                                            <div className="w-2 h-2 bg-[#ffca16] rounded-full animate-pulse" />
                                            <span className="text-sm font-medium text-[#f0f0f0]">Payment Verification Pending</span>
                                          </div>
                                          <p className="text-xs text-[#a1a4a5] mt-1">
                                            Your payment has been submitted. The host will verify and confirm your registration.
                                          </p>
                                        </div>
                                      </div>
                                    )}

                                    {registrationStep === 'registered' && (
                                      <div className="mt-4 border-t border-[#292d30] pt-4">
                                        <div className="glass p-3 text-center">
                                          <div className="w-10 h-10 rounded-full bg-[#3ad389]/10 flex items-center justify-center mx-auto mb-2">
                                            <svg className="w-5 h-5 text-[#3ad389]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                          </div>
                                          <p className="text-sm font-semibold text-[#ffffff]">You're Registered!</p>
                                          <p className="text-xs text-[#a1a4a5] mt-1">Check your email for the ticket.</p>
                                        </div>
                                      </div>
                                    )}
                                  </>
                                );
                              })()}

                              {/* Private Event Note */}
                              {!eventData.is_public && (
                                <p className="text-xs text-[#a1a4a5] text-center mt-2">
                                  Even though this is a private event, you can still register to join
                                </p>
                              )}
                            </>
                          )}
                        </>
                      )}

                      {/* Debug info removed */}
                    </div>
                  ) : isEventOver() ? (
                    <div className="glass-raised p-6 text-center">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="flex items-center gap-1.5 bg-[#464a4d] text-[#f0f0f0] px-3 py-1.5 rounded-full text-xs font-semibold">
                          <span>Event Ended</span>
                        </div>
                        <div className="text-[#a1a4a5] mt-2">
                          {isRSVPed ? 'Thank you for attending.' : 'Event Concluded.'}
                        </div>
                        {eventData?.feedback_enabled && !hasSubmittedFeedback && (
                          <>
                            <button
                              onClick={() => { triggerHapticFeedback(); setShowFeedback(true); }}
                              className="mt-3 px-3 py-1.5 rounded-md bg-[#3b9eff] text-[#000000]"
                            >
                              Share Feedback
                            </button>
                            <div className="text-xs text-[#a1a4a5] mt-2">Your feedback helps us improve event quality.</div>
                          </>
                        )}
                        {eventData?.feedback_enabled && hasSubmittedFeedback && (
                          <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-200">
                            Feedback filled
                          </div>
                        )}

                        {hasCertificate && isRSVPed && (!isPaidEvent || paymentStatus === 'verified') && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              triggerHapticFeedback();
                              navigate(`/event/${eventData?.id}/certificate`);
                            }}
                            className="mt-4 flex items-center gap-2 w-full justify-center bg-[#000000] text-indigo-600 dark:text-indigo-400 border border-[#292d30] hover:bg-indigo-600 hover:text-white dark:hover:text-white hover:border-indigo-600 transition-all duration-300 active:scale-[0.98]"
                          >
                            <Trophy className="w-4 h-4" />
                            View Certificate
                          </Button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="glass-raised p-6">
                      {/* Top Section - Confirmation */}
                      <div className="flex items-center gap-2 mb-4">
                        <ProfileImage
                          avatarUrl={profileData?.avatar_url}
                          fullName={profileData?.full_name}
                          email={user?.email}
                          size="lg"
                        />
                        <span className="font-bold text-[#ffffff]">You're In</span>
                        {getTimeUntilEvent() ? (
                          <div className="bg-[#0b0e14] text-[#f0f0f0] px-2 py-0.5 rounded-full text-xs font-medium">
                            Starting in {getTimeUntilEvent()}
                          </div>
                        ) : null}
                      </div>

                      {/* Payment Status for Paid Events */}
                      {isPaidEvent && (
                        <div className="mb-4">
                          {!paymentStatus && (
                            <div className="glass p-3">
                              <div className="flex items-center gap-2">
                                <div className="w-2 h-2 bg-[#6e727a] rounded-full animate-pulse"></div>
                                <span className="text-sm font-medium text-[#a1a4a5]">
                                  Loading payment status...
                                </span>
                              </div>
                            </div>
                          )}
                          {paymentStatus === 'pending' && (
                            <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3">
                              <div className="flex items-center gap-2">
                                <div className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse"></div>
                                <span className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                                  Payment Verification Pending
                                </span>
                              </div>
                              <p className="text-xs text-yellow-700 dark:text-yellow-300 mt-1">
                                Your payment request has been submitted. The host will verify and confirm your registration. You will receive a confirmation email with your ticket once verified.
                              </p>
                            </div>
                          )}
                          {paymentStatus === 'verified' && (
                            <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-3">
                              <div className="flex items-center gap-2">
                                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                                <span className="text-sm font-medium text-green-800 dark:text-green-200">
                                  Payment Verified ✓
                                </span>
                              </div>
                              <p className="text-xs text-green-700 dark:text-green-300 mt-1">
                                Your payment has been verified. You're all set for the event!
                              </p>
                            </div>
                          )}
                          {paymentStatus === 'rejected' && (
                            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3">
                              <div className="flex items-center gap-2 mb-2">
                                <XCircle className="w-4 h-4 text-red-600 dark:text-red-400" />
                                <span className="text-sm font-bold text-red-800 dark:text-red-200">
                                  Payment Rejected
                                </span>
                              </div>
                              <div className="space-y-2">
                                {registration?.ai_validation_reason ? (
                                  <>
                                    {registration.ai_validation_reason.includes(' | Host Notes: ') ? (
                                      <>
                                        <div className="p-2 bg-red-100/50 dark:bg-red-900/30 rounded border border-red-200/50 dark:border-red-800/50">
                                          <p className="text-[10px] uppercase font-bold text-red-800 dark:text-red-200 mb-1">Host Feedback</p>
                                          <p className="text-xs text-red-700 dark:text-red-300 font-medium italic">
                                            "{registration.ai_validation_reason.split(' | Host Notes: ')[1]}"
                                          </p>
                                        </div>
                                        <div className="p-2 bg-[#0b0e14] rounded border border-[#292d30]">
                                          <p className="text-[10px] uppercase font-bold text-[#a1a4a5] mb-1">AI Analysis</p>
                                          <p className="text-[11px] text-[#a1a4a5]">
                                            {registration.ai_validation_reason.split(' | Host Notes: ')[0]}
                                          </p>
                                        </div>
                                      </>
                                    ) : (
                                      <div className="p-2 bg-red-100/50 dark:bg-red-900/30 rounded border border-red-200/50 dark:border-red-800/50">
                                        <p className="text-xs text-red-700 dark:text-red-300 font-medium">
                                          Reason: {registration.ai_validation_reason}
                                        </p>
                                      </div>
                                    )}
                                  </>
                                ) : (
                                  <p className="text-xs text-red-700 dark:text-red-300">
                                    Your payment was not verified. Please contact the host for assistance.
                                  </p>
                                )}
                              </div>
                              <p className="text-[10px] text-red-600 dark:text-red-400 mt-3 font-medium text-center bg-white/50 dark:bg-black/20 py-1 rounded">
                                Tips: Cancel this registration below & try again with a valid screenshot.
                              </p>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="flex flex-col gap-3 mb-4">
                        <div className="flex items-center gap-3">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              triggerHapticFeedback();
                              setShowTicket(true);
                            }}
                            disabled={isPaidEvent && (paymentStatus === 'pending' || paymentStatus === 'rejected' || !paymentStatus)}
                            className={`flex items-center gap-2 flex-1 sm:flex-none justify-center ${isPaidEvent && (paymentStatus === 'pending' || paymentStatus === 'rejected' || !paymentStatus)
                              ? 'bg-[#464a4d] text-[#a1a4a5] cursor-not-allowed'
                              : 'bg-[#3b9eff] text-[#000000] hover:bg-[#3b9eff]/90 border-[#3b9eff]'
                              }`}
                          >
                            <Ticket className="w-4 h-4" />
                            {isPaidEvent && !paymentStatus ? 'Loading...' :
                              isPaidEvent && paymentStatus === 'pending' ? 'Payment Pending' :
                                isPaidEvent && paymentStatus === 'rejected' ? 'Payment Rejected' : 'My Ticket'}
                          </Button>

                          {/*
                            Apple Wallet button removed per request.
                          */}
                        </div>

                        <div className="flex flex-col sm:flex-row flex-wrap gap-3">
                          {hasCertificate && isRSVPed && (!isPaidEvent || paymentStatus === 'verified') && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                triggerHapticFeedback();
                                navigate(`/event/${eventData?.id}/certificate`);
                              }}
                              className="flex items-center gap-2 w-full sm:w-auto justify-center bg-[#000000] text-indigo-600 dark:text-indigo-400 border border-[#292d30] hover:bg-indigo-600 hover:text-white dark:hover:text-white hover:border-indigo-600 transition-all duration-300 active:scale-[0.98]"
                            >
                              <Trophy className="w-4 h-4" />
                              View Certificate
                            </Button>
                          )}

                          {!(isPaidEvent && (paymentStatus === 'rejected' || !paymentStatus)) && (
                            <>
                              {/* Add to Calendar Button with Dropdown */}
                              <div className="relative calendar-dropdown w-full sm:w-auto">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => { triggerHapticToggle(); setShowCalendarDropdown(!showCalendarDropdown); }}
                                  className="flex items-center gap-2 bg-[#0b0e14] text-[#f0f0f0] border-[#292d30] w-full justify-center"
                                >
                                  <CalendarDays className="w-4 h-4" />
                                  Add to Calendar
                                </Button>

                                {showCalendarDropdown && (
                                  <div className="absolute top-full left-0 right-0 sm:right-auto sm:w-48 mt-1 bg-[#000000] rounded-lg shadow-lg border border-[#292d30] z-10">
                                    <div className="py-1">
                                      <button
                                        onClick={() => {
                                          triggerHapticFeedback();
                                          handleAddToCalendar('google');
                                          setShowCalendarDropdown(false);
                                        }}
                                        className="w-full px-4 py-2 text-left text-sm text-[#f0f0f0] hover:bg-[#0b0e14] flex items-center gap-3"
                                      >
                                        <div className="w-5 h-5 flex items-center justify-center">
                                          <svg viewBox="0 0 24 24" className="w-5 h-5">
                                            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                                            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                                            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                                            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                                          </svg>
                                        </div>
                                        Google Calendar
                                      </button>
                                      <button
                                        onClick={() => {
                                          triggerHapticFeedback();
                                          handleAddToCalendar('apple');
                                          setShowCalendarDropdown(false);
                                        }}
                                        className="w-full px-4 py-2 text-left text-sm text-[#f0f0f0] hover:bg-[#0b0e14] flex items-center gap-3"
                                      >
                                        <div className="w-5 h-5 flex items-center justify-center">
                                          <svg viewBox="0 0 24 24" className="w-5 h-5">
                                            <path fill="#000000" d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
                                          </svg>
                                        </div>
                                        Apple Calendar
                                      </button>
                                      <button
                                        onClick={() => {
                                          triggerHapticFeedback();
                                          handleAddToCalendar('outlook');
                                          setShowCalendarDropdown(false);
                                        }}
                                        className="w-full px-4 py-2 text-left text-sm text-[#f0f0f0] hover:bg-[#0b0e14] flex items-center gap-3"
                                      >
                                        <div className="w-5 h-5 flex items-center justify-center">
                                          <svg viewBox="0 0 512 512" className="w-5 h-5">
                                            <path fill="#0078D4" d="M512,267.91c0.03-4-2.04-7.73-5.45-9.82h-0.06l-0.21-0.12L328.86,152.95c-0.77-0.52-1.56-0.99-2.38-1.42 c-6.85-3.53-14.99-3.53-21.84,0c-0.82,0.43-1.62,0.9-2.38,1.42L124.84,257.96l-0.21,0.12c-5.42,3.37-7.08,10.5-3.71,15.92 c0.99,1.6,2.36,2.93,3.99,3.88L302.32,382.9c0.77,0.51,1.56,0.99,2.38,1.42c6.85,3.53,14.99,3.53,21.84,0 c0.82-0.43,1.61-0.9,2.38-1.42l177.41-105.02C509.88,275.82,512.04,272.01,512,267.91z" />
                                            <path fill="#0364B8" d="M145.53,197.79h116.43v106.72H145.53V197.79z M488.19,89.3V40.48c0.28-12.21-9.38-22.33-21.59-22.62H164.47 c-12.21,0.29-21.87,10.42-21.59,22.62V89.3l178.6,47.63L488.19,89.3z" />
                                            <path fill="#0078D4" d="M142.88,89.3h119.07v107.16H142.88V89.3z" />
                                            <path fill="#28A8EA" d="M381.02,89.3H261.95v107.16l119.07,107.16h107.16V196.47L381.02,89.3z" />
                                            <path fill="#0078D4" d="M261.95,196.47h119.07v107.16H261.95V196.47z" />
                                            <path fill="#0364B8" d="M261.95,303.63h119.07v107.16H261.95V303.63z" />
                                            <path fill="#14447D" d="M145.53,304.51h116.43v97.02H145.53V304.51z" />
                                            <path fill="#0078D4" d="M381.02,303.63h107.16v107.16H381.02V303.63z" />
                                            <path fill="#0078D4" d="M21.83,125.02h218.3c12.05,0,21.83,9.77,21.83,21.83v218.3c0,12.05-9.77,21.83-21.83,21.83H21.83 C9.77,386.98,0,377.2,0,365.15v-218.3C0,134.8,9.77,125.02,21.83,125.02z" />
                                            <path fill="#FFFFFF" d="M68.22,216.56c5.38-11.46,14.06-21.05,24.93-27.54c12.04-6.89,25.75-10.33,39.61-9.93 c12.85-0.28,25.53,2.98,36.66,9.42c10.46,6.24,18.89,15.38,24.25,26.31c5.85,12.05,8.76,25.31,8.5,38.7 c0.28,13.99-2.71,27.86-8.75,40.48c-5.49,11.33-14.19,20.79-25,27.23c-11.56,6.64-24.71,9.98-38.03,9.67 c-13.13,0.32-26.09-2.98-37.47-9.53c-10.55-6.25-19.08-15.4-24.58-26.36c-5.88-11.87-8.83-24.99-8.6-38.23 C59.5,242.91,62.4,229.16,68.22,216.56z M94.79,281.22c2.87,7.25,7.73,13.53,14.03,18.12c6.41,4.48,14.09,6.79,21.91,6.6 c8.33,0.33,16.54-2.06,23.39-6.81c6.22-4.58,10.95-10.88,13.62-18.12c2.99-8.09,4.46-16.66,4.35-25.28c0.09-8.7-1.29-17.36-4.1-25.6 c-2.48-7.44-7.06-14-13.19-18.88c-6.68-4.97-14.86-7.5-23.18-7.14c-7.99-0.21-15.84,2.12-22.42,6.66 c-6.4,4.61-11.36,10.95-14.29,18.28c-6.5,16.79-6.54,35.4-0.1,52.21L94.79,281.22z" />
                                            <path fill="#50D9FF" d="M381.02,89.3h107.16v107.16H381.02V89.3z" />
                                          </svg>
                                        </div>
                                        Outlook Calendar
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>

                              <Button
                                variant="outline"
                                size="sm"
                                className="flex items-center gap-2 bg-[#0b0e14] text-[#f0f0f0] border-[#292d30] w-full sm:w-auto justify-center"
                                onClick={() => { triggerHapticFeedback(); handleShareEvent(); }}
                              >
                                <Send className="w-4 h-4" />
                                Invite a Friend
                              </Button>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Cancellation Link */}
                      <div className="mt-4">
                        <div className="text-sm text-[#a1a4a5]">
                          No longer able to attend?{' '}
                          {eventData?.is_cancellable !== false ? (
                            <>
                              Notify the host by{' '}
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <button className="text-[#a1a4a5] hover:text-[#f0f0f0] underline font-medium">
                                    canceling your registration.
                                  </button>
                                </AlertDialogTrigger>
                                <AlertDialogContent className="fixed left-[50%] top-[50%] z-50 grid w-[95vw] max-w-sm translate-x-[-50%] translate-y-[-50%] gap-0 border bg-[#000000] border-[#292d30] p-0 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 rounded-xl overflow-hidden">
                                  <AlertDialogHeader className="pt-6 pb-3 border-b border-[#292d30] text-left">
                                    <AlertDialogTitle className="px-6 text-xl font-bold tracking-tight text-[#ffffff]">
                                      Cancel Registration
                                    </AlertDialogTitle>
                                  </AlertDialogHeader>
                                  <div className="px-6 py-4">
                                    <AlertDialogDescription asChild>
                                      <div className="text-[#a1a4a5] text-sm leading-relaxed">
                                        Are you sure you want to cancel your registration for <span className="font-semibold text-[#ffffff]">"{eventData?.title}"</span>?
                                        <div className="mt-1.5 font-medium text-[#a1a4a5]">
                                          This action cannot be undone and you will lose your spot at this event.
                                        </div>
                                        {Boolean(eventData?.ticket_price && Number(eventData.ticket_price) > 0) && (
                                          <>
                                            <br /><br />
                                            <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3 mt-3">
                                              <div className="flex items-start gap-2">
                                                <AlertTriangle className="w-4 h-4 text-yellow-600 dark:text-yellow-400 mt-0.5 flex-shrink-0" />
                                                <div className="text-sm text-yellow-800 dark:text-yellow-200">
                                                  <p className="font-medium mb-1">Payment Information</p>
                                                  <p className="text-xs">
                                                    Since this is a paid event (₹{eventData.ticket_price}), please contact the event host directly for refund arrangements.
                                                    Canceling your registration does not automatically process a refund.
                                                  </p>
                                                </div>
                                              </div>
                                            </div>
                                          </>
                                        )}
                                      </div>
                                    </AlertDialogDescription>
                                  </div>
                                  <AlertDialogFooter className="flex flex-col sm:flex-col gap-2 px-6 pb-6 mt-1 sm:space-x-0">
                                    <AlertDialogAction
                                      onClick={() => { triggerHapticWarning(); handleCancelRSVP(); }}
                                      className="w-full h-10 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border border-red-100 dark:border-red-900/30 hover:bg-red-600 dark:hover:bg-red-600 hover:text-white dark:hover:text-white font-medium shadow-sm transition-all duration-200"
                                    >
                                      Cancel Registration
                                    </AlertDialogAction>
                                    <AlertDialogCancel className="w-full h-10 rounded-xl bg-[#0b0e14] text-[#ffffff] hover:bg-[#292d30] border border-[#292d30] font-semibold transition-all duration-200">
                                      Keep Registration
                                    </AlertDialogCancel>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </>
                          ) : (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <button className="text-[#a1a4a5] hover:text-[#f0f0f0] underline font-medium">
                                  cancel your registration?
                                </button>
                              </AlertDialogTrigger>
                              <AlertDialogContent className="fixed left-[50%] top-[50%] z-50 grid w-[95vw] max-w-sm translate-x-[-50%] translate-y-[-50%] gap-0 border bg-[#000000] border-[#292d30] p-0 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 rounded-xl overflow-hidden">
                                <AlertDialogHeader className="pt-6 pb-3 border-b border-[#292d30] text-left">
                                  <AlertDialogTitle className="px-6 text-xl font-bold tracking-tight text-[#ffffff]">
                                    Registration cannot be cancelled
                                  </AlertDialogTitle>
                                </AlertDialogHeader>
                                <div className="px-6 py-4">
                                  <AlertDialogDescription asChild>
                                    <div className="text-[#a1a4a5] text-sm leading-relaxed">
                                      This event does not allow cancellation of registration.
                                      <div className="mt-1.5 font-medium text-[#a1a4a5]">
                                        If you can&apos;t attend, you may simply not show up—your registration will remain and no action is needed.
                                      </div>
                                    </div>
                                  </AlertDialogDescription>
                                </div>
                                <AlertDialogFooter className="flex flex-col sm:flex-col gap-2 px-6 pb-6 mt-1 sm:space-x-0">
                                  <AlertDialogCancel className="w-full h-10 rounded-xl bg-[#0b0e14] text-[#ffffff] hover:bg-[#292d30] border border-[#292d30] font-semibold transition-all duration-200">
                                    Okay, understood
                                  </AlertDialogCancel>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* About Event */}
                  <div className="mt-6">
                    <h3 className="font-semibold text-[#ffffff] mb-2">About Event</h3>
                    <ReadMore
                      text={eventData.description || 'No description available.'}
                      maxLength={300}
                    />
                  </div>

                  {/* Hosted By / Who's Going — glass cards that bloom over the
                      ambient background (Liquid Glass). */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
                    <div className="glass rounded-2xl p-5 lg:p-6">
                      <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#a1a4a5] mb-4">Hosted By</h4>
                      <div className="flex items-center gap-3">
                        <ProfileImage
                          avatarUrl={allHosts[0]?.profile?.avatar_url ?? hostData?.avatar_url}
                          fullName={allHosts[0]?.profile?.full_name ?? hostData?.full_name}
                          email={allHosts[0]?.profile?.email ?? hostData?.email}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div className="text-lg font-semibold text-[#ffffff] truncate">
                            {allHosts[0]?.profile?.full_name ?? hostData?.full_name ?? 'Event Host'}
                          </div>
                          <div className="text-sm text-[#a1a4a5]">
                            {allHosts.length > 1 ? `${allHosts.length} organizers` : 'Organizers of this event'}
                          </div>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => { triggerHapticFeedback(); setShowAttendeesDrawer(true); }}
                      className="glass glass-interactive rounded-2xl p-5 lg:p-6 text-left"
                    >
                      <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#a1a4a5] mb-4">Who's Going</h4>
                      {attendees.length > 0 ? (
                        <div className="flex items-center gap-3">
                          <div className="flex -space-x-2">
                            {attendees.slice(0, 5).map((a, i) => (
                              <ProfileImage
                                key={i}
                                avatarUrl={a?.avatar_url}
                                fullName={a?.full_name}
                                email={a?.email}
                                size="md"
                                showBorder
                                borderColor="border-2 border-[#0b0e14]"
                              />
                            ))}
                            {attendees.length > 5 && (
                              <div className="relative w-9 h-9 rounded-full bg-white/10 border-2 border-[#0b0e14] flex items-center justify-center">
                                <span className="text-[11px] font-semibold text-[#ffffff]">+{attendees.length - 5}</span>
                              </div>
                            )}
                          </div>
                          <span className="text-sm text-[#a1a4a5]">
                            {attendees.length} going{capacityInfo.hasCapacity ? ` · ${capacityInfo.remainingSeats} left` : ''}
                          </span>
                        </div>
                      ) : (
                        <p className="text-sm text-[#a1a4a5]">Be the first to join.</p>
                      )}
                    </button>
                  </div>

                  {/* Run-of-show timeline (renders nothing when the event has none) */}
                  <EventTimeline eventId={eventData.id} isLive={isEventLive()} />

                  {/* Event Category */}
                  {(eventData as any).category && (
                    <button
                      onClick={() => { triggerHapticFeedback(); navigate(`/category/${encodeURIComponent((eventData as any).category)}`); }}
                      className="w-full bg-[#0b0e14] rounded-lg p-3 border border-[#292d30] hover:bg-[#0b0e14] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        {(() => {
                          const IconComponent = getCategoryIcon((eventData as any).category);
                          return (
                            <div className="w-6 h-6 bg-[#0b0e14] rounded-md border border-[#292d30] flex items-center justify-center">
                              <IconComponent className="w-3 h-3 text-[#a1a4a5]" />
                            </div>
                          );
                        })()}
                        <span className="text-sm text-[#f0f0f0] font-medium">
                          {(eventData as any).category}
                        </span>
                        <ArrowRight className="w-3 h-3 text-[#a1a4a5] ml-auto" />
                      </div>
                    </button>
                  )}

                  {/* Location Details - For offline and hybrid events */}
                  {(!(eventData as any).is_virtual || (eventData as any).is_hybrid) && (
                    <div>
                      <h3 className="font-semibold text-[#ffffff] mb-2">Location</h3>
                      <div className="space-y-0.5">
                        <p className="font-medium text-[#ffffff]">{venueName}</p>
                        {addressRest && (
                          <p className="text-sm text-[#a1a4a5] leading-relaxed">{addressRest}</p>
                        )}
                      </div>

                      {/* Google Maps */}
                      <div className="mt-4 glass-raised overflow-hidden">
                        <div className="p-4">
                          <div className="w-full h-48 bg-[#0b0e14] rounded-lg overflow-hidden">
                            <iframe
                              src={`https://www.google.com/maps/embed/v1/place?key=${import.meta.env.VITE_GOOGLE_MAPS_API_KEY || 'AIzaSyBFw0Qbyq9zTFTd-tUY6dZWTgaQzuU17R8'}&q=${encodeURIComponent(eventData.location || '')}`}
                              width="100%"
                              height="100%"
                              style={{ border: 0 }}
                              allowFullScreen
                              loading="lazy"
                              referrerPolicy="no-referrer-when-downgrade"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Meeting Details - For online and hybrid events */}
                  {((eventData as any).is_virtual || (eventData as any).is_hybrid) && (
                    <div>
                      <h3 className="font-medium text-[#ffffff] mb-2">
                        {(eventData as any).is_hybrid ? "Online Meeting" : "Meeting Details"}
                      </h3>

                      {canSeeMeetingDetails() ? (
                        // Show meeting details to registered users within 1 hour of event
                        <div className="mt-4 glass-raised overflow-hidden">
                          <div className="p-4">
                            <div className="flex items-center justify-between">
                              <div>
                                <h4 className="font-medium text-[#ffffff]">Join Meeting</h4>
                                <p className="text-sm text-blue-600 dark:text-blue-400 mt-1">
                                  {(eventData as any).is_hybrid ? (eventData as any).online_link : eventData.location}
                                </p>
                              </div>
                              <a
                                href={((eventData as any).is_hybrid ? (eventData as any).online_link : eventData.location).startsWith('http') ? ((eventData as any).is_hybrid ? (eventData as any).online_link : eventData.location) : `https://${(eventData as any).is_hybrid ? (eventData as any).online_link : eventData.location}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
                              >
                                <Monitor className="w-4 h-4" />
                                Join Now
                              </a>
                            </div>
                          </div>
                        </div>
                      ) : isRSVPed ? (
                        // Show message for registered users who can't see details yet
                        <div className="mt-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 border border-blue-200 dark:border-blue-800">
                          <div className="flex items-center gap-3">
                            <Clock className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                            <div>
                              <h4 className="font-medium text-blue-900 dark:text-blue-100">Meeting details will be available soon</h4>
                              <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                                Meeting details will be visible 1 hour before the event starts.
                              </p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        // Show message for unregistered users
                        <div className="mt-4 bg-[#0b0e14] rounded-lg p-4 border border-[#292d30]">
                          <div className="flex items-center gap-3">
                            <User className="w-5 h-5 text-[#a1a4a5]" />
                            <div>
                              <h4 className="font-medium text-[#ffffff]">RSVP to see meeting details</h4>
                              <p className="text-sm text-[#a1a4a5] mt-1">
                                Meeting details will be available after you register for the event.
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* QR Code Modal */}
        {showQRCode && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-[#000000] rounded-lg p-4 w-80 mx-4">
              <div className="flex justify-between items-start mb-3">
                <h2 className="text-base font-bold text-[#ffffff]">{eventData.title}</h2>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => { triggerHapticFeedback(); setShowQRCode(false); }}
                  className="p-1 hover:bg-[#0b0e14] text-[#a1a4a5] hover:text-[#ffffff]"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>

              {/* QR Code */}
              <div className="flex justify-center mb-3">
                <QRCodeSVG
                  value={`${eventId}:${user?.email}`}
                  size={200}
                  level="H"
                  includeMargin={true}
                />
              </div>

              <div className="border-t border-[#292d30] pt-3">
                <div className="space-y-1">
                  <div>
                    <label className="text-xs font-medium text-[#a1a4a5]">Name</label>
                    <p className="text-sm text-[#ffffff]">{profileData?.full_name || user?.email || 'User'}</p>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#a1a4a5]">Email</label>
                    <p className="text-sm text-[#ffffff]">{user?.email}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Custom Fields Modal */}
        <CustomFieldsModal
          isOpen={showCustomFieldsModal}
          onClose={() => setShowCustomFieldsModal(false)}
          onSubmit={handleCustomFieldsSubmit}
          customFields={customFields}
          isLoading={isLoadingCustomFields}
        />

        {/* Notification Permission Prompt Modal */}
        {showNotificationPrompt && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-[#000000] rounded-lg p-6 w-[90vw] max-w-md mx-4">
              <div className="text-center">
                <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/20 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Bell className="w-8 h-8 text-blue-600 dark:text-blue-400" />
                </div>

                <h3 className="text-lg font-semibold text-[#ffffff] mb-2">
                  Never Miss Your Events!
                </h3>

                <p className="text-[#a1a4a5] mb-6 text-sm">
                  Enable notifications to get reminders about your upcoming events. We'll notify you 24 hours before, 1 hour before, and 15 minutes before each event starts.
                </p>

                <div className="flex flex-col sm:flex-row gap-3">
                  <Button
                    onClick={() => {
                      triggerHapticFeedback();
                      setShowNotificationPrompt(false);
                      navigate('/settings?tab=notifications');
                    }}
                    className="bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-2"
                  >
                    <Bell className="w-4 h-4" />
                    Enable Notifications
                  </Button>

                  <Button
                    onClick={() => { triggerHapticFeedback(); setShowNotificationPrompt(false); }}
                    variant="outline"
                    className="text-[#a1a4a5]"
                  >
                    Maybe Later
                  </Button>
                </div>

                <p className="text-xs text-[#a1a4a5] mt-3">
                  You can always change this later in Settings
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Ticket View Modal */}
        {showTicket && eventData && user && (
          <div className="fixed inset-0 z-50">
            {isPaidEvent && (paymentStatus === 'pending' || paymentStatus === 'rejected') ? (
              <div className="flex items-center justify-center min-h-screen bg-black bg-opacity-50">
                <div className="bg-[#000000] rounded-lg p-6 max-w-md mx-4">
                  <div className="text-center">
                    <XCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-[#ffffff] mb-2">
                      {paymentStatus === 'pending' ? 'Payment Pending' : 'Payment Rejected'}
                    </h3>
                    <p className="text-sm text-[#a1a4a5] mb-4">
                      {paymentStatus === 'pending'
                        ? 'Your payment is being verified. Please wait for host approval.'
                        : 'Your payment was rejected. Please contact the host for assistance.'
                      }
                    </p>
                    <Button onClick={() => { triggerHapticFeedback(); setShowTicket(false); }}>
                      Close
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <EventTicketView
                event={eventData}
                attendee={{
                  email: user.email,
                  name: profileData?.full_name || user.email
                }}
                onClose={() => setShowTicket(false)}
              />
            )}
          </div>
        )}

        {/* Contact Modal */}
        <ContactModal
          isOpen={showContactModal}
          onClose={() => setShowContactModal(false)}
          contactDetails={eventData?.contact_details || []}
          eventTitle={eventData?.title}
          hostEmail={hostData?.email}
          isMobile={isMobile}
        />

        {/* Report Event Modal */}
        <ReportEventModal
          isOpen={showReportModal}
          onClose={() => setShowReportModal(false)}
          eventId={eventId || ''}
          eventTitle={eventData?.title || ''}
        />

        {/* UPI Payment Modal */}
        <AnimatePresence>
          {showUPIPaymentModal && eventData && (
            <UPIPaymentModal
              isOpen={showUPIPaymentModal}
              onClose={closePaymentSheet}
              eventTitle={eventData.title}
              ticketPrice={eventData.ticket_price || 0}
              eventUpiId={eventData.upi_id}
              eventId={eventData.id}
              hostName={hostData?.full_name}
              paymentMethod={resolvedPaymentMethod}
              offlineInstructions={eventData.offline_instructions || "Please contact the host for payment details."}
              forceCustomFieldsOnly={forceCustomFieldsOnly}
              onPaymentComplete={handlePaymentComplete}
              onOfflinePaymentComplete={handleOfflinePaymentCompleteFromSheet}
              customFields={customFields}
              onCustomFieldsAndPaymentComplete={handleCustomFieldsAndPaymentComplete}
              onCustomFieldsOnlyComplete={handleCustomFieldsOnlyComplete}
              userId={user?.id}
              userName={profileData?.full_name || user?.email}
            />
          )}
        </AnimatePresence>

        {/* Offline Payment Modal */}
        {eventData && (
          <OfflinePaymentModal
            isOpen={showOfflinePaymentModal}
            onClose={() => setShowOfflinePaymentModal(false)}
            eventTitle={eventData.title}
            ticketPrice={eventData.ticket_price || 0}
            offlineInstructions={eventData.offline_instructions || "Please contact the host for payment details."}
            onPaymentComplete={handleOfflinePaymentComplete}
          />
        )}

        {/* Payment Choice Modal */}
        {eventData && (
          <PaymentChoiceModal
            isOpen={showPaymentChoiceModal}
            onClose={() => setShowPaymentChoiceModal(false)}
            eventTitle={eventData.title}
            ticketPrice={eventData.ticket_price || 0}
            onUPISelected={handleUPISelected}
            onOfflineSelected={handleOfflineSelected}
          />
        )}

        {/* Payment Verification Modal */}
        {eventData && (
          <PaymentVerificationModal
            isOpen={showPaymentVerificationModal}
            onClose={() => setShowPaymentVerificationModal(false)}
            eventId={eventData.id}
            eventTitle={eventData.title}
            onPaymentStatusChange={handlePaymentStatusChange}
          />
        )}

        {eventData && endingMessageContext && ((eventData as any).ending_message_enabled !== false) && (
          <EndingMessageDialog
            open={showEndingMessage}
            onOpenChange={setShowEndingMessage}
            title={
              (eventData as any).ending_message_title ||
              (endingMessageContext === 'paid'
                ? 'Payment Submitted'
                : 'Registration Successful')
            }
            body={
              (eventData as any).ending_message_body ||
              (endingMessageContext === 'paid'
                ? 'Your payment proof has been submitted. The host will verify it shortly. You will receive a confirmation email with your ticket once verified.'
                : 'You are now registered for this event. Check your email or notifications for event updates and reminders.')
            }
            buttonLabel={(eventData as any).ending_message_button_label || undefined}
            buttonUrl={(eventData as any).ending_message_button_url || undefined}
          />
        )}

        {/* Feedback Modal */}
        {eventData?.feedback_enabled && !hasSubmittedFeedback && (
          <FeedbackSubmitModal
            eventId={eventData.id}
            open={showFeedback}
            onClose={() => setShowFeedback(false)}
            onSubmitted={() => setHasSubmittedFeedback(true)}
          />
        )}

        {/* Attendees Modal — Drawer on mobile, Dialog on desktop */}
        {isMobile ? (
          <Drawer open={showAttendeesDrawer} onOpenChange={setShowAttendeesDrawer}>
            <DrawerContent
              overlayClassName="bg-black/20 backdrop-blur-sm"
              showHandle={false}
              className="px-4 pb-0 rounded-t-[32px] max-h-[85vh] flex flex-col bg-[#000000] border border-[#292d30] rounded-t-[16px] max-h-[85vh] flex flex-col"
            >
              <DrawerHeader className="px-0 pb-3 flex flex-row items-start justify-between border-b border-[#292d30] text-left">
                <div>
                  <DrawerTitle className="text-lg font-semibold text-[#ffffff]">
                    {attendees.length} Going
                  </DrawerTitle>
                  <DrawerDescription className="text-sm text-[#a1a4a5]">
                    People attending this event
                  </DrawerDescription>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowAttendeesDrawer(false)}
                  className="rounded-full h-8 w-8 bg-white/10 hover:bg-white/20 dark:bg-black/20 dark:hover:bg-black/40 text-[#a1a4a5] hover:text-[#ffffff]"
                >
                  <X className="w-4 h-4" />
                </Button>
              </DrawerHeader>
              {user ? (
                <div className="overflow-y-auto px-0 py-3 flex-1 pb-8 max-h-[440px]">
                  {attendees.length > 0 ? (
                    <div className="space-y-1">
                      {attendees.map((attendee, index) => (
                        <div
                          key={index}
                          className="flex items-center gap-3 py-2.5 px-1 rounded-lg bg-transparent transition-colors active:bg-transparent focus:bg-transparent focus:outline-none"
                          style={{ WebkitTapHighlightColor: "transparent" }}
                        >
                          <ProfileImage avatarUrl={attendee?.avatar_url} fullName={attendee?.full_name} email={attendee?.email} size="md" showBorder={false} />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-[#ffffff] truncate">{attendee?.full_name || 'Attendee'}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 text-center">
                      <Users className="w-10 h-10 text-[#6e727a] mb-3" />
                      <p className="text-sm text-[#a1a4a5]">No attendees yet</p>
                      <p className="text-xs text-[#a1a4a5] mt-1">Be the first to register!</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
                  <div className="w-14 h-14 rounded-full bg-[#000000] flex items-center justify-center mb-4">
                    <LogIn className="w-7 h-7 text-[#a1a4a5]" />
                  </div>
                  <p className="text-base font-medium text-[#ffffff] mb-1">Log in to view attendees</p>
                  <p className="text-sm text-[#a1a4a5] mb-5">Sign in to see who's attending this event.</p>
                  <Button onClick={() => { triggerHapticFeedback(); setShowAttendeesDrawer(false); navigate(`/auth?redirectTo=${encodeURIComponent(window.location.pathname)}`); }} className="bg-[#3b9eff] hover:bg-[#3b9eff]/90 text-[#000000] px-6">Log In</Button>
                </div>
              )}
            </DrawerContent>
          </Drawer>
        ) : (
          <Dialog open={showAttendeesDrawer} onOpenChange={setShowAttendeesDrawer}>
            <DialogContent
              overlayClassName="bg-black/20 backdrop-blur-sm"
              className="sm:max-w-md max-h-[85vh] flex flex-col p-0 rounded-[32px] overflow-hidden bg-[#000000] border border-[#292d30] rounded-[16px] flex flex-col p-0"
            >
              <DialogHeader className="border-b border-[#292d30] px-5 py-4 text-left">
                <DialogTitle className="text-lg font-semibold text-[#ffffff]">
                  {attendees.length} Going
                </DialogTitle>
                <DialogDescription className="text-sm text-[#a1a4a5]">
                  People attending this event
                </DialogDescription>
              </DialogHeader>
              {user ? (
                <div className="overflow-y-auto px-4 py-3 flex-1 pb-6 max-h-[440px]">
                  {attendees.length > 0 ? (
                    <div className="space-y-1">
                      {attendees.map((attendee, index) => (
                        <div
                          key={index}
                          className="flex items-center gap-3 py-2.5 px-2 rounded-lg bg-transparent transition-colors active:bg-transparent focus:bg-transparent focus:outline-none"
                          style={{ WebkitTapHighlightColor: "transparent" }}
                        >
                          <ProfileImage avatarUrl={attendee?.avatar_url} fullName={attendee?.full_name} email={attendee?.email} size="md" showBorder={false} />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-[#ffffff] truncate">{attendee?.full_name || 'Attendee'}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 text-center">
                      <Users className="w-10 h-10 text-[#6e727a] mb-3" />
                      <p className="text-sm text-[#a1a4a5]">No attendees yet</p>
                      <p className="text-xs text-[#a1a4a5] mt-1">Be the first to register!</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
                  <div className="w-14 h-14 rounded-full bg-[#000000] flex items-center justify-center mb-4">
                    <LogIn className="w-7 h-7 text-[#a1a4a5]" />
                  </div>
                  <p className="text-base font-medium text-[#ffffff] mb-1">Log in to view attendees</p>
                  <p className="text-sm text-[#a1a4a5] mb-5">Sign in to see who's attending this event.</p>
                  <Button onClick={() => { triggerHapticFeedback(); setShowAttendeesDrawer(false); navigate(`/auth?redirectTo=${encodeURIComponent(window.location.pathname)}`); }} className="bg-[#3b9eff] hover:bg-[#3b9eff]/90 text-[#000000] px-6">Log In</Button>
                </div>
              )}
            </DialogContent>
          </Dialog>
        )}

        {/* Resources modal — Drawer on mobile, Dialog on desktop */}
        {(() => {
          const resourcesModalBody = (
            <>
              {!user ? (
                <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
                  <div className="w-14 h-14 rounded-full bg-[#000000] flex items-center justify-center mb-4">
                    <LogIn className="w-7 h-7 text-[#a1a4a5]" />
                  </div>
                  <p className="text-base font-medium text-[#ffffff] mb-1">
                    Log in to view resources
                  </p>
                  <p className="text-sm text-[#a1a4a5] mb-5">
                    Sign in to access files shared by the host for this event.
                  </p>
                  <Button
                    onClick={() => { triggerHapticFeedback(); setShowResourcesModal(false); navigate(`/auth?redirectTo=${encodeURIComponent(window.location.pathname)}`); }}
                    className="bg-[#3b9eff] hover:bg-[#3b9eff]/90 text-[#000000] px-6"
                  >
                    Log In
                  </Button>
                </div>
              ) : isLoadingResources ? (
                <div className="space-y-2">
                  <Skeleton className="h-4 w-40 bg-[#0b0e14]" />
                  <Skeleton className="h-10 w-full rounded-lg bg-[#000000]" />
                  <Skeleton className="h-10 w-full rounded-lg bg-[#000000]" />
                </div>
              ) : resourcesError ? (
                <p className="text-sm text-red-600 dark:text-red-400">
                  {resourcesError}
                </p>
              ) : !resourceFiles.length ? (
                <p className="text-sm text-[#a1a4a5]">
                  No resources have been shared for this event yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {resourceFiles.map((file) => {
                    const isLocked = getEffectiveResourceVisibility(file) === 'registered' && !isRSVPed;
                    const cardContent = (
                      <>
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex items-center justify-center w-10">
                            <img
                              src={getResourceIconSrc(file.name)}
                              alt=""
                              className="w-8 h-8"
                              loading="lazy"
                            />
                          </span>
                          <span className="truncate text-blue-700 dark:text-blue-200">
                            {file.displayName || getResourceDisplayName(file.name)}
                          </span>
                        </div>
                        <div className="ml-3 flex items-center gap-2 text-xs text-[#a1a4a5]">
                          {file.size > 0 && (
                            <span>
                              {(file.size / 1024 / 1024 >= 0.1
                                ? (file.size / 1024 / 1024).toFixed(1)
                                : (file.size / 1024).toFixed(0)
                              )}{' '}
                              {file.size / 1024 / 1024 >= 0.1 ? 'MB' : 'KB'}
                            </span>
                          )}
                        </div>
                      </>
                    );
                    if (isLocked) {
                      return (
                        <div
                          key={file.key}
                          className="relative flex items-center justify-between p-3 text-sm rounded-lg bg-blue-50/90 dark:bg-blue-950/40 border border-blue-100/80 dark:border-blue-900/70 overflow-hidden"
                        >
                          <div className="blur-sm select-none pointer-events-none flex-1 min-w-0 flex items-center justify-between">
                            {cardContent}
                          </div>
                          <div className="absolute inset-0 flex items-center justify-center bg-black/40 dark:bg-black/50 rounded-lg">
                            <span className="text-xs font-medium text-white drop-shadow-sm bg-blue-600/90 dark:bg-blue-700/90 px-3 py-1.5 rounded-full">
                              Registered only
                            </span>
                          </div>
                        </div>
                      );
                    }
                    return (
                      <a
                        key={file.key}
                        href={file.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between p-3 text-sm rounded-lg bg-blue-50/90 dark:bg-blue-950/40 border border-blue-100/80 dark:border-blue-900/70 hover:bg-blue-100 dark:hover:bg-blue-950 transition-colors"
                      >
                        {cardContent}
                      </a>
                    );
                  })}
                </div>
              )}
            </>
          );

          return isMobile ? (
            <Drawer open={showResourcesModal} onOpenChange={setShowResourcesModal}>
              <DrawerContent
                overlayClassName="bg-black/20 backdrop-blur-sm"
                showHandle={false}
                className="px-4 pb-0 rounded-t-[32px] max-h-[85vh] flex flex-col bg-[#000000] border border-[#292d30] rounded-t-[16px] max-h-[85vh] flex flex-col"
              >
                <DrawerHeader className="px-0 pb-3 flex flex-row items-start justify-between border-b border-[#292d30] text-left">
                  <div>
                    <DrawerTitle className="text-lg font-semibold text-[#ffffff]">
                      Event Resources
                    </DrawerTitle>
                    <DrawerDescription className="text-sm text-[#a1a4a5]">
                      All files shared by the host for this event.
                    </DrawerDescription>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setShowResourcesModal(false)}
                    className="rounded-full h-8 w-8 bg-white/10 hover:bg-white/20 dark:bg-black/20 dark:hover:bg-black/40 text-[#a1a4a5] hover:text-[#ffffff]"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </DrawerHeader>
                <div className="overflow-y-auto px-0 pt-3 pb-10 flex-1">
                  {resourcesModalBody}
                </div>
              </DrawerContent>
            </Drawer>
          ) : (
            <Dialog open={showResourcesModal} onOpenChange={setShowResourcesModal}>
              <DialogContent
                overlayClassName="bg-black/20 backdrop-blur-sm"
                className="sm:max-w-lg max-h-[85vh] flex flex-col p-0 rounded-[32px] overflow-hidden bg-[#000000] border border-[#292d30] rounded-[16px] flex flex-col p-0"
              >
                <DialogHeader className="border-b border-[#292d30] px-5 py-4 text-left">
                  <DialogTitle className="text-lg font-semibold text-[#ffffff]">
                    Event Resources
                  </DialogTitle>
                  <DialogDescription className="text-sm text-[#a1a4a5]">
                    All files shared by the host for this event.
                  </DialogDescription>
                </DialogHeader>
                <div className="overflow-y-auto px-5 pt-3 pb-10 flex-1">
                  {resourcesModalBody}
                </div>
              </DialogContent>
            </Dialog>
          );
        })()}
      </motion.div>



      {/* AI Sidebar */}
      <AnimatePresence>
        {isAISidebarOpen && (
          <>
            {/* Backdrop for closing */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAISidebarOpen(false)}
              className={cn(
                "fixed inset-0 z-[65] cursor-pointer",
                isMobile ? "bg-black/10 backdrop-blur-[2px]" : "bg-transparent"
              )}
            />

            {/* AI Assistant Sidebar / Bottom Sheet */}
            <motion.div
              initial={isMobile ? { y: "100%", x: 0 } : { x: "100%", y: 0 }}
              animate={isMobile ? { y: 0, x: 0 } : { x: 0, y: 0 }}
              exit={isMobile ? { y: "100%", x: 0 } : { x: "100%", y: 0 }}
              transition={{ type: "spring", damping: 32, stiffness: 350 }}
              className={cn(
                "fixed bg-[#000000] border border-[#292d30] z-[70] flex flex-col font-inter overflow-hidden",
                isMobile
                  ? "bottom-0 left-0 right-0 h-[75vh] rounded-t-[32px] border-t w-full"
                  : "top-[60px] right-3 bottom-3 w-[clamp(400px,32vw,500px)] rounded-[28px] border shadow-2xl"
              )}
            >

              {/* Sidebar Header */}
              <div className={cn(
                "relative p-4 border-b border-[#292d30] flex items-center justify-between transition-all",
                isMobile ? "bg-[#000000]" : "bg-[#000000]"
              )}>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#0b0e14] flex items-center justify-center border border-[#292d30] overflow-hidden">
                    <img src="/assets/images/branding/icon-192x192.png" alt="Nexus Logo" className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold tracking-tight text-[#ffffff]">
                      Nexus AI
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <div className="w-1.5 h-1.5 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.4)] animate-pulse" />
                      <p className="text-[10px] font-bold text-[#a1a4a5] uppercase tracking-widest">Assistant</p>
                    </div>
                  </div>
                </div>
                <TooltipProvider delayDuration={300}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setIsAISidebarOpen(false)}
                        className="rounded-full w-9 h-9 hover:bg-[#0b0e14] text-[#a1a4a5] hover:text-[#ffffff] transition-colors"
                      >
                        <X className="w-5 h-5" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="left" className="z-[80] font-inter">
                      <p className="text-xs font-medium">Close Assistant</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>

              {/* Sidebar Content (Scrollable) with Gradient Edge Masks */}
              <div className="flex-1 relative overflow-hidden">
                {/* Top Fade Mask */}
                <div className="absolute top-0 left-0 right-0 h-8 bg-gradient-to-b from-[#0b0e14] from-[#0b0e14] to-transparent z-10 pointer-events-none opacity-80" />

                <div className="h-full overflow-y-auto p-5 py-8 space-y-8 no-scrollbar scroll-smooth">
                  {/* AI Welcome Message (Always shows if no chat exists) */}
                  {aiMessages.length === 0 && (
                    <div className="flex items-start gap-4">
                      <div className="relative p-4 rounded-2xl bg-[#0b0e14] border border-[#292d30]">
                        <p className="text-sm text-[#f0f0f0] leading-relaxed font-normal">
                          Hello! I'm the assistant for <span className="font-semibold text-[#ffffff] underline decoration-[#292d30] underline-offset-4">{eventData?.title}</span>.
                          I can provide insights on the schedule, venue details, or assist with any event-specific inquiries.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Chat Messages */}
                  <div className="space-y-5">
                    {aiMessages.map((msg, idx) => (
                      <div
                        key={idx}
                        className={cn(
                          "flex items-end gap-2",
                          msg.role === 'user' ? "flex-row-reverse" : ""
                        )}
                      >
                        {/* Chat Avatars */}
                        <div className="flex-shrink-0 mb-1">
                          {msg.role === 'user' ? (
                            <div className="w-6 h-6 rounded-full overflow-hidden border border-[#292d30]">
                              <ProfileImage
                                avatarUrl={profileData?.avatar_url}
                                fullName={profileData?.full_name}
                                email={profileData?.email}
                                size="sm"
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ) : (
                        <div className="w-6 h-6 rounded-full bg-[#0b0e14] flex items-center justify-center border border-[#292d30] overflow-hidden">
                              <img src="/assets/images/branding/icon-192x192.png" alt="Nexus Logo" className="w-full h-full object-cover" />
                            </div>
                          )}
                        </div>

                        <div className={cn(
                          "max-w-[80%] p-3 px-4 rounded-2xl text-[13px] leading-relaxed shadow-sm transition-all",
                          msg.role === 'user'
                            ? "bg-[#3b9eff] text-[#000000] rounded-br-none font-medium"
                            : "bg-[#0b0e14] border border-[#292d30] text-[#f0f0f0] rounded-bl-none"
                        )}>
                          {msg.role === 'assistant' ? (
                            <div className="prose prose-xs dark:prose-invert prose-p:leading-relaxed prose-pre:bg-black/5 dark:prose-pre:bg-white/5 prose-pre:p-2 prose-pre:rounded-lg max-w-none font-normal">
                              {msg.isStreaming ? (
                                <TypewriterMarkdown
                                  content={msg.content}
                                  onTick={() => {
                                    if (chatEndRef.current) {
                                      chatEndRef.current.scrollIntoView({ behavior: 'auto' });
                                    }
                                  }}
                                  onComplete={() => {
                                    setAiMessages(prev =>
                                      prev.map((m, i) => i === idx ? { ...m, isStreaming: false } : m)
                                    );
                                    if (chatEndRef.current) {
                                      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
                                    }
                                  }}
                                />
                              ) : (
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                  {msg.content}
                                </ReactMarkdown>
                              )}
                            </div>
                          ) : (
                            msg.content
                          )}
                        </div>
                      </div>
                    ))}

                    {isAiLoading && (
                      <div className="flex items-end gap-2 px-1">
                        <div className="w-6 h-6 rounded-full bg-white dark:bg-white flex items-center justify-center border border-[#292d30] overflow-hidden p-0">
                          <img src="/assets/images/branding/icon-192x192.png" alt="Nexus Logo" className="w-full h-full object-cover opacity-60 animate-pulse" />
                        </div>
                        <div className="bg-[#0b0e14] border border-[#292d30] p-3 rounded-2xl rounded-bl-none flex gap-1 items-center">
                          <div className="w-1 h-1 rounded-full bg-[#a1a4a5] [animation-delay:-0.3s]" />
                          <div className="w-1 h-1 rounded-full bg-[#a1a4a5] [animation-delay:-0.15s]" />
                          <div className="w-1 h-1 rounded-full bg-[#a1a4a5]" />
                        </div>
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  {/* Minimal Quick Actions (Only shows if no chat and has credits) */}
                  {aiMessages.length === 0 && (remainingCredits === null || remainingCredits >= 5) && (
                    <div className="space-y-3 pt-4">
                      <p className="text-[11px] font-bold text-[#a1a4a5] uppercase tracking-[0.2em] px-1">Suggested</p>
                      <div className="grid gap-2">
                        {["Full schedule?", "Venue location?", "Event rules?"].map((q, i) => (
                          <button
                            key={i}
                            onClick={() => handleSendMessage(q)}
                            className="w-full text-left p-3.5 text-[13px] rounded-xl border border-[#292d30] bg-[#000000] hover:bg-[#0b0e14] text-[#a1a4a5] hover:text-[#ffffff] transition-all flex items-center justify-between group"
                          >
                            {q}
                            <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-all transform translate-x-1 group-hover:translate-x-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Bottom Fade Mask */}
                <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-[#0b0e14] from-[#0b0e14] via-[#0b0e14]/80 to-transparent z-10 pointer-events-none" />
              </div>

              {/* Sidebar Input Area */}
              <div className="p-5 bg-white dark:bg-[#000000] border-t border-[#292d30]">
                {remainingCredits === null || remainingCredits >= 5 ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendMessage();
                    }}
                    className="relative flex items-center gap-2 bg-[#0b0e14] border border-[#292d30] rounded-[6px] pl-4 pr-1.5 py-1.5 focus-within:border-[#9281f7] transition-all"
                  >
                    <input
                      type="text"
                      value={aiInputValue}
                      onChange={(e) => setAiInputValue(e.target.value)}
                      placeholder="Message assistant..."
                      className="flex-1 bg-transparent border-none text-[13px] outline-none text-[#ffffff] placeholder:text-[#a1a4a5] font-normal py-1"
                    />
                    <button
                      type="submit"
                      disabled={!aiInputValue.trim() || isAiLoading}
                      className={cn(
                        "transition-all duration-300 w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0",
                        aiInputValue.trim() && !isAiLoading
                          ? "bg-[#3b9eff] text-[#000000] scale-100 rotate-0"
                          : "text-[#6e727a] scale-90 opacity-20"
                      )}
                    >
                      <ArrowUp className="w-4 h-4 stroke-[3]" />
                    </button>
                  </form>
                ) : null}
                {remainingCredits !== null && remainingCredits < 5 && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="mt-4 p-3 rounded-2xl bg-[#0b0e14] border border-[#292d30] flex flex-col items-center justify-center gap-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <CircleOff className="w-3.5 h-3.5 text-red-500/80" />
                      <p className="text-[11px] text-[#a1a4a5] font-bold uppercase tracking-widest">
                        Usage limit reached
                      </p>
                    </div>
                    {nextRefreshLabel && (
                      <p className="text-[10px] text-[#a1a4a5] font-semibold uppercase tracking-widest">
                        Refreshes {nextRefreshLabel}
                      </p>
                    )}
                  </motion.div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ─── Sticky mobile action bar — the conversion CTA lives on the bottom
             edge on phones, glass over the scrolling content, safe-area aware.
             Replaces the app tab bar on this focused page. ─── */}
      {eventData && (
        <motion.div
          className="md:hidden fixed inset-x-0 bottom-0 z-40 glass-raised !rounded-b-none !rounded-t-[24px] px-4 pt-3"
          style={{ paddingBottom: "max(env(safe-area-inset-bottom, 0px), 14px)" }}
          initial={{ y: 96 }}
          animate={{ y: 0 }}
          transition={{ type: "spring", bounce: 0.18, duration: 0.35 }}
        >
          <div className="flex items-center gap-3">
            {isRSVPed || registrationStep === "registered" ? (
              <>
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <CheckCircle weight="fill" className="h-6 w-6 shrink-0 text-[#3ad389]" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold leading-tight text-white">You&rsquo;re going</p>
                    <p className="truncate text-xs text-[#a1a4a5]">Your ticket is ready</p>
                  </div>
                </div>
                <motion.button
                  onClick={() => { triggerHapticFeedback(); navigate(`/ticket/${eventData.id}`); }}
                  whileTap={{ scale: 0.96 }}
                  transition={{ type: "spring", bounce: 0, duration: 0.22 }}
                  className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#3b9eff] px-5 py-3 text-sm font-semibold text-black touch-manipulation"
                >
                  <Ticket weight="fill" className="h-4 w-4" /> View ticket
                </motion.button>
              </>
            ) : (
              <>
                <div className="min-w-0 flex-1">
                  <p className="text-lg font-bold leading-none text-white">
                    {isPaidEvent && eventData.ticket_price && Number(eventData.ticket_price) > 0
                      ? `₹${eventData.ticket_price}`
                      : "Free"}
                  </p>
                  <p className="mt-1 truncate text-xs text-[#a1a4a5]">
                    {isPaidEvent && eventData.ticket_price ? "per ticket" : "No ticket cost"}
                  </p>
                </div>
                <motion.button
                  onClick={() => { triggerHapticFeedback(); handleShareEvent(); }}
                  aria-label="Share event"
                  whileTap={{ scale: 0.9 }}
                  transition={{ type: "spring", bounce: 0, duration: 0.22 }}
                  className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-[#292d30] text-[#f0f0f0] touch-manipulation"
                >
                  <Share2 className="h-5 w-5" />
                </motion.button>
                <motion.button
                  onClick={handleRSVP}
                  disabled={!eventData}
                  whileTap={{ scale: 0.96 }}
                  transition={{ type: "spring", bounce: 0, duration: 0.22 }}
                  className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#3b9eff] px-6 py-3.5 text-sm font-semibold text-black touch-manipulation disabled:opacity-50"
                >
                  {isPaidEvent && eventData.ticket_price ? "Register" : "Join free"}
                </motion.button>
              </>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default EventDetails; 
