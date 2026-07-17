import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerFooter, DrawerDescription } from "@/components/ui/drawer";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/components/ui/use-toast";
import { MapPin, Calendar as CalendarIcon, Clock, Camera, Users, Ticket, TicketX, SlidersHorizontal, ArrowLeft, Sparkles, X } from "lucide-react";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { User as UserType } from "@supabase/supabase-js";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import LocationPicker from "@/components/LocationPicker";
import { useHaptics } from "@/hooks/useHaptics";
import { CustomFieldsManager } from "@/components/CustomFieldsManager";
import { ContactDetailsManager } from "@/components/ContactDetailsManager";
import { validateImageForUpload, optimizeImageForUpload } from "@/utils/nsfwDetection";
import { getStoragePublicUrl } from "@/utils/supabaseUrl";
import { Skeleton } from "@/components/ui/skeleton";
import RichTextEditor from "@/components/RichTextEditor";
import { Loader } from "@/components/ui/loader";
import FeedbackFormBuilderModal from "@/components/FeedbackFormBuilderModal";
import { Info } from "lucide-react";
import { normalizeSlug, validateSlug } from "@/utils/eventSlug";

const CreateEvent = () => {
  const [user, setUser] = useState<UserType | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isValidatingImage, setIsValidatingImage] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [titleFontSize, setTitleFontSize] = useState("text-4xl lg:text-5xl");
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();

  // Nexus context: when creating an event under a Nexus, its id arrives as ?nexus_id=<uuid>.
  // When present, the event inherits gates from the Nexus, so the per-event visibility gate UI is hidden.
  const nexusId = searchParams.get("nexus_id");

  // Edit mode state
  const [isEditMode, setIsEditMode] = useState(false);
  const [eventId, setEventId] = useState<string | null>(null);
  const [existingEvent, setExistingEvent] = useState<any>(null);
  const [isLoadingEvent, setIsLoadingEvent] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Date and Time States
  const [startDate, setStartDate] = useState<Date>();
  const [endDate, setEndDate] = useState<Date>();
  const [startTime, setStartTime] = useState("08:30");
  const [endTime, setEndTime] = useState("09:30");

  // Event Type States
  const [eventType, setEventType] = useState<"offline" | "online" | "hybrid">("offline");
  const [location, setLocation] = useState("");
  const [onlineLink, setOnlineLink] = useState("");
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [isLimitedCapacity, setIsLimitedCapacity] = useState(false);
  const [isPaidTickets, setIsPaidTickets] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"upi" | "offline" | "both">("upi");

  // Category state
  const [selectedCategory, setSelectedCategory] = useState("");

  // Custom URL slug (optional) - e.g. nxsevents.in/event/codedebuuging
  const [eventSlug, setEventSlug] = useState("");

  const haptics = useHaptics();

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    maxAttendees: "",
    ticketPrice: "0",
    upiId: "",
    offlineInstructions: "",
    endingMessageTitle: "",
    endingMessageBody: "",
    endingMessageButtonLabel: "",
    endingMessageButtonUrl: "",
    image: null as File | null,
  });

  const [endingMessageEnabled, setEndingMessageEnabled] = useState(false);
  const [endingMessageButtonEnabled, setEndingMessageButtonEnabled] = useState(false);

  const formatTime12h = (time: string | undefined) => {
    if (!time) return "";
    const [h, m] = time.split(":").map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return time;
    const period = h >= 12 ? "PM" : "AM";
    const hour12 = ((h + 11) % 12) + 1;
    const paddedMin = m.toString().padStart(2, "0");
    return `${hour12}:${paddedMin} ${period}`;
  };

  // Form persistence key
  const FORM_PERSISTENCE_KEY = 'createEventFormData';

  // Save form data to localStorage
  const saveFormData = () => {
    try {
      const dataToSave = {
        // Basic form data (excluding File objects which can't be serialized)
        title: formData.title,
        description: formData.description,
        maxAttendees: formData.maxAttendees,
        ticketPrice: formData.ticketPrice,
        upiId: formData.upiId,
        offlineInstructions: formData.offlineInstructions,
        endingMessageTitle: formData.endingMessageTitle,
        endingMessageBody: formData.endingMessageBody,
        endingMessageButtonLabel: formData.endingMessageButtonLabel,
        endingMessageButtonUrl: formData.endingMessageButtonUrl,
        endingMessageEnabled,
        endingMessageButtonEnabled,
        // Other form states
        eventType,
        location,
        onlineLink,
        isLimitedCapacity,
        isPaidTickets,
        paymentMethod,
        selectedCategory,
        isPublic,
        isCancellable,
        feedbackEnabled,
        feedbackFormData,
        restrictedSuffix,
        eventSlug,
        startDate: startDate?.toISOString(),
        endDate: endDate?.toISOString(),
        startTime,
        endTime,
        // Image preview URL (if exists)
        imagePreview
      };
      localStorage.setItem(FORM_PERSISTENCE_KEY, JSON.stringify(dataToSave));
    } catch (error) {
      console.warn('Failed to save form data to localStorage:', error);
    }
  };

  // Load form data from localStorage
  const loadFormData = () => {
    try {
      const savedData = localStorage.getItem(FORM_PERSISTENCE_KEY);
      if (savedData) {
        const parsed = JSON.parse(savedData);

        // Restore form data
        setFormData(prev => ({
          ...prev,
          title: parsed.title || "",
          description: parsed.description || "",
          maxAttendees: parsed.maxAttendees || "",
          ticketPrice: parsed.ticketPrice || "0",
          upiId: parsed.upiId || "",
          offlineInstructions: parsed.offlineInstructions || "",
          endingMessageTitle: parsed.endingMessageTitle || "",
          endingMessageBody: parsed.endingMessageBody || "",
          endingMessageButtonLabel: parsed.endingMessageButtonLabel || "",
          endingMessageButtonUrl: parsed.endingMessageButtonUrl || "",
        }));

        // Restore other states
        if (parsed.eventType) setEventType(parsed.eventType);
        if (parsed.eventSlug) setEventSlug(parsed.eventSlug);
        if (parsed.location) setLocation(parsed.location);
        if (parsed.onlineLink) setOnlineLink(parsed.onlineLink);
        if (typeof parsed.isLimitedCapacity === 'boolean') setIsLimitedCapacity(parsed.isLimitedCapacity);
        if (typeof parsed.isPaidTickets === 'boolean') setIsPaidTickets(parsed.isPaidTickets);
        if (parsed.paymentMethod) setPaymentMethod(parsed.paymentMethod);
        if (parsed.selectedCategory) setSelectedCategory(parsed.selectedCategory);
        if (typeof parsed.isPublic === 'boolean') setIsPublic(parsed.isPublic);
        if (typeof parsed.isCancellable === 'boolean') setIsCancellable(parsed.isCancellable);
        if (typeof parsed.feedbackEnabled === 'boolean') setFeedbackEnabled(parsed.feedbackEnabled);
        if (parsed.feedbackFormData) setFeedbackFormData(parsed.feedbackFormData);
        if (parsed.restrictedSuffix) setRestrictedSuffix(parsed.restrictedSuffix);
        if (parsed.startDate) setStartDate(new Date(parsed.startDate));
        if (parsed.endDate) setEndDate(new Date(parsed.endDate));
        if (parsed.startTime) setStartTime(parsed.startTime);
        if (parsed.endTime) setEndTime(parsed.endTime);
        if (parsed.imagePreview) setImagePreview(parsed.imagePreview);
        if (typeof parsed.endingMessageEnabled === 'boolean') setEndingMessageEnabled(parsed.endingMessageEnabled);
        if (typeof parsed.endingMessageButtonEnabled === 'boolean') setEndingMessageButtonEnabled(parsed.endingMessageButtonEnabled);
      }
    } catch (error) {
      console.warn('Failed to load form data from localStorage:', error);
    }
  };

  // Clear saved form data
  const clearFormData = () => {
    try {
      localStorage.removeItem(FORM_PERSISTENCE_KEY);
    } catch (error) {
      console.warn('Failed to clear form data from localStorage:', error);
    }
  };

  const [isPublic, setIsPublic] = useState(true);
  const [isCancellable, setIsCancellable] = useState(true);
  const [feedbackEnabled, setFeedbackEnabled] = useState(false);
  const FEEDBACK_FEATURE_ENABLED = false as const;
  const [showFeedbackBuilder, setShowFeedbackBuilder] = useState(false);
  const [feedbackFormData, setFeedbackFormData] = useState<{
    title: string;
    questions: Array<{
      id: string;
      question_text: string;
      question_type: 'text' | 'mcq' | 'checkbox';
      options: string[];
      required: boolean;
      optionsText?: string;
    }>;
  }>({
    title: 'Event Feedback',
    questions: []
  });
  // Registration restriction for private events
  const [restrictedSuffix, setRestrictedSuffix] = useState<string>("");

  // Category options (alphabetically ordered)
  const categories = [
    "Arts and Culture",
    "Business",
    "Education",
    "Entertainment",
    "Family and Kids",
    "Food and Drink",
    "Hobbies and Interest",
    "Lifestyle and Fashion",
    "Social Gatherings",
    "Sports and Recreation",
    "Technology",
    "Travel"
  ];

  // Custom fields state
  const [customFields, setCustomFields] = useState<Array<{
    id?: string;
    field_title: string;
    field_type: 'text' | 'email' | 'phone' | 'number' | 'textarea' | 'select' | 'multiple_choice' | 'regex';
    is_required: boolean;
    field_options?: string[];
    display_order: number;
    placeholder?: string;
    field_info?: string;
    regex_pattern?: string;
    regex_error_message?: string;
  }>>([]);

  // Contact details state
  const [contactDetails, setContactDetails] = useState<Array<{
    id: string;
    type: 'whatsapp' | 'email' | 'phone';
    value: string;
    label?: string;
  }>>([]);

  // Description modal state
  const [isDescriptionModalOpen, setIsDescriptionModalOpen] = useState(false);
  const [isGeneratingDescription, setIsGeneratingDescription] = useState(false);
  const [isBriefDescriptionModalOpen, setIsBriefDescriptionModalOpen] = useState(false);
  const [briefDescription, setBriefDescription] = useState("");

  // Real-time validation for date/time combinations
  const [dateTimeError, setDateTimeError] = useState<string | null>(null);

  // Accordion section state
  const [openSection, setOpenSection] = useState<string>("category");
  const [highlightedSection, setHighlightedSection] = useState<string | null>(null);

  useEffect(() => {
    if (startDate && endDate && startTime && endTime) {
      if (!validateDateTimeRange(startDate, startTime, endDate, endTime)) {
        setDateTimeError("End date and time must be after start date and time");
      } else {
        setDateTimeError(null);
      }
    } else {
      setDateTimeError(null);
    }
  }, [startDate, endDate, startTime, endTime]);

  // Auto-adjust title font size based on content
  useEffect(() => {
    if (titleRef.current) {
      const textarea = titleRef.current;
      // Keep text size consistent - no dynamic resizing
      setTitleFontSize("text-4xl lg:text-5xl");
    }
  }, [formData.title]);

  // Auto-adjust textarea height
  useEffect(() => {
    if (titleRef.current) {
      const textarea = titleRef.current;
      textarea.style.height = 'auto';
      textarea.style.height = textarea.scrollHeight + 'px';
    }
  }, [formData.title, titleFontSize]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setUser(session?.user ?? null);
      }
    );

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

  // Check for edit mode from URL parameters
  useEffect(() => {
    const editParam = searchParams.get('edit');
    if (editParam) {
      setIsEditMode(true);
      setEventId(editParam);
    }
  }, []);

  // Fetch existing event data when in edit mode
  useEffect(() => {
    const fetchExistingEvent = async () => {
      if (!isEditMode || !eventId || !user) return;

      setIsLoadingEvent(true);
      try {
        // First, fetch the event data without creator restriction
        const { data, error } = await supabase
          .from('events')
          .select('*')
          .eq('id', eventId)
          .single();

        if (error) {
          console.error('Error fetching event:', error);
          toast({
            title: "Error loading event",
            description: "Could not load event data. Event may not exist.",
            variant: "destructive",
          });
          navigate("/explore");
          return;
        }

        if (!data) {
          toast({
            title: "Event not found",
            description: "The event you're trying to edit could not be found.",
            variant: "destructive",
          });
          navigate("/explore");
          return;
        }

        // Check if user has permission to edit this event
        const isCreator = data.creator_id === user.id;
        let isAuthorizedHost = false;

        if (!isCreator) {
          // Check if user is a host with edit permissions
          try {
            const { data: hostData, error: hostError } = await (supabase as any)
              .from('event_hosts')
              .select('permissions')
              .eq('event_id', eventId)
              .eq('user_id', user.id)
              .single();

            if (!hostError && hostData) {
              // Check if the host has can_edit permission
              isAuthorizedHost = hostData.permissions?.can_edit === true;
            }
          } catch (hostError) {
            console.error('Error checking host permissions:', hostError);
          }
        }

        // If user is neither creator nor authorized host, deny access
        if (!isCreator && !isAuthorizedHost) {
          toast({
            title: "Access Denied",
            description: "You don't have permission to edit this event. Only the event creator and hosts with edit permissions can modify this event.",
            variant: "destructive",
          });
          navigate("/explore");
          return;
        }

        // User has permission, proceed with loading event data
        setExistingEvent(data);

        // Load existing custom fields
        try {
          const { data: customFieldsData, error: customFieldsError } = await (supabase as any)
            .from('event_custom_fields')
            .select('*')
            .eq('event_id', eventId)
            .order('display_order');

          if (!customFieldsError && customFieldsData) {
            setCustomFields(customFieldsData);
          }
        } catch (customFieldsError) {
          console.error('Error loading custom fields:', customFieldsError);
        }

        // Pre-fill form data
        setFormData({
          title: data.title || "",
          description: data.description || "",
          maxAttendees: data.capacity?.toString() || "",
          ticketPrice: data.ticket_price?.toString() || "0",
          upiId: data.upi_id || "",
          offlineInstructions: (data as any).offline_instructions || "",
          endingMessageTitle: (data as any).ending_message_title || "",
          endingMessageBody: (data as any).ending_message_body || "",
          endingMessageButtonLabel: (data as any).ending_message_button_label || "",
          endingMessageButtonUrl: (data as any).ending_message_button_url || "",
          image: null,
        });

        setEndingMessageEnabled(!!(data as any).ending_message_enabled);
        setEndingMessageButtonEnabled(!!(data as any).ending_message_button_enabled);

        // Pre-fill dates
        if (data.start_date) {
          setStartDate(new Date(data.start_date));
          // Extract time from start_date
          const startDateTime = new Date(data.start_date);
          const startTimeString = startDateTime.toTimeString().slice(0, 5);
          setStartTime(startTimeString);
        }
        if (data.end_date) {
          setEndDate(new Date(data.end_date));
          // Extract time from end_date
          const endDateTime = new Date(data.end_date);
          const endTimeString = endDateTime.toTimeString().slice(0, 5);
          setEndTime(endTimeString);
        }

        // Pre-fill event type and location
        if ((data as any).is_hybrid) {
          setEventType("hybrid");
          // Parse location field for hybrid events (format: "location | online_link")
          const locationParts = data.location?.split(' | ') || [];
          if (locationParts.length >= 2) {
            setLocation(locationParts[0] || "");
            setOnlineLink(locationParts[1] || "");
          } else {
            setLocation(data.location || "");
            setOnlineLink((data as any).online_link || "");
          }
        } else if (data.is_virtual) {
          setEventType("online");
          setOnlineLink(data.location || "");
        } else {
          setEventType("offline");
          setLocation(data.location || "");
        }

        // Pre-fill capacity settings
        setIsLimitedCapacity(!!data.capacity);

        // Pre-fill paid tickets setting
        setIsPaidTickets(!!data.ticket_price && data.ticket_price > 0);

        // Pre-fill payment method
        if (data.payment_method) {
          setPaymentMethod(data.payment_method as "upi" | "offline" | "both");
        }

        // Pre-fill custom slug from existing event
        if ((data as any).slug) setEventSlug((data as any).slug);

        // Pre-fill feedback toggle from existing event
        if (typeof (data as any).feedback_enabled !== 'undefined') {
          setFeedbackEnabled(!!(data as any).feedback_enabled);
        }

        // Load existing feedback form data if enabled
        if ((data as any).feedback_enabled && (data as any).feedback_form_id) {
          try {
            // Load feedback form
            const { data: formData, error: formError } = await (supabase as any)
              .from('feedback_forms')
              .select('id, title')
              .eq('id', (data as any).feedback_form_id)
              .single();

            if (!formError && formData) {
              // Load feedback questions
              const { data: questionsData, error: questionsError } = await (supabase as any)
                .from('feedback_questions')
                .select('id, question_text, question_type, options, required, display_order')
                .eq('form_id', formData.id)
                .order('display_order');

              if (!questionsError && questionsData) {
                setFeedbackFormData({
                  title: formData.title || 'Event Feedback',
                  questions: questionsData.map((q: any) => ({
                    id: q.id,
                    question_text: q.question_text,
                    question_type: q.question_type,
                    options: q.options || [],
                    required: q.required,
                    display_order: q.display_order
                  }))
                });
              }
            }
          } catch (feedbackError) {
            console.error('Error loading feedback form:', feedbackError);
          }
        }

        // Pre-fill visibility setting
        setIsPublic(data.is_public !== false); // Default to true if not explicitly set

        // Pre-fill allow cancellation setting (from DB; default true if not set)
        setIsCancellable((data as any).is_cancellable !== false);

        // Pre-fill restricted email suffix if present
        if ((data as any).restricted_email_suffix) {
          setRestrictedSuffix((data as any).restricted_email_suffix as string);
        }

        // Pre-fill category
        setSelectedCategory((data as any).category || "");

        // Pre-fill contact details
        if (data.contact_details && Array.isArray(data.contact_details)) {
          setContactDetails(data.contact_details);
        }

        // Pre-fill image
        if (data.image_url) {
          // Ensure the image URL is a complete public URL
          const imageUrl = data.image_url.startsWith('http')
            ? data.image_url
            : getStoragePublicUrl('event-images', data.image_url);
          setImagePreview(imageUrl);
        }
      } catch (error) {
        console.error('Error fetching event:', error);
        toast({
          title: "Error loading event",
          description: "Could not load event data.",
          variant: "destructive",
        });
        navigate("/explore");
      } finally {
        setIsLoadingEvent(false);
      }
    };

    fetchExistingEvent();
  }, [isEditMode, eventId, user, navigate, toast]);

  // Load form data from localStorage on component mount (only for new events)
  useEffect(() => {
    if (!isEditMode && !isLoadingEvent) {
      loadFormData();
    }
  }, [isEditMode, isLoadingEvent]);

  // Save form data to localStorage whenever form data changes (debounced)
  useEffect(() => {
    if (!isEditMode) {
      const timeoutId = setTimeout(() => {
        saveFormData();
      }, 500); // Debounce saves by 500ms

      return () => clearTimeout(timeoutId);
    }
  }, [
    formData, eventType, location, onlineLink, isLimitedCapacity, isPaidTickets,
    paymentMethod, selectedCategory, isPublic, feedbackEnabled, feedbackFormData,
    restrictedSuffix, startDate, endDate, startTime, endTime, imagePreview, isEditMode
  ]);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const previousPreview = imagePreview;
      const previousImage = formData.image;
      const newPreviewUrl = URL.createObjectURL(file);

      setImagePreview(newPreviewUrl);
      setIsValidatingImage(true);

      try {
        const validation = await validateImageForUpload(file);

        if (!validation.isValid) {
          toast({
            title: "Image validation failed",
            description: validation.error,
            variant: "destructive",
          });
          setImagePreview(previousPreview);
          setFormData((prev) => ({ ...prev, image: previousImage }));
          URL.revokeObjectURL(newPreviewUrl);
          e.target.value = '';
          return;
        }

        if (validation.nsfwResult && !validation.nsfwResult.isNSFW) {
          toast({
            title: "Image validated",
            description: 'Image passed content check',
          });
        }

        let optimizedFile = file;
        const fileSizeMB = file.size / 1024 / 1024;

        if (fileSizeMB > 5) {
          try {
            optimizedFile = await optimizeImageForUpload(file, 10);
            if (optimizedFile !== file) {
              toast({
                title: "Image optimized",
                description: `Image optimized for upload (${fileSizeMB.toFixed(1)}MB → ${(optimizedFile.size / 1024 / 1024).toFixed(1)}MB)`,
              });
            }
          } catch (optimizationError) {
            // Continue with original file
          }
        }

        URL.revokeObjectURL(newPreviewUrl);
        setFormData((prev) => ({ ...prev, image: optimizedFile }));
        setImagePreview(URL.createObjectURL(optimizedFile));
      } catch (error) {
        console.error('Image validation error:', error);
        toast({
          title: "Image validation error",
          description: "Failed to validate image. Please try again.",
          variant: "destructive",
        });
        setImagePreview(previousPreview);
        setFormData((prev) => ({ ...prev, image: previousImage }));
        URL.revokeObjectURL(newPreviewUrl);
        e.target.value = '';
      } finally {
        setIsValidatingImage(false);
      }
    }
  };

  // Helper function to combine date and time into ISO string
  const combineDateAndTime = (date: Date | undefined, time: string): string | undefined => {
    if (!date) return undefined;

    const [hours, minutes] = time.split(':').map(Number);
    const combinedDate = new Date(date);
    combinedDate.setHours(hours, minutes, 0, 0);

    return combinedDate.toISOString();
  };

  // Helper function to validate date and time combinations
  const validateDateTimeRange = (startDate: Date | undefined, startTime: string, endDate: Date | undefined, endTime: string): boolean => {
    if (!startDate || !endDate) return false;

    const startDateTime = combineDateAndTime(startDate, startTime);
    const endDateTime = combineDateAndTime(endDate, endTime);

    if (!startDateTime || !endDateTime) return false;

    return new Date(endDateTime) > new Date(startDateTime);
  };

  const generateDescription = async () => {
    // Open custom modal for brief description
    haptics.tap();
    setIsBriefDescriptionModalOpen(true);
  };

  const handleGenerateWithBriefDescription = async () => {
    if (!briefDescription.trim()) {
      toast({
        title: "Brief Description Required",
        description: "Please provide a brief description to generate a detailed one.",
        variant: "destructive",
      });
      return;
    }

    setIsGeneratingDescription(true);

    try {
      const prompt = `
Please create an inviting description for an event based on this brief description: "${briefDescription}"

Please create an inviting description that:
- Is approximately 60-100 words total
- Can be structured in 2 short paragraphs
- Uses warm, welcoming, and exciting language
- Creates anticipation and excitement
- Highlights what makes this event special and unique
- Includes a clear call-to-action or invitation
- Uses engaging adjectives and action words
- Makes attendees feel they can't miss this event
- Can include basic HTML formatting like <strong> for emphasis and <em> for italics
- Do NOT include any meeting links, URLs, or technical details about joining the event

Generate an inviting, two-paragraph description with optional rich text formatting:`;

      // Use server-side AI generation via Netlify function
      const functionUrl = import.meta.env.DEV
        ? 'http://localhost:8888/.netlify/functions/generate-description'
        : '/.netlify/functions/generate-description';

      const response = await fetch(functionUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt
        })
      });

      if (!response.ok) {
        throw new Error('Failed to generate description');
      }

      const data = await response.json();
      const generatedDescription = data.generatedText;

      // Trigger success haptic early for responsiveness
      haptics.success();

      // Update the form data with the generated description
      setFormData(prev => ({
        ...prev,
        description: generatedDescription
      }));

      toast({
        title: "Description Generated",
        description: "AI has generated a compelling description for your event! Please review and edit as needed - AI content may contain inaccuracies.",
      });



      // Close the brief description modal after successful generation
      setIsBriefDescriptionModalOpen(false);

    } catch (error) {
      console.error('Error generating description:', error);
      toast({
        title: "Generation Failed",
        description: "Failed to generate description. Please try again or write it manually.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingDescription(false);
    }
  };

  const flashSectionError = (section: string) => {
    haptics.error();
    setOpenSection(section);
    setHighlightedSection(section);
    setTimeout(() => {
      setHighlightedSection((current) => (current === section ? null : current));
    }, 900);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isValidatingImage) {
      toast({
        title: "Image still validating",
        description: "Please wait for the image scan to finish before saving.",
        variant: "destructive",
      });
      return;
    }

    // Validation checks
    if (!formData.title.trim()) {
      toast({
        title: "Missing event title",
        description: "Please enter a title for your event. This field is required.",
        variant: "destructive",
      });
      return;
    }

    if (!startDate || !endDate) {
      flashSectionError("schedule");
      toast({
        title: "Missing dates",
        description: "Please select both start and end dates for your event.",
        variant: "destructive",
      });
      return;
    }

    // Validate that end date is not before start date
    if (!validateDateTimeRange(startDate, startTime, endDate, endTime)) {
      flashSectionError("schedule");
      toast({
        title: "Invalid date range",
        description: "End date and time must be after start date and time.",
        variant: "destructive",
      });
      return;
    }

    // Only require image for new events, not for editing
    if (!isEditMode && !formData.image && !imagePreview) {
      toast({
        title: "Missing image",
        description: "Please add an image for your event.",
        variant: "destructive",
      });
      return;
    }

    if (!formData.description.trim()) {
      flashSectionError("details");
      toast({
        title: "Missing description",
        description: "Please provide a description for your event.",
        variant: "destructive",
      });
      return;
    }

    if (eventType === "offline" && !location.trim()) {
      flashSectionError("schedule");
      toast({
        title: "Missing location",
        description: "Please enter a location for your offline event.",
        variant: "destructive",
      });
      return;
    }

    if (eventType === "online" && !onlineLink.trim()) {
      flashSectionError("schedule");
      toast({
        title: "Missing meeting link",
        description: "Please enter a meeting link for your online event.",
        variant: "destructive",
      });
      return;
    }

    if (eventType === "hybrid" && (!location.trim() || !onlineLink.trim())) {
      flashSectionError("schedule");
      toast({
        title: "Missing information",
        description: "Please enter both location and meeting link for your hybrid event.",
        variant: "destructive",
      });
      return;
    }

    if (!selectedCategory) {
      flashSectionError("category");
      toast({
        title: "Missing category",
        description: "Please select a category for your event.",
        variant: "destructive",
      });
      return;
    }

    if (isLimitedCapacity) {
      const parsed = parseInt(formData.maxAttendees ?? "", 10);
      if ((formData.maxAttendees ?? "").trim() === "" || Number.isNaN(parsed) || parsed <= 0) {
        flashSectionError("options");
        toast({
          title: "Invalid maximum attendees",
          description: "Please enter a valid number (1 or more) for maximum attendees when using limited capacity.",
          variant: "destructive",
        });
        return;
      }
    }

    if (contactDetails.length === 0) {
      flashSectionError("details");
      toast({
        title: "Missing contact details",
        description: "Please add at least one contact method for attendees to reach you.",
        variant: "destructive",
      });
      return;
    }

    // Validate UPI ID for paid events with UPI payment method
    if (isPaidTickets && (paymentMethod === "upi" || paymentMethod === "both") && (!formData.upiId || !formData.upiId.trim())) {
      flashSectionError("options");
      toast({
        title: "Missing UPI ID",
        description: "Please enter a UPI ID for payment collection. This is required for paid events with UPI payment method.",
        variant: "destructive",
      });
      return;
    }

    // Validate UPI ID format if provided
    if (isPaidTickets && (paymentMethod === "upi" || paymentMethod === "both") && formData.upiId && formData.upiId.trim()) {
      const upiRegex = /^[a-zA-Z0-9._-]+@[a-zA-Z]{3,}$/;
      if (!upiRegex.test(formData.upiId.trim())) {
        flashSectionError("options");
        toast({
          title: "Invalid UPI ID",
          description: "Please enter a valid UPI ID format (e.g., username@bank)",
          variant: "destructive",
        });
        return;
      }
    }

    if (endingMessageEnabled) {
      if (!formData.endingMessageTitle.trim()) {
        flashSectionError("settings");
        toast({
          title: "Missing completion message title",
          description: "Please enter a title for the completion message or disable it.",
          variant: "destructive",
        });
        return;
      }
    }

    if (endingMessageEnabled && endingMessageButtonEnabled) {
      if (!formData.endingMessageButtonLabel.trim()) {
        flashSectionError("settings");
        toast({
          title: "Missing button label",
          description: "Please enter a label for the completion message button or disable it.",
          variant: "destructive",
        });
        return;
      }
      if (!formData.endingMessageButtonUrl.trim()) {
        flashSectionError("settings");
        toast({
          title: "Missing button link",
          description: "Please enter a URL for the completion message button or disable it.",
          variant: "destructive",
        });
        return;
      }
    }

    // Validate custom slug if provided
    if (eventSlug.trim()) {
      const normalized = normalizeSlug(eventSlug);
      const validation = validateSlug(normalized);
      if (!validation.valid) {
        flashSectionError("settings");
        toast({
          title: "Invalid custom URL",
          description: validation.error,
          variant: "destructive",
        });
        return;
      }
      // Check uniqueness (exclude current event when editing)
      const { data: existing } = await supabase
        .from('events')
        .select('id')
        .eq('slug', normalized)
        .maybeSingle();
      if (existing && (!isEditMode || existing.id !== eventId)) {
        flashSectionError("settings");
        toast({
          title: "Custom URL taken",
          description: `"${normalized}" is already used. Please choose another.`,
          variant: "destructive",
        });
        return;
      }
    }

    setIsLoading(true);

    try {
      // Handle image upload
      let imageUrl = existingEvent?.image_url || "";
      if (formData.image) {
        try {
          const fileExt = formData.image.name.split('.').pop();
          const fileName = `${Math.random()}.${fileExt}`;
          const { data, error } = await supabase.storage
            .from('event-images')
            .upload(fileName, formData.image);

          if (error) {
            // Continue without image upload
          } else {
            // Generate the full public URL
            imageUrl = getStoragePublicUrl('event-images', fileName);
          }
        } catch (storageError) {
          // Continue without image upload
        }
      }

      const normalizeSuffix = (s: string | undefined) => {
        if (!s) return null;
        const trimmed = s.trim();
        if (!trimmed) return null;
        return trimmed.startsWith('@') ? trimmed : `@${trimmed}`;
      };

      const trimmedEndingTitle = formData.endingMessageTitle.trim();
      const trimmedEndingBody = formData.endingMessageBody.trim();
      const trimmedButtonLabel = formData.endingMessageButtonLabel.trim();
      const trimmedButtonUrl = formData.endingMessageButtonUrl.trim();

      const eventData = {
        title: formData.title,
        description: formData.description,
        location: eventType === "offline" ? location : eventType === "online" ? onlineLink : `${location} | ${onlineLink}`,
        online_link: eventType === "hybrid" ? onlineLink : null,
        capacity: parseInt(formData.maxAttendees) || null,
        ticket_price: isPaidTickets ? parseFloat(formData.ticketPrice) || 0 : 0,
        upi_id: isPaidTickets && (paymentMethod === "upi" || paymentMethod === "both") ? formData.upiId : null,
        payment_method: isPaidTickets ? paymentMethod : "upi",
        offline_instructions: isPaidTickets && (paymentMethod === "offline" || paymentMethod === "both") ? formData.offlineInstructions : null,
        payment_verification_required: isPaidTickets,
        image_url: imageUrl,
        start_date: combineDateAndTime(startDate, startTime),
        end_date: combineDateAndTime(endDate, endTime),
        is_virtual: eventType === "online" || eventType === "hybrid",
        is_hybrid: eventType === "hybrid",
        is_free: !isPaidTickets,
        is_public: isPublic,
        is_cancellable: isCancellable,
        category: selectedCategory,
        restricted_email_suffix: !isPublic ? normalizeSuffix(restrictedSuffix) : null,
        contact_details: contactDetails.length > 0 ? contactDetails : null,
        ending_message_title:
          endingMessageEnabled && trimmedEndingTitle ? trimmedEndingTitle : null,
        ending_message_body:
          endingMessageEnabled && trimmedEndingBody ? trimmedEndingBody : null,
        ending_message_button_label:
          endingMessageEnabled && endingMessageButtonEnabled && trimmedButtonLabel
            ? trimmedButtonLabel
            : null,
        ending_message_button_url:
          endingMessageEnabled && endingMessageButtonEnabled && trimmedButtonUrl
            ? trimmedButtonUrl
            : null,
        ending_message_enabled: endingMessageEnabled,
        ending_message_button_enabled: endingMessageEnabled && endingMessageButtonEnabled,
        slug: eventSlug.trim() ? normalizeSlug(eventSlug) : null,
      };

      let error;
      let createdEventId: string | null = null;

      if (isEditMode && eventId) {
        // Update existing event - allow both creator and authorized hosts
        const { error: updateError } = await supabase
          .from('events')
          .update(eventData)
          .eq('id', eventId);
        error = updateError;
        createdEventId = eventId;
      } else {
        // Create new event
        const { data: createdEvent, error: createError } = await supabase
          .from('events')
          .insert({
            ...eventData,
            creator_id: user?.id,
            // Persist Nexus context when creating under a Nexus (?nexus_id=<uuid>).
            ...(nexusId ? { nexus_id: nexusId } : {}),
          })
          .select('id')
          .single();
        error = createError;
        createdEventId = createdEvent?.id || null;
      }

      if (error) throw error;

      // Save custom fields (edit mode must also handle deletions when list becomes empty)
      if (createdEventId) {
        try {
          // CRITICAL FIX: Use upsert pattern instead of delete-and-recreate
          // This prevents CASCADE DELETE of user responses

          if (isEditMode) {
            // Get existing custom field IDs
            const { data: existingFields } = await (supabase as any)
              .from('event_custom_fields')
              .select('id')
              .eq('event_id', createdEventId);

            const existingFieldIds = new Set((existingFields || []).map((f: any) => f.id));
            const currentFieldIds = new Set(customFields.filter(f => f.id).map(f => f.id));

            // Update or insert each field
            for (let index = 0; index < customFields.length; index++) {
              const field = customFields[index];
              const fieldData = {
                event_id: createdEventId,
                field_title: field.field_title,
                field_type: field.field_type,
                is_required: field.is_required,
                field_options: field.field_options,
                display_order: index,
                placeholder: field.placeholder?.trim() || null,
                field_info: field.field_info?.trim() || null,
                regex_pattern: field.regex_pattern?.trim() || null,
                regex_error_message: field.regex_error_message?.trim() || null
              };

              if (field.id && existingFieldIds.has(field.id)) {
                // Update existing field (preserves field_id, preserves responses)
                await (supabase as any)
                  .from('event_custom_fields')
                  .update(fieldData)
                  .eq('id', field.id);
              } else {
                // Insert new field
                await (supabase as any)
                  .from('event_custom_fields')
                  .insert(fieldData);
              }
            }

            // Delete only fields that were removed (not in current list)
            const fieldsToDelete = Array.from(existingFieldIds).filter((id: string) => !currentFieldIds.has(id));
            if (fieldsToDelete.length > 0) {
              await (supabase as any)
                .from('event_custom_fields')
                .delete()
                .in('id', fieldsToDelete);
            }
          } else if (customFields.length > 0) {
            // For new events, just insert all fields
            const customFieldsData = customFields.map((field, index) => ({
              event_id: createdEventId,
              field_title: field.field_title,
              field_type: field.field_type,
              is_required: field.is_required,
              field_options: field.field_options,
              display_order: index,
              placeholder: field.placeholder?.trim() || null,
              field_info: field.field_info?.trim() || null,
              regex_pattern: field.regex_pattern?.trim() || null,
              regex_error_message: field.regex_error_message?.trim() || null
            }));

            const { error: customFieldsError } = await (supabase as any)
              .from('event_custom_fields')
              .insert(customFieldsData);

            if (customFieldsError) {
              console.error('Error saving custom fields:', customFieldsError);
              // Don't throw error here, just log it
            }
          }
        } catch (customFieldsError) {
          console.error('Error saving custom fields:', customFieldsError);
          // Don't throw error here, just log it
        }
      }

      // Handle feedback form (create, update, or disable) - disabled while feature is under development
      if (createdEventId && FEEDBACK_FEATURE_ENABLED) {
        if (feedbackEnabled) {
          // Validate feedback form data
          if (!feedbackFormData.title.trim()) {
            toast({
              title: "Feedback form incomplete",
              description: "Please enter a title for the feedback form.",
              variant: "destructive",
            });
            return;
          }

          if (feedbackFormData.questions.length === 0) {
            toast({
              title: "Feedback form incomplete",
              description: "Please add at least one question to the feedback form or disable feedback collection.",
              variant: "destructive",
            });
            return;
          }

          // Validate that all questions have text
          const validQuestions = feedbackFormData.questions.filter(q => q.question_text.trim() !== '');
          if (validQuestions.length === 0) {
            toast({
              title: "Feedback form incomplete",
              description: "Please add question text for at least one question.",
              variant: "destructive",
            });
            return;
          }

          // Validate MCQ and checkbox questions have options
          const questionsWithOptions = validQuestions.map(q => {
            if (q.question_type === 'mcq' || q.question_type === 'checkbox') {
              if (!q.options || q.options.length === 0) {
                toast({
                  title: "Feedback form incomplete",
                  description: `Please add at least one option for the question: "${q.question_text}"`,
                  variant: "destructive",
                });
                return null;
              }
            }
            return q;
          }).filter(Boolean);

          if (questionsWithOptions.length === 0) {
            return; // Stop if validation failed
          }
          try {
            let formId = null;

            if (isEditMode && existingEvent?.feedback_form_id) {
              // Update existing feedback form
              const { data: updateFormData, error: updateFormError } = await (supabase as any)
                .from('feedback_forms')
                .update({
                  title: feedbackFormData.title || 'Event Feedback'
                })
                .eq('id', existingEvent.feedback_form_id)
                .select('id')
                .single();

              if (updateFormError) {
                console.error('Error updating feedback form:', updateFormError);
              } else {
                formId = updateFormData.id;

                // Delete existing questions and insert new ones
                await (supabase as any)
                  .from('feedback_questions')
                  .delete()
                  .eq('form_id', formId);
              }
            } else {
              // Create new feedback form
              const { data: formData, error: formError } = await (supabase as any)
                .from('feedback_forms')
                .insert({
                  event_id: createdEventId,
                  title: feedbackFormData.title || 'Event Feedback',
                  created_by: user.id
                })
                .select('id')
                .single();

              if (formError) {
                console.error('Error creating feedback form:', formError);
              } else {
                formId = formData.id;
              }
            }

            if (formId) {
              // Insert feedback questions
              const questionsData = questionsWithOptions.map((question, index) => ({
                form_id: formId,
                question_text: question.question_text,
                question_type: question.question_type,
                options: question.options,
                required: question.required,
                display_order: index
              }));

              const { error: questionsError } = await (supabase as any)
                .from('feedback_questions')
                .insert(questionsData);

              if (questionsError) {
                console.error('Error saving feedback questions:', questionsError);
              }

              // Update event with feedback form ID
              const { error: eventUpdateError } = await supabase
                .from('events')
                .update({
                  feedback_enabled: true,
                  feedback_form_id: formId
                })
                .eq('id', createdEventId);

              if (eventUpdateError) {
                console.error('Error updating event with feedback form ID:', eventUpdateError);
              }
            }
          } catch (feedbackError) {
            console.error('Error saving feedback form:', feedbackError);
          }
        } else {
          // Disable feedback - remove existing feedback form if it exists
          if (isEditMode && existingEvent?.feedback_form_id) {
            try {
              // Delete existing questions first
              await (supabase as any)
                .from('feedback_questions')
                .delete()
                .eq('form_id', existingEvent.feedback_form_id);

              // Delete the form
              await (supabase as any)
                .from('feedback_forms')
                .delete()
                .eq('id', existingEvent.feedback_form_id);
            } catch (deleteError) {
              console.error('Error removing feedback form:', deleteError);
            }
          }

          // Update event to disable feedback
          const { error: eventUpdateError } = await supabase
            .from('events')
            .update({
              feedback_enabled: false,
              feedback_form_id: null
            })
            .eq('id', createdEventId);

          if (eventUpdateError) {
            console.error('Error updating event to disable feedback:', eventUpdateError);
          }
        }
      }

      haptics.success();
      toast({
        title: isEditMode ? "Event updated successfully!" : "Event created successfully!",
        description: imageUrl ? `Your event has been ${isEditMode ? 'updated' : 'published'} with image.` : `Your event has been ${isEditMode ? 'updated' : 'published'} (image upload skipped).`,
      });

      // Clear saved form data after successful creation
      if (!isEditMode) {
        clearFormData();
      }

      // Redirect to event details if editing, otherwise to event page (use slug when available)
      if (isEditMode && eventId) {
        const tail = eventSlug.trim() ? normalizeSlug(eventSlug) : eventId;
        navigate(`/event/${tail}`);
      } else if (createdEventId) {
        const tail = eventSlug.trim() ? normalizeSlug(eventSlug) : createdEventId;
        navigate(`/event/${tail}`);
      } else {
        navigate("/explore");
      }
    } catch (error: any) {
      toast({
        title: isEditMode ? "Error updating event" : "Error creating event",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (!user) return null;

  // Show loading state while fetching event data in edit mode
  if (isEditMode && isLoadingEvent) {
    return (
      <div className="min-h-screen w-full bg-white dark:bg-black relative">
        {/* Morning Haze */}
        <div
          className="fixed inset-0 z-0"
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
          className="fixed inset-0 z-0 dark:block hidden"
          style={{
            backgroundImage: `
              radial-gradient(circle at 50% 100%, rgba(70, 85, 110, 0.5) 0%, transparent 60%),
              radial-gradient(circle at 50% 100%, rgba(99, 102, 241, 0.4) 0%, transparent 70%),
              radial-gradient(circle at 50% 100%, rgba(181, 184, 208, 0.3) 0%, transparent 80%)
            `,
          }}
        />
        {/* Header is now rendered globally in App.tsx */}
        <div className="pt-safe lg:pt-safe-lg pb-6 lg:pb-8 relative z-10">
          <div className="max-w-6xl mx-auto px-4 lg:px-6 xl:px-8">
            <div className="max-w-4xl mx-auto">
              <div className="space-y-6">
                {/* Page Title Skeleton */}
                <div className="space-y-2">
                  <Skeleton className="h-8 w-48" />
                  <Skeleton className="h-4 w-96" />
                </div>

                {/* Event Header Skeleton */}
                <div className="flex flex-col md:flex-row md:items-start gap-4 md:gap-6">
                  {/* Event Image Skeleton */}
                  <div className="w-full md:w-80 h-32 md:h-48 bg-gray-100 dark:bg-gray-800 rounded-2xl">
                    <Skeleton className="w-full h-full" />
                  </div>

                  {/* Event Title Skeleton */}
                  <div className="flex-1 space-y-4">
                    <div className="space-y-2">
                      <Skeleton className="h-6 w-32" />
                      <Skeleton className="h-12 w-full" />
                    </div>
                    <div className="space-y-2">
                      <Skeleton className="h-6 w-24" />
                      <Skeleton className="h-10 w-full" />
                    </div>
                  </div>
                </div>

                {/* Form Sections Skeleton */}
                <div className="space-y-6">
                  {[1, 2, 3, 4].map((section) => (
                    <div key={section} className="bg-white/30 dark:bg-gray-800/30 backdrop-blur-md rounded-2xl p-3 lg:p-4 shadow-sm border border-gray-100/20 dark:border-gray-700/20">
                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          <Skeleton className="w-6 h-6 rounded-lg" />
                          <Skeleton className="h-5 w-32" />
                        </div>
                        <div className="space-y-2">
                          <Skeleton className="h-10 w-full" />
                          <Skeleton className="h-10 w-full" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-white dark:bg-black relative">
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

      <div className="pt-safe lg:pt-safe-lg pb-6 lg:pb-8 relative z-10">
        <div className="max-w-6xl mx-auto px-8 lg:px-16 xl:px-24">
          <div className="max-w-3xl mx-auto">
            {/* Back button - edit mode */}
            {isEditMode && (
              <div className="mb-4">
                <button
                  className="flex items-center gap-1 text-gray-600 dark:text-gray-400"
                  onClick={() => { haptics.tap(); navigate(`/event/${eventId}/manage`); }}
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Manage Event
                </button>
              </div>
            )}

            {/* Page Title */}
            <div className="mb-3 lg:mb-5">
              <h1 className="text-xl lg:text-3xl font-bold text-gray-900 dark:text-gray-100 mb-1.5">
                {isEditMode ? "Edit Event" : "Create Event"}
              </h1>
              <p className="text-sm lg:text-base text-gray-600 dark:text-gray-400">
                {isEditMode
                  ? "Update your event details and make changes as needed."
                  : "Share your event with the world and connect with attendees."
                }
              </p>
            </div>

            {/* ═══ EVENT IMAGE + TITLE (always visible) ═══ */}
            <div className="mb-3 lg:mb-6 flex flex-col md:flex-row md:items-start gap-3 md:gap-6">
              <div className={`w-full md:w-80 h-48 md:h-48 bg-gray-100 dark:bg-gray-800 rounded-2xl relative overflow-hidden group cursor-pointer shadow-lg md:flex-shrink-0 border-2 border-dashed ${(formData.image || imagePreview) ? 'border-gray-300 dark:border-gray-600' : 'border-red-300 dark:border-red-600'} hover:border-blue-400 dark:hover:border-blue-500 transition-colors`}>
                {imagePreview ? (
                  <>
                    <img src={imagePreview} alt="Event" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.nextElementSibling?.classList.remove('hidden'); }} />
                    {isValidatingImage ? (
                      <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-end overflow-hidden z-20 pointer-events-none">
                        {/* Scanning line */}
                        <div
                          className="absolute left-0 right-0 top-0 h-1 rounded-full animate-[image-scan-line_2s_ease-in-out_infinite]"
                          style={{
                            background: 'linear-gradient(90deg, transparent 0%, rgba(96, 165, 250, 0.3) 20%, rgba(147, 197, 253, 0.9) 50%, rgba(96, 165, 250, 0.3) 80%, transparent 100%)',
                            boxShadow: '0 0 20px rgba(147, 197, 253, 0.6), 0 0 40px rgba(96, 165, 250, 0.3)',
                          }}
                          aria-hidden
                        />
                        {/* Corner brackets */}
                        <div className="absolute inset-3 border border-white/20 rounded-lg" aria-hidden />
                        <div className="absolute top-4 left-4 w-6 h-6 border-l-2 border-t-2 border-blue-400/80 rounded-tl" aria-hidden />
                        <div className="absolute top-4 right-4 w-6 h-6 border-r-2 border-t-2 border-blue-400/80 rounded-tr" aria-hidden />
                        <div className="absolute bottom-3 left-4 w-6 h-6 border-l-2 border-b-2 border-blue-400/80 rounded-bl" aria-hidden />
                        <div className="absolute bottom-3 right-4 w-6 h-6 border-r-2 border-b-2 border-blue-400/80 rounded-br" aria-hidden />
                        <div className="w-full flex flex-col items-center justify-center gap-1 pb-4 text-center">
                          <span className="text-sm font-semibold text-white drop-shadow-sm whitespace-nowrap">Scanning...</span>
                          <span className="text-xs text-white/85 whitespace-nowrap">Checking content</span>
                        </div>
                      </div>
                    ) : (
                      <button type="button" onClick={(e) => { e.stopPropagation(); setImagePreview(null); setFormData((prev) => ({ ...prev, image: null })); if (fileInputRef.current) fileInputRef.current.value = ''; toast({ title: "Image removed", description: "You can upload a new image now." }); }} className="absolute top-2 right-2 px-2 py-1 bg-red-500 hover:bg-red-600 text-white text-xs font-medium rounded-md shadow-lg transition-all opacity-0 group-hover:opacity-95 z-10" aria-label="Remove image">Remove</button>
                    )}
                  </>
                ) : null}
                <div className={`w-full h-full flex items-center justify-center ${imagePreview ? 'hidden' : ''}`}>
                  <div className="text-center">
                    {isValidatingImage ? (
                      <>
                        <div className="mb-2 md:mb-3"><Loader size="lg" className="mx-auto text-blue-600" /></div>
                        <div className="text-sm md:text-lg font-semibold text-blue-600 dark:text-blue-400">Validating...</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">Checking content</div>
                      </>
                    ) : (
                      <>
                        <div className="mb-2 md:mb-3"><Camera className="w-8 h-8 md:w-12 md:h-12 text-gray-400 dark:text-gray-500 mx-auto" /></div>
                        <div className="text-sm md:text-lg font-semibold text-gray-600 dark:text-gray-300">
                          Add Image <span className="text-red-500">*</span>
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">Required</div>
                      </>
                    )}
                  </div>
                </div>
                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageChange} className={cn("absolute inset-0 w-full h-full opacity-0 cursor-pointer", isValidatingImage && "z-0")} disabled={isValidatingImage} aria-hidden={isValidatingImage} />
              </div>

              <div className="flex-1 min-w-0 overflow-hidden">
                <div className="grid grid-cols-1 min-w-0 max-w-full overflow-hidden">
                  <textarea
                    ref={titleRef}
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="w-full min-w-0 max-w-full text-4xl lg:text-6xl font-bold border-0 p-0 bg-transparent text-gray-900 dark:text-gray-100 placeholder:text-gray-500 dark:placeholder:text-gray-400 focus:ring-0 focus:border-0 focus:outline-none resize-none leading-tight overflow-hidden selection:bg-blue-500 selection:text-white align-top"
                    placeholder="Event Name"
                    style={{ height: 'auto', wordBreak: 'break-word', overflowWrap: 'break-word', width: '100%', maxWidth: '100%', minWidth: '0', overflow: 'hidden', gridColumn: '1 / -1', verticalAlign: 'top' }}
                  />
                </div>
              </div>
            </div>

            {/* ═══ ACCORDION SECTIONS ═══ */}
            <Accordion
              type="single"
              collapsible
              value={openSection}
              onValueChange={(val) => { haptics.tap(); setOpenSection(val); }}
              className="space-y-3 pb-24"
            >

            {/* ═══════ Category ═══════ */}
            <AccordionItem
              value="category"
              className={cn(
                "border-b-0 bg-white/30 dark:bg-gray-800/30 backdrop-blur-md rounded-2xl shadow-sm border border-gray-100/20 dark:border-gray-700/20 overflow-hidden",
                highlightedSection === "category" && "border-red-400 dark:border-red-500 section-error-blink"
              )}
            >
              <AccordionTrigger className="pl-4 pr-6 lg:pl-6 lg:pr-8 py-3 hover:no-underline">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <CalendarIcon className="w-4 h-4 text-gray-500 dark:text-gray-400 flex-shrink-0" />
                  <span className="font-semibold text-gray-900 dark:text-gray-100 text-sm lg:text-base">Category</span>
                  {selectedCategory && openSection !== "category" && (
                    <span className="ml-auto text-xs text-gray-500 dark:text-gray-400 truncate max-w-[120px] sm:max-w-[180px]">
                      {selectedCategory}
                    </span>
                  )}
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-3 lg:px-4 pb-4">
                <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                  <SelectTrigger className="bg-white/70 dark:bg-gray-700/70 border-gray-200 dark:border-gray-600 text-sm h-8 text-gray-900 dark:text-gray-100">
                    <SelectValue placeholder="Select a category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category} value={category}>{category}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </AccordionContent>
            </AccordionItem>

            {/* ═══════ Schedule & Location ═══════ */}
            <AccordionItem
              value="schedule"
              className={cn(
                "border-b-0 bg-white/30 dark:bg-gray-800/30 backdrop-blur-md rounded-2xl shadow-sm border border-gray-100/20 dark:border-gray-700/20 overflow-hidden",
                highlightedSection === "schedule" && "border-red-400 dark:border-red-500 section-error-blink"
              )}
            >
              <AccordionTrigger className="pl-4 pr-6 lg:pl-6 lg:pr-8 py-3 hover:no-underline">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <Clock className="w-4 h-4 text-gray-500 dark:text-gray-400 flex-shrink-0" />
                  <span className="font-semibold text-gray-900 dark:text-gray-100 text-sm lg:text-base whitespace-nowrap">Schedule & Location</span>
                  {startDate && openSection !== "schedule" && (
                    <span className="ml-auto text-xs text-gray-500 dark:text-gray-400 truncate max-w-[100px] sm:max-w-[160px]">
                      {format(startDate, "MMM d")}
                    </span>
                  )}
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-3 lg:px-4 pb-4">
                <div className="space-y-6">
                {/* Date and Time */}
                <div className="space-y-3 lg:space-y-4">
                  <span className="font-semibold text-gray-900 dark:text-gray-100 text-sm lg:text-base">Date & Time</span>
                  <div className="grid grid-cols-2 gap-2 sm:gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                          Start Date <span className="text-red-500">*</span>
                        </label>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button variant="outline" className={cn("w-full justify-start text-left font-normal bg-white/70 dark:bg-gray-700/70 border-gray-200 dark:border-gray-600 hover:bg-white dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-gray-100 text-xs sm:text-sm h-8 text-gray-900 dark:text-gray-100 px-2 sm:px-3", !startDate && "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100")}>
                              <CalendarIcon className="mr-1 sm:mr-2 h-3 w-3 text-gray-600 dark:text-gray-400 flex-shrink-0" />
                              <span className="truncate">{startDate ? format(startDate, "MMM d") : "Pick date"}</span>
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0">
                            <Calendar mode="single" selected={startDate} onSelect={setStartDate} disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))} initialFocus />
                          </PopoverContent>
                        </Popover>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                          End Date <span className="text-red-500">*</span>
                        </label>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button variant="outline" className={cn("w-full justify-start text-left font-normal bg-white/70 dark:bg-gray-700/70 border-gray-200 dark:border-gray-600 hover:bg-white dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-gray-100 text-xs sm:text-sm h-8 text-gray-900 dark:text-gray-100 px-2 sm:px-3", !endDate && "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100")}>
                              <CalendarIcon className="mr-1 sm:mr-2 h-3 w-3 text-gray-600 dark:text-gray-400 flex-shrink-0" />
                              <span className="truncate">{endDate ? format(endDate, "MMM d") : "Pick date"}</span>
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0">
                            <Calendar mode="single" selected={endDate} onSelect={setEndDate} disabled={(date) => { const today = new Date(new Date().setHours(0, 0, 0, 0)); const s = startDate ? new Date(startDate.getTime()) : today; s.setHours(0,0,0,0); return date < today || (startDate && date < s); }} initialFocus />
                          </PopoverContent>
                        </Popover>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Start Time</label>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button variant="outline" className="w-full justify-start text-left font-normal bg-white/70 dark:bg-gray-700/70 border-gray-200 dark:border-gray-600 hover:bg-white dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-gray-100 text-xs sm:text-sm h-8 text-gray-900 dark:text-gray-100 px-2 sm:px-3">
                              <Clock className="mr-1 sm:mr-2 h-3 w-3 text-gray-600 dark:text-gray-400 flex-shrink-0" />
                              <span className="truncate">{startTime ? formatTime12h(startTime) : "Pick time"}</span>
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-3"><Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="w-full" /></PopoverContent>
                        </Popover>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">End Time</label>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button variant="outline" className={`w-full justify-start text-left font-normal bg-white/70 dark:bg-gray-700/70 border-gray-200 dark:border-gray-600 hover:bg-white dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-gray-100 text-xs sm:text-sm h-8 text-gray-900 dark:text-gray-100 px-2 sm:px-3 ${dateTimeError ? 'border-red-300 dark:border-red-600' : ''}`}>
                              <Clock className="mr-1 sm:mr-2 h-3 w-3 text-gray-600 dark:text-gray-400 flex-shrink-0" />
                              <span className="truncate">{endTime ? formatTime12h(endTime) : "Pick time"}</span>
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-3"><Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="w-full" /></PopoverContent>
                        </Popover>
                        {dateTimeError && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{dateTimeError}</p>}
                      </div>
                    </div>
                  </div>

                {/* Event Type */}
                <div className="space-y-3">
                  <span className="font-semibold text-gray-900 dark:text-gray-100 text-sm lg:text-base">Event Type</span>
                  <div className="flex bg-gray-100/50 dark:bg-gray-900/40 backdrop-blur-md border border-gray-200/30 dark:border-gray-800/30 rounded-xl p-1 relative overflow-hidden">
                    <button
                      onClick={() => { haptics.selection(); setEventType("offline"); }}
                      className={`flex-1 py-1.5 px-3 rounded-lg text-sm font-medium transition-colors relative z-10 ${eventType === "offline"
                        ? "text-gray-900 dark:text-gray-100"
                        : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
                        }`}
                    >
                      Offline
                      {eventType === "offline" && (
                        <motion.div
                          layoutId="activeEventType"
                          className="absolute inset-0 bg-white dark:bg-gray-700 rounded-lg shadow-md border border-white/5 dark:border-white/10 -z-10"
                          transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                        />
                      )}
                    </button>
                    <button
                      onClick={() => { haptics.selection(); setEventType("online"); }}
                      className={`flex-1 py-1.5 px-3 rounded-lg text-sm font-medium transition-colors relative z-10 ${eventType === "online"
                        ? "text-gray-900 dark:text-gray-100"
                        : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
                        }`}
                    >
                      Online
                      {eventType === "online" && (
                        <motion.div
                          layoutId="activeEventType"
                          className="absolute inset-0 bg-white dark:bg-gray-700 rounded-lg shadow-md border border-white/5 dark:border-white/10 -z-10"
                          transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                        />
                      )}
                    </button>
                    <button
                      onClick={() => { haptics.selection(); setEventType("hybrid"); }}
                      className={`flex-1 py-1.5 px-3 rounded-lg text-sm font-medium transition-colors relative z-10 ${eventType === "hybrid"
                        ? "text-gray-900 dark:text-gray-100"
                        : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
                        }`}
                    >
                      Hybrid
                      {eventType === "hybrid" && (
                        <motion.div
                          layoutId="activeEventType"
                          className="absolute inset-0 bg-white dark:bg-gray-700 rounded-lg shadow-md border border-white/5 dark:border-white/10 -z-10"
                          transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                        />
                      )}
                    </button>
                  </div>

                    {/* Location Input */}
                    {eventType === "offline" ? (
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                          Location <span className="text-red-500">*</span>
                        </label>
                        <div className="flex gap-2">
                          <Input
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                            placeholder="Enter venue address..."
                            className="bg-white/70 dark:bg-gray-700/70 border-gray-200 dark:border-gray-600 hover:bg-white/90 dark:hover:bg-gray-700/90 placeholder:text-gray-500 dark:placeholder:text-gray-400 placeholder:opacity-100 text-sm h-8 text-gray-900 dark:text-gray-100"
                          />
                          <Button
                            onClick={() => setShowLocationPicker(true)}
                            className="bg-blue-500 hover:bg-blue-600 text-white flex-shrink-0 h-8 px-3"
                          >
                            <MapPin className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                    ) : eventType === "online" ? (
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                          Meeting Link <span className="text-red-500">*</span>
                        </label>
                        <Input
                          value={onlineLink}
                          onChange={(e) => setOnlineLink(e.target.value)}
                          placeholder="https://example.com/meeting"
                          className="bg-white/70 dark:bg-gray-700/70 border-gray-200 dark:border-gray-600 hover:bg-white/90 dark:hover:bg-gray-700/90 placeholder:text-gray-500 dark:placeholder:text-gray-400 placeholder:opacity-100 text-sm h-8 text-gray-900 dark:text-gray-100"
                        />
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="space-y-1">
                          <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                            Location <span className="text-red-500">*</span>
                          </label>
                          <div className="flex gap-2">
                            <Input
                              value={location}
                              onChange={(e) => setLocation(e.target.value)}
                              placeholder="Enter venue address..."
                              className="bg-white/70 dark:bg-gray-700/70 border-gray-200 dark:border-gray-600 hover:bg-white/90 dark:hover:bg-gray-700/90 placeholder:text-gray-500 dark:placeholder:text-gray-400 placeholder:opacity-100 text-sm h-8 text-gray-900 dark:text-gray-100"
                            />
                            <Button
                              onClick={() => setShowLocationPicker(true)}
                              className="bg-blue-500 hover:bg-blue-600 text-white flex-shrink-0 h-8 px-3"
                            >
                              <MapPin className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                            Meeting Link <span className="text-red-500">*</span>
                          </label>
                          <Input
                            value={onlineLink}
                            onChange={(e) => setOnlineLink(e.target.value)}
                            placeholder="https://example.com/meeting"
                            className="bg-white/70 dark:bg-gray-700/70 border-gray-200 dark:border-gray-600 hover:bg-white/90 dark:hover:bg-gray-700/90 placeholder:text-gray-500 dark:placeholder:text-gray-400 placeholder:opacity-100 text-sm h-8 text-gray-900 dark:text-gray-100"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* ═══════ Ticket & Visibility ═══════ */}
            <AccordionItem
              value="options"
              className={cn(
                "border-b-0 bg-white/30 dark:bg-gray-800/30 backdrop-blur-md rounded-2xl shadow-sm border border-gray-100/20 dark:border-gray-700/20 overflow-hidden",
                highlightedSection === "options" && "border-red-400 dark:border-red-500 section-error-blink"
              )}
            >
              <AccordionTrigger className="pl-4 pr-6 lg:pl-6 lg:pr-8 py-3 hover:no-underline">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <Ticket className="w-4 h-4 text-gray-500 dark:text-gray-400 flex-shrink-0" />
                  <span className="font-semibold text-gray-900 dark:text-gray-100 text-sm lg:text-base">Ticket & Visibility</span>
                  {openSection !== "options" && (
                    <div className="ml-auto flex items-center gap-1.5 flex-shrink-0">
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        {isPaidTickets ? "Paid" : "Free"}
                      </span>
                    </div>
                  )}
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-3 lg:px-4 pb-4">
                <div className="space-y-6">
                {/* Visibility — hidden under a Nexus: gates (audience / restricted email) are inherited from the Nexus */}
                {nexusId ? (
                  <div className="space-y-1">
                    <span className="font-semibold text-gray-900 dark:text-gray-100 text-sm lg:text-base">Event Visibility</span>
                    <p className="text-xs text-gray-500 dark:text-gray-400">This event is created under a Nexus and inherits its audience &amp; access gates.</p>
                  </div>
                ) : (
                <div className="space-y-3">
                  <span className="font-semibold text-gray-900 dark:text-gray-100 text-sm lg:text-base">Event Visibility</span>
                  <Select value={isPublic ? "public" : "private"} onValueChange={(value) => setIsPublic(value === "public")}>
                      <SelectTrigger className="w-full bg-white/70 dark:bg-gray-700/70 border-gray-200 dark:border-gray-600 text-sm h-8 text-gray-900 dark:text-gray-100">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="public">Public Event</SelectItem>
                        <SelectItem value="private">Private Event</SelectItem>
                      </SelectContent>
                    </Select>
                    {!isPublic && (
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Restrict registration to emails ending with</label>
                        <Input value={restrictedSuffix} onChange={(e) => setRestrictedSuffix(e.target.value)} placeholder="@domain.com" className="bg-white/70 dark:bg-gray-700/70 border-gray-200 dark:border-gray-600 hover:bg-white/90 dark:hover:bg-gray-700/90 text-sm h-8 text-gray-900 dark:text-gray-100" />
                        <p className="text-xs text-gray-500 dark:text-gray-400">Users must sign in with an email ending in this suffix to register.</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Event Options */}
                <div className="space-y-3 lg:space-y-4">
                  <span className="font-semibold text-gray-900 dark:text-gray-100 text-sm lg:text-base">Event Options</span>
                  <div className="flex items-center justify-between p-2 bg-white/20 dark:bg-gray-700/20 rounded-lg border border-gray-100/30 dark:border-gray-600/30">
                    <div className="flex items-center gap-2">
                      <Ticket className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                        <span className="text-gray-700 dark:text-gray-300 text-sm font-medium">Paid Tickets</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-medium transition-colors duration-200 ${!isPaidTickets ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-400'}`}>Free</span>
                        <Switch checked={isPaidTickets} onCheckedChange={(checked) => { haptics.toggle(); setIsPaidTickets(checked); }} />
                        <span className={`text-xs font-medium transition-colors duration-200 ${isPaidTickets ? 'text-purple-600 dark:text-purple-400' : 'text-gray-500 dark:text-gray-400'}`}>Paid</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-2 bg-white/20 dark:bg-gray-700/20 rounded-lg border border-gray-100/30 dark:border-gray-600/30">
                      <div className="flex items-center gap-2">
                        <TicketX className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                        <span className="text-gray-700 dark:text-gray-300 text-sm font-medium">Allow cancellation</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-medium transition-colors duration-200 ${!isCancellable ? 'text-amber-600 dark:text-amber-400' : 'text-gray-500 dark:text-gray-400'}`}>No</span>
                        <Switch checked={isCancellable} onCheckedChange={(checked) => { haptics.toggle(); setIsCancellable(checked); }} />
                        <span className={`text-xs font-medium transition-colors duration-200 ${isCancellable ? 'text-green-600 dark:text-green-400' : 'text-gray-500 dark:text-gray-400'}`}>Yes</span>
                      </div>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 px-2">When off, attendees cannot cancel their registration; they may simply not show up.</p>

                    <div className={cn("transition-all duration-300 overflow-hidden", isPaidTickets ? "max-h-[520px] opacity-100 mt-2" : "max-h-0 opacity-0 mt-0")}>
                      <div className="space-y-2">
                        <div className="space-y-1 p-2 bg-white/20 dark:bg-gray-700/20 rounded-lg border border-gray-100/30 dark:border-gray-600/30">
                          <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Ticket Price (₹)</label>
                          <Input type="number" value={formData.ticketPrice} onChange={(e) => setFormData({ ...formData, ticketPrice: e.target.value })} placeholder="0.00" className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 hover:bg-white/90 dark:hover:bg-gray-600/90 text-sm focus:border-blue-400 dark:focus:border-blue-500 focus:ring-blue-400 dark:focus:ring-blue-500 h-8 text-gray-900 dark:text-gray-100" />
                        </div>
                        <div className="space-y-3 p-2 bg-white/20 dark:bg-gray-700/20 rounded-lg border border-gray-100/30 dark:border-gray-600/30">
                          <div>
                            <label className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2 block">Payment Method</label>
                            <div className="flex items-center gap-4">
                              <label className="flex items-center gap-2 cursor-pointer"><input type="radio" name="paymentMethod" value="upi" checked={paymentMethod === "upi"} onChange={(e) => setPaymentMethod(e.target.value as "upi" | "offline" | "both")} className="w-4 h-4 text-blue-600" /><span className="text-sm text-gray-700 dark:text-gray-300">UPI Only</span></label>
                              <label className="flex items-center gap-2 cursor-pointer"><input type="radio" name="paymentMethod" value="offline" checked={paymentMethod === "offline"} onChange={(e) => setPaymentMethod(e.target.value as "upi" | "offline" | "both")} className="w-4 h-4 text-blue-600" /><span className="text-sm text-gray-700 dark:text-gray-300">Offline Only</span></label>
                              <label className="flex items-center gap-2 cursor-pointer"><input type="radio" name="paymentMethod" value="both" checked={paymentMethod === "both"} onChange={(e) => setPaymentMethod(e.target.value as "upi" | "offline" | "both")} className="w-4 h-4 text-blue-600" /><span className="text-sm text-gray-700 dark:text-gray-300">Both</span></label>
                            </div>
                          </div>
                          {(paymentMethod === "upi" || paymentMethod === "both") && (
                            <div>
                              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">UPI ID for Payments</label>
                              <Input type="text" value={formData.upiId} onChange={(e) => setFormData({ ...formData, upiId: e.target.value })} placeholder="username@bank (e.g., john@okicici)" className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 hover:bg-white/90 dark:hover:bg-gray-600/90 text-sm focus:border-blue-400 dark:focus:border-blue-500 focus:ring-blue-400 dark:focus:ring-blue-500 h-8 text-gray-900 dark:text-gray-100" />
                              <p className="text-xs text-gray-500 dark:text-gray-400">This UPI ID will be used by attendees to make payments</p>
                            </div>
                          )}
                          {(paymentMethod === "offline" || paymentMethod === "both") && (
                            <div>
                              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Offline Payment Instructions</label>
                              <Textarea value={formData.offlineInstructions || ""} onChange={(e) => setFormData({ ...formData, offlineInstructions: e.target.value })} placeholder="Enter instructions for offline payments (e.g., 'Pay at the counter', 'Contact organizer for payment details')" className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 hover:bg-white/90 dark:hover:bg-gray-600/90 text-sm focus:border-blue-400 dark:focus:border-blue-500 focus:ring-blue-400 dark:focus:ring-blue-500 min-h-[60px] text-gray-900 dark:text-gray-100" />
                              <p className="text-xs text-gray-500 dark:text-gray-400">These instructions will be shown to attendees for offline payment</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-2 bg-white/20 dark:bg-gray-700/20 rounded-lg border border-gray-100/30 dark:border-gray-600/30">
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                        <span className="text-gray-700 dark:text-gray-300 text-sm font-medium">Limited Capacity</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-medium transition-colors duration-200 ${!isLimitedCapacity ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-400'}`}>Unlimited</span>
                        <Switch checked={isLimitedCapacity} onCheckedChange={(checked) => { haptics.toggle(); setIsLimitedCapacity(checked); }} />
                        <span className={`text-xs font-medium transition-colors duration-200 ${isLimitedCapacity ? 'text-purple-600 dark:text-purple-400' : 'text-gray-500 dark:text-gray-400'}`}>Limited</span>
                      </div>
                    </div>
                    {isLimitedCapacity && (
                      <div className="space-y-1 p-2 bg-white/20 dark:bg-gray-700/20 rounded-lg border border-gray-100/30 dark:border-gray-600/30">
                        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                          Maximum Attendees <span className="text-red-500">*</span>
                        </label>
                        <Input type="number" value={formData.maxAttendees} onChange={(e) => setFormData({ ...formData, maxAttendees: e.target.value })} placeholder="Enter maximum number of attendees" className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 hover:bg-white/90 dark:hover:bg-gray-600/90 text-sm focus:border-blue-400 dark:focus:border-blue-500 focus:ring-blue-400 dark:focus:ring-blue-500 h-8 text-gray-900 dark:text-gray-100" />
                      </div>
                    )}
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* ═══════ Details & Contact ═══════ */}
            <AccordionItem
              value="details"
              className={cn(
                "border-b-0 bg-white/30 dark:bg-gray-800/30 backdrop-blur-md rounded-2xl shadow-sm border border-gray-100/20 dark:border-gray-700/20 overflow-hidden",
                highlightedSection === "details" && "border-red-400 dark:border-red-500 section-error-blink"
              )}
            >
              <AccordionTrigger className="pl-4 pr-6 lg:pl-6 lg:pr-8 py-3 hover:no-underline">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <Info className="w-4 h-4 text-gray-500 dark:text-gray-400 flex-shrink-0" />
                  <span className="font-semibold text-gray-900 dark:text-gray-100 text-sm lg:text-base">Details & Contact</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-3 lg:px-4 pb-4">
                <div className="space-y-6">
                {/* Description */}
                <div className="space-y-3">
                  <span className="font-semibold text-gray-900 dark:text-gray-100 text-sm lg:text-base">Description <span className="text-red-500">*</span></span>
                  <div onClick={() => { haptics.tap(); setIsDescriptionModalOpen(true); }} className="bg-white/70 dark:bg-gray-700/70 border border-gray-200 dark:border-gray-600 h-20 lg:h-24 rounded-md p-3 cursor-pointer hover:bg-white/90 dark:hover:bg-gray-700/90 transition-colors overflow-hidden">
                    {formData.description ? (
                      <div className="text-sm text-gray-900 dark:text-gray-100 overflow-y-auto h-full prose prose-sm max-w-none prose-gray dark:prose-invert [&_p]:text-gray-900 [&_p]:dark:text-gray-100 [&_strong]:text-gray-900 [&_strong]:dark:text-gray-100 [&_em]:text-gray-900 [&_em]:dark:text-gray-100 [&_ul]:text-gray-900 [&_ul]:dark:text-gray-100 [&_ol]:text-gray-900 [&_ol]:dark:text-gray-100 [&_li]:text-gray-900 [&_li]:dark:text-gray-100" dangerouslySetInnerHTML={{ __html: formData.description }} />
                    ) : (
                      <div className="text-sm text-gray-500 dark:text-gray-400">Tell people about your event...</div>
                    )}
                  </div>
                </div>

                {/* Custom Fields */}
                <CustomFieldsManager customFields={customFields} onCustomFieldsChange={setCustomFields} />

                {/* Contact Details */}
                <ContactDetailsManager contactDetails={contactDetails} onContactDetailsChange={setContactDetails} />
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* ═══════ Settings ═══════ */}
            <AccordionItem
              value="settings"
              className={cn(
                "border-b-0 bg-white/30 dark:bg-gray-800/30 backdrop-blur-md rounded-2xl shadow-sm border border-gray-100/20 dark:border-gray-700/20 overflow-hidden",
                highlightedSection === "settings" && "border-red-400 dark:border-red-500 section-error-blink"
              )}
            >
              <AccordionTrigger className="pl-4 pr-6 lg:pl-6 lg:pr-8 py-3 hover:no-underline">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <SlidersHorizontal className="w-4 h-4 text-gray-500 dark:text-gray-400 flex-shrink-0" />
                  <span className="font-semibold text-gray-900 dark:text-gray-100 text-sm lg:text-base">Advanced</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-3 lg:px-4 pb-4">
                <div className="space-y-6">
                {/* Custom URL slug */}
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-gray-900 dark:text-gray-100">
                      Custom event URL
                    </label>
                    <p className="text-xs text-gray-600 dark:text-gray-400">
                      Choose a short URL for sharing (e.g. your-event-name). Leave blank to use the default ID.
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
                    <span className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      {typeof window !== 'undefined' ? window.location.origin : ''}/event/
                    </span>
                    <Input
                      type="text"
                      value={eventSlug}
                      onChange={(e) => setEventSlug(e.target.value)}
                      placeholder="your-event-name"
                      maxLength={60}
                      className="w-full sm:max-w-xs bg-white/90 dark:bg-gray-800/90 border-gray-200 dark:border-gray-700 text-sm rounded-lg"
                    />
                  </div>
                  {eventSlug && (
                    <p className="text-xs text-gray-500">
                      Preview:{' '}
                      {typeof window !== 'undefined' ? window.location.origin : ''}/event/{normalizeSlug(eventSlug) || '...'}
                    </p>
                  )}
                </div>

                {/* Completion Message */}
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm lg:text-base font-medium text-gray-900 dark:text-gray-100">Completion Message</h3>
                      <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">Show a confirmation message and optional CTA after attendees complete registration.</p>
                    </div>
                    <Switch checked={endingMessageEnabled} onCheckedChange={(v) => { haptics.toggle(); setEndingMessageEnabled(v); }} />
                  </div>
                  <div className={cn("transition-all duration-300 overflow-hidden", endingMessageEnabled ? "max-h-[420px] opacity-100 mt-3" : "max-h-0 opacity-0 mt-0")}>
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Title <span className="text-red-500">*</span></label>
                        <Input type="text" value={formData.endingMessageTitle} onChange={(e) => setFormData({ ...formData, endingMessageTitle: e.target.value })} placeholder="Registration Successful" required className="bg-white/80 dark:bg-gray-700/80 border-gray-200 dark:border-gray-700 text-sm text-gray-900 dark:text-gray-100" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Body (optional)</label>
                        <Textarea value={formData.endingMessageBody} onChange={(e) => setFormData({ ...formData, endingMessageBody: e.target.value })} placeholder="Share important next steps or community links with your attendees." className="bg-white/80 dark:bg-gray-700/80 border-gray-200 dark:border-gray-700 text-xs sm:text-sm min-h-[70px] text-gray-900 dark:text-gray-100" />
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-gray-700 dark:text-gray-300">Button</span>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-600 dark:text-gray-400">Show button</span>
                            <Switch checked={endingMessageButtonEnabled} onCheckedChange={(v) => { haptics.toggle(); setEndingMessageButtonEnabled(v); }} />
                          </div>
                        </div>
                        {endingMessageButtonEnabled && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Button Label <span className="text-red-500">*</span></label>
                              <Input type="text" value={formData.endingMessageButtonLabel} onChange={(e) => setFormData({ ...formData, endingMessageButtonLabel: e.target.value })} placeholder="Join WhatsApp Group" maxLength={25} required className="bg-white/80 dark:bg-gray-700/80 border-gray-200 dark:border-gray-700 text-sm text-gray-900 dark:text-gray-100" />
                            </div>
                            <div className="space-y-1">
                              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Button Link <span className="text-red-500">*</span></label>
                              <Input type="url" value={formData.endingMessageButtonUrl} onChange={(e) => setFormData({ ...formData, endingMessageButtonUrl: e.target.value })} placeholder="https://chat.whatsapp.com/..." required className="bg-white/80 dark:bg-gray-700/80 border-gray-200 dark:border-gray-700 text-sm text-gray-900 dark:text-gray-100" />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Feedback */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium text-gray-900 dark:text-gray-100 text-sm lg:text-base">Feedback</div>
                      <div className="text-xs text-gray-600 dark:text-gray-400">This feature is currently under development and temporarily disabled.</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-500 dark:text-gray-400">Under development</span>
                      <Switch checked={false} disabled className="opacity-40 cursor-not-allowed" />
                    </div>
                  </div>
                </div>
                </div>
              </AccordionContent>
            </AccordionItem>

            </Accordion>

          </div>
        </div>
      </div>

      {/* ═══ STICKY SUBMIT BAR ═══ */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-white/40 dark:bg-gray-900/60 backdrop-blur-xl border-t border-gray-200/40 dark:border-gray-700/40 safe-area-bottom">
        <div className="max-w-4xl mx-auto px-4 lg:px-6 xl:px-8 py-3 flex items-center justify-center">
          <Button
            onClick={(e) => { haptics.medium(); handleSubmit(e as any); }}
            disabled={isLoading || isValidatingImage || (isLimitedCapacity && ((formData.maxAttendees ?? "").trim() === "" || parseInt(formData.maxAttendees ?? "", 10) <= 0))}
            className="w-full max-w-xs md:max-w-sm md:w-full px-6 md:px-10 h-11 lg:h-12 bg-gray-700 hover:bg-gray-800 dark:bg-gray-600 dark:hover:bg-gray-500 text-white font-semibold rounded-xl text-sm lg:text-base shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isValidatingImage
              ? "Validating image..."
              : isLoading
                ? (isEditMode ? "Updating Event..." : "Creating Event...")
                : (isEditMode ? "Update Event" : "Create Event")
            }
          </Button>
        </div>
      </div>

      {/* Brief Description Modal for AI Generation */}
      {isMobile ? (
        <Drawer open={isBriefDescriptionModalOpen} onOpenChange={setIsBriefDescriptionModalOpen}>
          <DrawerContent 
            overlayClassName="bg-white/5 dark:bg-black/5 backdrop-blur-[2px]"
            showHandle={false}
            className="px-4 pb-0 rounded-t-3xl h-[100dvh] flex flex-col bg-white/85 dark:bg-gray-950/85 backdrop-blur-2xl border-t border-gray-200/40 dark:border-white/20"
          >
            <DrawerHeader className="px-0 pb-2 flex flex-row items-start justify-between">
              <div>
                <DrawerTitle className="text-lg font-semibold">Help AI write your description</DrawerTitle>
                <DrawerDescription className="text-xs mt-1 text-gray-500 dark:text-gray-400">
                  Briefly describe what your event is about, and our AI will craft a compelling description.
                </DrawerDescription>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  haptics.tap();
                  setIsBriefDescriptionModalOpen(false);
                }}
                className="rounded-full h-8 w-8 bg-white/10 hover:bg-white/20 dark:bg-black/20 dark:hover:bg-black/40 text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </Button>
            </DrawerHeader>
            <div className="py-2 flex-1 overflow-y-auto">
              <Textarea
                placeholder="Example: A beginner-friendly pottery workshop..."
                value={briefDescription}
                onChange={(e) => setBriefDescription(e.target.value)}
                className="min-h-[200px] h-full rounded-xl resize-none focus-visible:ring-blue-500/30 border-gray-200/30 dark:border-gray-800/30 bg-white/20 dark:bg-gray-900/20 backdrop-blur-md text-base"
              />
            </div>
            <DrawerFooter className="px-0 pt-2 pb-3 flex-row gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  haptics.tap();
                  setIsBriefDescriptionModalOpen(false);
                  setBriefDescription("");
                }}
                className="flex-1 h-8 rounded-xl bg-white/20 dark:bg-white/5 hover:bg-white/40 dark:hover:bg-white/10 border-gray-200/50 dark:border-gray-800/50 text-xs text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  haptics.tap();
                  handleGenerateWithBriefDescription();
                }}
                disabled={isGeneratingDescription || !briefDescription.trim()}
                className="flex-1 h-8 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs shadow-md shadow-blue-500/10"
              >
                {isGeneratingDescription ? (
                  <>
                    <Loader className="w-4 h-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 mr-2" />
                    Generate
                  </>
                )}
              </Button>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      ) : (
        <Dialog open={isBriefDescriptionModalOpen} onOpenChange={setIsBriefDescriptionModalOpen}>
          <DialogContent 
            overlayClassName="bg-white/5 dark:bg-black/5 backdrop-blur-[2px]"
            className="sm:max-w-[450px] p-0 rounded-2xl overflow-hidden border border-gray-200/40 dark:border-white/20 shadow-2xl bg-white/85 dark:bg-gray-950/85 backdrop-blur-2xl"
          >
            <DialogHeader className="px-6 pt-6 pb-2 text-left relative">
              <DialogTitle className="text-xl font-bold tracking-tight">Help AI write your description</DialogTitle>
              <DialogDescription className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                Briefly describe what your event is about, and our AI will craft a compelling description.
              </DialogDescription>
            </DialogHeader>
            <div className="px-6 py-2">
              <Textarea
                placeholder="Example: A beginner-friendly pottery workshop..."
                value={briefDescription}
                onChange={(e) => setBriefDescription(e.target.value)}
                className="min-h-[120px] rounded-xl p-3 text-base border-gray-200/30 dark:border-gray-800/30 focus-visible:ring-blue-500/30 bg-white/20 dark:bg-gray-900/20 backdrop-blur-md transition-all shadow-sm"
              />
            </div>
            <DialogFooter className="px-6 pb-6 pt-2 gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  haptics.tap();
                  setIsBriefDescriptionModalOpen(false);
                  setBriefDescription("");
                }}
                className="flex-1 h-8 rounded-xl bg-white/20 dark:bg-white/5 hover:bg-white/40 dark:hover:bg-white/10 border-gray-200/50 dark:border-gray-800/50 text-xs text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  haptics.tap();
                  handleGenerateWithBriefDescription();
                }}
                disabled={isGeneratingDescription || !briefDescription.trim()}
                className="flex-1 h-8 rounded-xl bg-white/60 dark:bg-blue-500/10 hover:bg-white/80 dark:hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 rounded-xl border border-blue-500/30 dark:border-blue-500/40 shadow-[0_4px_12px_rgba(59,130,246,0.08)] dark:shadow-[0_0_15px_rgba(59,130,246,0.1)] transition-all active:scale-[0.98] backdrop-blur-md group font-bold"
              >
                {isGeneratingDescription ? (
                  <>
                    <Loader size="sm" className="mr-2" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 mr-1.5 text-blue-500 group-hover:rotate-12 transition-transform" />
                    Generate
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Custom Feedback Builder Modal for Event Creation */}
      <Dialog open={showFeedbackBuilder && feedbackEnabled} onOpenChange={(open) => {
        if (!open) setShowFeedbackBuilder(false);
      }}>
        <DialogContent className="w-[95vw] max-w-[600px] mx-auto rounded-xl max-h-[90vh] overflow-hidden">
          <DialogHeader className="pb-0 text-left">
            <DialogTitle className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              Configure Feedback Form
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 overflow-y-auto max-h-[60vh]">
            {/* Form Title */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Form Title</label>
              <Input
                value={feedbackFormData.title}
                onChange={(e) => setFeedbackFormData({ ...feedbackFormData, title: e.target.value })}
                placeholder="Event Feedback"
                className="bg-white/70 dark:bg-gray-700/70 border-gray-200 dark:border-gray-600 text-sm"
              />
            </div>

            {/* Questions List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Questions</label>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      setFeedbackFormData({
                        ...feedbackFormData,
                        questions: [...feedbackFormData.questions, {
                          id: crypto.randomUUID(),
                          question_text: '',
                          question_type: 'text',
                          options: [],
                          required: false
                        }]
                      });
                    }}
                    className="h-8 px-3 text-xs"
                  >
                    Add Text Question
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      setFeedbackFormData({
                        ...feedbackFormData,
                        questions: [...feedbackFormData.questions, {
                          id: crypto.randomUUID(),
                          question_text: '',
                          question_type: 'mcq',
                          options: [],
                          required: false
                        }]
                      });
                    }}
                    className="h-8 px-3 text-xs"
                  >
                    Add MCQ
                  </Button>
                </div>
              </div>

              {feedbackFormData.questions.map((question, index) => (
                <div key={question.id} className="bg-white/50 dark:bg-gray-700/50 rounded-lg p-3 border border-gray-200 dark:border-gray-600">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <Input
                      value={question.question_text}
                      onChange={(e) => {
                        const newQuestions = [...feedbackFormData.questions];
                        newQuestions[index].question_text = e.target.value;
                        setFeedbackFormData({ ...feedbackFormData, questions: newQuestions });
                      }}
                      placeholder="Enter your question..."
                      className="bg-white/70 dark:bg-gray-700/70 border-gray-200 dark:border-gray-600 text-sm"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const newQuestions = feedbackFormData.questions.filter((_, i) => i !== index);
                        setFeedbackFormData({ ...feedbackFormData, questions: newQuestions });
                      }}
                      className="h-8 px-2 text-xs text-red-600 hover:text-red-700"
                    >
                      Remove
                    </Button>
                  </div>

                  <div className="flex items-center gap-4 mb-2">
                    <Select
                      value={question.question_type}
                      onValueChange={(value: 'text' | 'mcq' | 'checkbox') => {
                        const newQuestions = [...feedbackFormData.questions];
                        newQuestions[index].question_type = value;
                        newQuestions[index].options = [];
                        setFeedbackFormData({ ...feedbackFormData, questions: newQuestions });
                      }}
                    >
                      <SelectTrigger className="w-32 h-8 text-xs bg-white/70 dark:bg-gray-700/70 border-gray-200 dark:border-gray-600">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="text">Text</SelectItem>
                        <SelectItem value="mcq">MCQ</SelectItem>
                        <SelectItem value="checkbox">Checkbox</SelectItem>
                      </SelectContent>
                    </Select>

                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={question.required}
                        onChange={(e) => {
                          const newQuestions = [...feedbackFormData.questions];
                          newQuestions[index].required = e.target.checked;
                          setFeedbackFormData({ ...feedbackFormData, questions: newQuestions });
                        }}
                        className="w-4 h-4"
                      />
                      <label className="text-xs text-gray-600 dark:text-gray-400">Required</label>
                    </div>
                  </div>

                  {(question.question_type === 'mcq' || question.question_type === 'checkbox') && (
                    <div className="space-y-2">
                      <label className="text-xs text-gray-600 dark:text-gray-400">Options (comma separated)</label>
                      <Input
                        value={question.optionsText || ''}
                        onChange={(e) => {
                          const newQuestions = [...feedbackFormData.questions];
                          newQuestions[index].optionsText = e.target.value;
                          newQuestions[index].options = e.target.value.split(',').map(opt => opt.trim()).filter(opt => opt);
                          setFeedbackFormData({ ...feedbackFormData, questions: newQuestions });
                        }}
                        placeholder="Option 1, Option 2, Option 3..."
                        className="bg-white/70 dark:bg-gray-700/70 border-gray-200 dark:border-gray-600 text-sm"
                      />
                    </div>
                  )}
                </div>
              ))}

              {feedbackFormData.questions.length === 0 && (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                  <div className="text-sm">No questions added yet</div>
                  <div className="text-xs mt-1">Add questions to collect feedback from attendees</div>
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="flex-col sm:flex-row gap-2 pt-4">
            <Button
              variant="outline"
              onClick={() => setShowFeedbackBuilder(false)}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              onClick={() => setShowFeedbackBuilder(false)}
              className="bg-blue-600 hover:bg-blue-700 text-white w-full sm:w-auto"
            >
              Save Configuration
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Original Feedback Builder Modal for Edit Mode */}
      {
        feedbackEnabled && (eventId || existingEvent?.id) && (
          <FeedbackFormBuilderModal
            eventId={eventId || existingEvent?.id || ''}
            open={showFeedbackBuilder}
            onClose={() => { setShowFeedbackBuilder(false); }}
            onSaved={() => { setFeedbackEnabled(true); }}
          />
        )
      }

      {/* Description Modal - Responsive (Drawer on Mobile, Dialog on Desktop) */}
      {isMobile ? (
        <Drawer open={isDescriptionModalOpen} onOpenChange={setIsDescriptionModalOpen}>
          <DrawerContent 
            overlayClassName="bg-white/5 dark:bg-black/5 backdrop-blur-[2px]"
            showHandle={false}
            className="px-4 pb-0 rounded-t-3xl h-[100dvh] flex flex-col bg-white/85 dark:bg-gray-950/85 backdrop-blur-2xl border-t border-gray-200/40 dark:border-white/20"
          >
            <DrawerHeader className="px-0 pb-1 flex flex-row items-center justify-between">
              <div>
                <DrawerTitle className="text-base font-bold">Event Description</DrawerTitle>
                <DrawerDescription className="text-[10px] text-gray-500 dark:text-gray-400">What attendees can expect</DrawerDescription>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsDescriptionModalOpen(false)}
                className="rounded-full h-8 w-8 bg-white/10 hover:bg-white/20 dark:bg-black/20 dark:hover:bg-black/40 text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </Button>
            </DrawerHeader>
            <div className="py-0.5 flex-1 overflow-y-auto min-h-0">
              <RichTextEditor
                value={formData.description}
                onChange={(value) => setFormData({ ...formData, description: value })}
                placeholder="Tell people about your event..."
                className="min-h-[300px] h-full bg-white/20 dark:bg-gray-900/20 backdrop-blur-md rounded-xl border border-gray-200/20 dark:border-gray-800/30"
              />
            </div>
            <DrawerFooter className="sticky bottom-0 left-0 right-0 px-0 pt-2 pb-4 flex-col gap-2 bg-white/95 dark:bg-gray-950/95 backdrop-blur-xl border-t border-gray-100/10 dark:border-white/5 mx-[-16px] px-4">
              <Button
                onClick={generateDescription}
                disabled={isGeneratingDescription}
                className="w-full bg-white/60 dark:bg-blue-500/10 hover:bg-white/80 dark:hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 rounded-xl h-8 text-xs font-bold border border-blue-500/30 dark:border-blue-500/40 shadow-[0_4px_12px_rgba(59,130,246,0.08)] dark:shadow-[0_0_15px_rgba(59,130,246,0.1)] transition-all active:scale-[0.98] backdrop-blur-md group"
              >
                <Sparkles className="w-3.5 h-3.5 mr-1.5 text-blue-500 group-hover:rotate-12 transition-transform" />
                Generate
              </Button>
              <div className="flex row gap-2 w-full">
                <Button
                  variant="outline"
                  onClick={() => setIsDescriptionModalOpen(false)}
                  className="flex-1 rounded-xl h-8 border-gray-200/50 dark:border-gray-800/50 font-medium text-xs bg-white/20 dark:bg-white/5 hover:bg-white/40 dark:hover:bg-white/10 text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-all active:scale-[0.98]"
                >
                  Discard
                </Button>
                <Button
                  onClick={() => setIsDescriptionModalOpen(false)}
                  className="flex-1 bg-gray-950 dark:bg-white text-white dark:text-gray-950 rounded-xl h-8 font-semibold shadow-md active:scale-[0.98] transition-all text-xs"
                >
                  Save
                </Button>
              </div>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      ) : (
        <Dialog open={isDescriptionModalOpen} onOpenChange={setIsDescriptionModalOpen}>
          <DialogContent 
            overlayClassName="bg-white/5 dark:bg-black/5 backdrop-blur-[2px]"
            className="sm:max-w-[750px] p-0 rounded-2xl overflow-hidden border border-gray-200/40 dark:border-white/20 shadow-3xl bg-white/85 dark:bg-gray-950/85 backdrop-blur-2xl"
          >
            <DialogHeader className="px-8 pt-6 pb-2">
              <div className="space-y-0.5">
                <DialogTitle className="text-xl font-bold tracking-tight text-gray-900 dark:text-gray-100">Event Description</DialogTitle>
                <DialogDescription className="text-sm text-gray-500 dark:text-gray-400">
                  Craft a compelling story for your event
                </DialogDescription>
              </div>
            </DialogHeader>
            <div className="px-8 py-2">
              <div className="rounded-xl border border-gray-200/20 dark:border-gray-800/30 overflow-hidden bg-white/10 dark:bg-black/10 backdrop-blur-md focus-within:ring-2 focus-within:ring-blue-500/10 transition-all">
                <RichTextEditor
                  value={formData.description}
                  onChange={(value) => setFormData({ ...formData, description: value })}
                  placeholder="Tell people about your event..."
                  className="min-h-[400px]"
                />
              </div>
            </div>
            <DialogFooter className="px-8 pb-6 pt-2">
              <div className="flex justify-between items-center w-full">
                <Button
                  onClick={generateDescription}
                  disabled={isGeneratingDescription}
                  className="bg-white/60 dark:bg-blue-500/10 hover:bg-white/80 dark:hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 rounded-xl px-4 h-8 text-xs font-bold border border-blue-500/30 dark:border-blue-500/40 shadow-[0_4px_12px_rgba(59,130,246,0.08)] dark:shadow-[0_0_15px_rgba(59,130,246,0.1)] transition-all active:scale-[0.98] backdrop-blur-md group"
                >
                  <Sparkles className="w-3.5 h-3.5 mr-1.5 text-blue-500 group-hover:rotate-12 transition-transform" />
                  Generate
                </Button>
                <div className="flex justify-end gap-3">
                  <Button
                    variant="outline"
                    onClick={() => setIsDescriptionModalOpen(false)}
                    className="rounded-xl h-8 px-5 bg-white/40 dark:bg-white/5 hover:bg-white/60 dark:hover:bg-white/10 border-gray-200/60 dark:border-gray-800/60 text-xs font-semibold transition-all active:scale-[0.98] text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white"
                  >
                    Discard
                  </Button>
                  <Button
                    onClick={() => setIsDescriptionModalOpen(false)}
                    className="rounded-xl h-8 px-6 bg-gray-950 dark:bg-white text-white dark:text-gray-950 hover:opacity-90 border-none text-xs font-bold transition-all shadow-md active:scale-[0.98] hover:translate-y-[-1px]"
                  >
                    Save Changes
                  </Button>
                </div>
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Location Picker Modal */}
      <LocationPicker
        isOpen={showLocationPicker}
        onClose={() => setShowLocationPicker(false)}
        onLocationSelect={(selectedLocation) => {
          setLocation(selectedLocation);
          setShowLocationPicker(false);
        }}
        initialLocation={location}
      />
    </div >
  );
};

export default CreateEvent;
