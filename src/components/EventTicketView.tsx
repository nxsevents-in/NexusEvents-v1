import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import QRCodeComponent from './QRCode';
import { supabase } from '@/integrations/supabase/client';
import { getTicketByEventAndUser, generateTicketId, generateQRValue, createTicket, generateConsistentTicketId } from '@/utils/ticketUtils';
import { trackTicketInteraction } from '@/utils/analyticsTracking';
import { Loader } from '@/components/ui/loader';
import html2canvas from 'html2canvas';
import { downloadAppleWalletPass } from '@/utils/appleWallet';
import { createSamsungWalletCdataToken } from '@/utils/samsungWallet';
import { addToGoogleWallet } from '@/utils/googleWallet';
import { Loader2 } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';

interface EventTicketViewProps {
  event: any;
  attendee: any;
  onClose?: () => void;
}

const EventTicketView: React.FC<EventTicketViewProps> = ({
  event,
  attendee,
  onClose
}) => {
  const navigate = useNavigate();
  const [ticketData, setTicketData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [ticketId, setTicketId] = useState<string>('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isGeneratingPass, setIsGeneratingPass] = useState(false);
  const [isGoogleWalletLoading, setIsGoogleWalletLoading] = useState(false);
  const [samsungWalletError, setSamsungWalletError] = useState<string | null>(null);
  const [generatedCdata, setGeneratedCdata] = useState<string | null>(null);
  const isIOSDevice = useMemo(() => {
    if (typeof navigator === 'undefined' || typeof window === 'undefined') return false;
    const ua = navigator.userAgent || '';
    const isAppleMobile = /iPad|iPhone|iPod/i.test(ua);
    const isIpadOS = /Macintosh/i.test(ua) && 'ontouchend' in window;
    return isAppleMobile || isIpadOS;
  }, []);

  const isAndroidDevice = useMemo(() => {
    if (typeof navigator === 'undefined' || typeof window === 'undefined') return false;
    const ua = navigator.userAgent || '';
    return /android/i.test(ua);
  }, []);

  const { toast } = useToast();
  const ticketCardRef = useRef<HTMLDivElement>(null);

  // Load ticket data from database
  useEffect(() => {
    const loadTicketData = async () => {
      try {
        setIsLoading(true);

        // Check if we have valid attendee data
        if (!attendee || !attendee.email) {
          console.error('Invalid attendee data:', attendee);
          setIsLoading(false);
          return;
        }

        // Use attendee's user_id if available, otherwise get current user
        let userId = attendee.user_id;
        if (!userId) {
          const { data: { user: currentUser } } = await supabase.auth.getUser();
          if (!currentUser) {
            console.error('No authenticated user found');
            setIsLoading(false);
            return;
          }
          userId = currentUser.id;
        }
        // Use attendee's ticket_id if available (this prevents unnecessary DB calls and 406 errors)
        if (attendee.ticket_id) {
          setTicketId(attendee.ticket_id);

          // Create ticket object from available attendee data
          const ticketObj = {
            id: 'virtual-' + attendee.ticket_id,
            event_id: event.id,
            user_id: attendee.user_id || userId,
            attendee_id: attendee.id || 'unknown',
            ticket_id: attendee.ticket_id,
            qr_value: generateQRValue(attendee.email, attendee.ticket_id),
            is_valid: true,
            created_at: attendee.created_at || new Date().toISOString(),
            updated_at: new Date().toISOString()
          };
          setTicketData(ticketObj);
          setIsLoading(false);
          return;
        }

        // First try to get existing ticket using user ID
        let ticket = await getTicketByEventAndUser(event.id, userId);

        if (!ticket) {
          // Use fallback ticket ID if creation fails
          const fallbackId = generateConsistentTicketId(event.title, event.start_date, userId);
          setTicketId(fallbackId);

          // Must set ticket data to trigger visibility
          ticket = {
            id: 'fallback-' + fallbackId,
            event_id: event.id,
            user_id: userId,
            attendee_id: attendee.id || 'unknown',
            ticket_id: fallbackId,
            qr_value: generateQRValue(attendee.email, fallbackId),
            is_valid: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          };
        }

        setTicketData(ticket);

        // Set ticket ID
        if (ticket && ticket.ticket_id) {
          setTicketId(ticket.ticket_id);
        } else {
          // Generate fallback ticket ID
          const fallbackId = generateConsistentTicketId(event.title, event.start_date, userId);
          setTicketId(fallbackId);
        }
      } catch (error) {
        console.error('Error loading ticket data:', error);
        // Use fallback ticket ID on error
        let fallbackUserId = attendee.user_id;
        if (!fallbackUserId) {
          const { data: { user: currentUser } } = await supabase.auth.getUser();
          fallbackUserId = currentUser?.id;
        }
        if (fallbackUserId) {
          const fallbackId = generateConsistentTicketId(event.title, event.start_date, fallbackUserId);
          setTicketId(fallbackId);
        }
      } finally {
        setIsLoading(false);
      }
    };

    loadTicketData();
  }, [
    event.id,
    event.title,
    event.start_date,
    attendee?.email,
    attendee?.id,
    attendee?.user_id,
    attendee?.ticket_id
  ]);

  // Format date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  // Format date for multi-day events
  const formatMultiDayDate = (startDate: string, endDate?: string) => {
    const start = new Date(startDate);
    return formatDate(startDate);
  };

  // Format time
  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  // Extract location name (e.g., "O2 Arena" from "O2 Arena, London")
  const getLocationName = (fullLocation: string) => {
    if (!fullLocation) return 'Location TBD';
    const withoutAddress = fullLocation.split('|')[0].trim();
    return withoutAddress.split(',')[0].trim();
  };

  // Generate QR value
  const getQRValue = () => {
    // Always generate QR with simplified format: email:ticketId
    // This ensures all tickets use the new format, even if they have old QR values in database
    return generateQRValue(attendee?.email || '', ticketId);
  };

  // Get ticket ID - use stored ticket ID or fallback
  const getTicketId = () => {
    return ticketId || 'Loading...';
  };

  const handleGetDirections = () => {
    if (event.location && !event.is_virtual) {
      const encodedLocation = encodeURIComponent(event.location);
      window.open(`https://maps.google.com/?q=${encodedLocation}`, '_blank');
    }
  };

  const handleBackToHome = () => {
    if (onClose) {
      onClose();
    } else {
      navigate('/explore');
    }
  };

  // Download ticket as image
  const downloadTicketAsImage = async () => {
    if (!ticketCardRef.current) return;

    try {
      setIsDownloading(true);

      // Use html2canvas as requested by the user.
      // We implement an onclone workaround to sanitize the DOM for oklch colors
      // which are not currently supported by html2canvas's internal CSS parser.
      const canvas = await html2canvas(ticketCardRef.current, {
        scale: 3, // Higher scale for better quality
        useCORS: true,
        allowTaint: true,
        backgroundColor: null,
        onclone: (clonedDoc) => {
          // Find all elements in the cloned document and fix unsupported colors and layout issues
          const elements = clonedDoc.getElementsByTagName('*');
          const view = clonedDoc.defaultView || window;

          // 1. Root card safety: Add a massive buffer around the card edges during capture 
          // to prevent any peripheral clipping from html2canvas boundary calculations.
          const clonedCard = clonedDoc.querySelector('[ref="ticketCardRef"]') || clonedDoc.querySelector('.bg-white.dark\\:bg-gray-800');
          if (clonedCard instanceof HTMLElement) {
            const wrapper = clonedDoc.createElement('div');
            wrapper.style.padding = '40px';
            wrapper.style.margin = '0';
            wrapper.style.backgroundColor = '#f3f4f6'; // Match a light background to see the card
            wrapper.style.display = 'inline-block';

            const parent = clonedCard.parentElement;
            if (parent) {
              parent.replaceChild(wrapper, clonedCard);
              wrapper.appendChild(clonedCard);
            } else if (clonedDoc.body) {
              clonedDoc.body.appendChild(wrapper);
              wrapper.appendChild(clonedCard);
            }

            if (clonedDoc.body) {
              clonedDoc.body.style.margin = '0';
              clonedDoc.body.style.backgroundColor = '#f3f4f6';
            }
          }

          for (let i = 0; i < elements.length; i++) {
            const el = elements[i] as HTMLElement;

            // 2. oklch fixes for html2canvas parser
            const computedStyle = view.getComputedStyle(el);
            if (computedStyle.color.includes('oklch')) el.style.color = '#111827';
            if (computedStyle.backgroundColor.includes('oklch')) el.style.backgroundColor = '#FFFFFF';
            if (computedStyle.borderColor.includes('oklch')) el.style.borderColor = '#E5E7EB';

            // 3. Target QR code container for a specialized capture fix
            // html2canvas struggles with SVGs that have internal backgrounds/padding.
            // We move the background to the container DIV and strip it from the SVG.
            if (el.classList.contains('qr-code-container')) {
              const svg = el.querySelector('svg');
              if (svg) {
                // Transfer styles to the container
                el.style.backgroundColor = '#FFFFFF';
                el.style.padding = '10px'; // Consistent air around the QR
                el.style.borderRadius = '0'; // SQUARE corners for download as requested
                el.style.display = 'block';
                el.style.boxShadow = 'none';

                // Strip clipping-prone styles from the SVG
                svg.style.backgroundColor = 'transparent';
                svg.style.padding = '0';
                svg.style.margin = '0';
                svg.style.boxShadow = 'none';
                svg.style.overflow = 'visible';
                svg.style.borderRadius = '0'; // Square corners for the SVG too
                svg.setAttribute('overflow', 'visible');
              }
            }

            // Fix general clipping if not the QR container
            if (!el.classList.contains('qr-code-container') && computedStyle.boxShadow !== 'none') {
              el.style.boxShadow = 'none';
            }
            if (computedStyle.overflow === 'hidden' && !el.classList.contains('qr-code-container')) {
              el.style.overflow = 'visible';
            }
          }
        }
      });

      // Use Blob and ObjectURL instead of DataURL to prevent massive base64 strings in mobile prompts
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => {
          if (!result) {
            reject(new Error('Could not generate blob'));
            return;
          }
          resolve(result);
        }, 'image/png');
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const safeTitle = String(event.title || 'event').replace(/[^a-zA-Z0-9]/g, '_');
      link.download = `${safeTitle}_ticket_${ticketId}.png`;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Revoke the URL after a short delay to ensure the download has started
      setTimeout(() => URL.revokeObjectURL(url), 100);

      try {
        if (event?.id && ticketId) {
          trackTicketInteraction(event.id, ticketId, 'download', { source: 'ticket_modal' });
        }
      } catch {
        // Analytics failures are intentionally ignored
      }
    } catch (error) {
      console.error('Error downloading ticket:', error);
      alert('There was an error generating your ticket image with html2canvas. Please ensure your browser is up to date or try taking a screenshot.');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleAddToAppleWallet = async () => {
    try {
      setIsGeneratingPass(true);

      const qrValue = getQRValue();
      const st = formatMultiDayDate(event.start_date, event.end_date);
      const regAt = attendee.created_at ? new Date(attendee.created_at).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        hour12: true
      }) : 'N/A';

      await downloadAppleWalletPass({
        barcodeValue: qrValue,
        barcodeFormat: "QR",
        logoText: "Nexus Events",
        colorPreset: "dark",
        primaryFields: [
          {
            label: "Attendee",
            value: attendee.name || attendee.email
          }
        ],
        secondaryFields: [
          {
            label: "Event",
            value: event.title
          },
          {
            label: "Ticket Type",
            value: event.is_free ? "Free" : "Paid"
          }
        ],
        headerFields: [
          {
            label: "Date",
            value: st
          }
        ],
        backFields: [
          {
            label: "Location",
            value: event.location || "Online"
          },
          {
            label: "Register On",
            value: regAt
          }
        ]
      });

      toast({
        title: "Apple Wallet Pass Created",
        description: "Your ticket has been generated and is ready to be added to Apple Wallet.",
      });

      try {
        if (event?.id && ticketId) {
          trackTicketInteraction(event.id, ticketId, 'add_to_wallet', { source: 'ticket_modal' });
        }
      } catch {
        // Analytics failures are intentionally ignored
      }
    } catch (error: any) {
      console.error("Wallet Error:", error);
      toast({
        title: "Wallet Generation Failed",
        description: error.message || "Something went wrong while generating your pass.",
        variant: "destructive"
      });
    } finally {
      setIsGeneratingPass(false);
    }
  };





  const handleAddToGoogleWallet = async () => {
    try {
      setIsGoogleWalletLoading(true);
      await addToGoogleWallet({
        ticketId,
        attendee: {
          name: attendee.name,
          email: attendee.email,
          user_id: attendee.user_id,
        },
        event: {
          id: event.id,
          title: event.title,
          start_date: event.start_date,
          end_date: event.end_date,
          location: event.location,
          is_virtual: event.is_virtual,
          is_free: event.is_free,
          ticket_price: event.ticket_price,
          cover_image: event.cover_image,
        },
      });
      toast({
        title: 'Opening Google Wallet',
        description: "A new tab has opened — tap 'Save' to add your ticket to Google Wallet.",
      });
      try {
        if (event?.id && ticketId) {
          trackTicketInteraction(event.id, ticketId, 'add_to_wallet', { source: 'google_wallet' });
        }
      } catch {
        // Analytics failures are intentionally ignored
      }
    } catch (error: any) {
      console.error('Google Wallet Error:', error);
      toast({
        title: 'Google Wallet Failed',
        description: error.message || 'Something went wrong while generating your Google Wallet pass.',
        variant: 'destructive',
      });
    } finally {
      setIsGoogleWalletLoading(false);
    }
  };

  // Prevent background scroll when modal is open
  React.useEffect(() => {
    if (isVisible) {
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isVisible]);

  // Securely initialize Samsung Wallet cdata via backend
  React.useEffect(() => {
    if (isVisible && !isIOSDevice && attendee && event && ticketId) {
      const initializeSamsungWallet = async () => {
        try {
          if (generatedCdata) return;
          setSamsungWalletError(null);

          const cdata = await createSamsungWalletCdataToken(ticketId, attendee, event);
          setGeneratedCdata(cdata);
        } catch (e: any) {
          console.error("Samsung Wallet backend error:", e);
          setSamsungWalletError(e.message || "Key Generation Error");
        }
      };
      initializeSamsungWallet();
    }
  }, [isIOSDevice, isVisible, generatedCdata, attendee, event, ticketId]);

  // Handle Samsung SDK injection (Retries asynchronously independently)
  React.useEffect(() => {
    if (generatedCdata && !isIOSDevice && isVisible) {
      const waitAndInitializeSDK = () => {
        const w = window as any;
        const containerId = 'samsung-wallet-btn-container';
        const container = document.getElementById(containerId);

        if (container && w.samsungWallet && typeof w.samsungWallet.addButton === 'function') {
          // Clear current content completely to start fresh
          container.innerHTML = '';

          try {
            // Using a unique button ID for each call to bypass internal SDK caching
            const uniqueBtnId = `samsung-wallet-btn-${Date.now()}`;

            w.samsungWallet.addButton({
              partnerCode: "4145536827365138496",
              cardId: "3j1v7v08cbmg0",
              cdata: generatedCdata,
              RDClickUrl: "https://us-rd.mcsvc.samsung.com/statistics/click/addtowlt?ep=C50C3754FEB24833B30C10B275BB6AB8;cc=GC;ii=1287098641034510350;co=4145536827365138496;cp=1288017491089625089;si=24;pg=101212967375212546;pi=Aqz68EBXSx6Mv9jsaZxzaA;tp=4145537169258138240;li=0",
              RDImpressionUrl: "https://us-rd.mcsvc.samsung.com/statistics/impression/addtowlt?ep=C50C3754FEB24833B30C10B275BB6AB8;cc=GC;ii=1287098641034510350;co=4145536827365138496;cp=1288017491089625089;si=24;pg=101212967375212546;pi=Aqz68EBXSx6Mv9jsaZxzaA;tp=4145537169258138240;li=0",
              targetId: containerId,
              buttonId: uniqueBtnId
            });
          } catch (e: any) {
            console.error("Samsung Wallet SDK UI init error:", e);
          }
        } else {
          // Retry if the script hasn't loaded
          setTimeout(waitAndInitializeSDK, 500);
        }
      };

      // Add a slight delay to ensure the modal's DOM is stabilized
      const timer = setTimeout(waitAndInitializeSDK, 500);
      return () => clearTimeout(timer);
    }
  }, [generatedCdata, isIOSDevice, isVisible]);

  // Prevent background scroll when modal is open
  React.useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  // Trigger animation after component mounts and track ticket view once
  React.useEffect(() => {
    if (!isLoading && ticketData) {
      // Small delay to ensure DOM is ready
      const timer = setTimeout(() => {
        setIsVisible(true);

        // Track ticket view (best-effort, non-blocking)
        try {
          if (event?.id && ticketId) {
            trackTicketInteraction(event.id, ticketId, 'view', { source: 'ticket_modal' });
          }
        } catch {
          // Ignore analytics errors
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isLoading, ticketData, event?.id, ticketId]);

  // Show error if attendee data is missing
  if (!attendee || !attendee.email) {
    return (
      <div className="fixed inset-0 bg-black/20 dark:bg-black/40 backdrop-blur-md flex items-center justify-center z-50">
        <div className="bg-white dark:bg-gray-800 rounded-lg p-6 max-w-sm mx-4">
          <div className="text-center">
            <svg className="w-12 h-12 text-red-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Invalid Ticket Data</h3>
            <p className="text-gray-600 dark:text-gray-300 mb-4">Unable to load ticket information. Please try again or contact support.</p>
            <button
              onClick={handleBackToHome}
              className="bg-blue-600 dark:bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
            >
              Go Back
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="fixed inset-0 bg-black/20 dark:bg-black/40 backdrop-blur-md flex items-center justify-center z-50">
        <div className="bg-white dark:bg-gray-800 rounded-lg p-6">
          <div className="flex justify-center text-black">
            <Loader size="lg" />
          </div>
          <p className="text-gray-600 dark:text-gray-300 mt-2">Loading ticket...</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`fixed inset-0 bg-black/20 dark:bg-black/40 backdrop-blur-md flex ${isAndroidDevice ? 'items-start' : 'items-center'} justify-center z-50 p-4 overflow-y-auto`}
      onClick={(e) => {
        // Close ticket when clicking on the background
        if (e.target === e.currentTarget) {
          handleBackToHome();
        }
      }}
    >
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 flex items-center justify-between p-4 z-50">
        <div className="flex items-center">
          <button
            onClick={handleBackToHome}
            className="text-white mr-3 p-2 rounded-full hover:bg-white/10 transition-colors"
            aria-label="Close ticket view"
            type="button"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <span className="text-white text-lg font-medium">Your ticket</span>
        </div>
        <div className="flex items-center space-x-4">
          <button
            onClick={downloadTicketAsImage}
            disabled={isDownloading}
            className="text-white p-2 rounded-full hover:bg-white/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title="Download ticket as image"
            aria-label="Download ticket as image"
            type="button"
          >
            {isDownloading ? (
              <svg className="w-6 h-6 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            ) : (
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            )}
          </button>
        </div>
      </div>

      <div
        className={`bg-white dark:bg-gray-800 rounded-2xl overflow-hidden shadow-xl relative w-full max-w-sm mx-auto ${isAndroidDevice ? 'mt-24' : 'mt-0'} mb-24 sm:mb-8 border border-gray-200 dark:border-gray-700 transition-all duration-500 ease-out transform ${isVisible
          ? 'opacity-100 scale-100 translate-y-0'
          : 'opacity-0 scale-95 translate-y-4'
          }`}
        ref={ticketCardRef}
      >
        {/* Perforated cutouts - transparent to blend with background */}
        <div className="absolute left-0 top-1/2 transform -translate-y-1/2 w-4 h-4 bg-transparent rounded-full -ml-2"></div>
        <div className="absolute right-0 top-1/2 transform -translate-y-1/2 w-4 h-4 bg-transparent rounded-full -ml-2"></div>

        {/* Event Details Section */}
        <div className="p-6 relative">
          {/* Background Pattern */}
          <div className="absolute inset-0 opacity-5 dark:opacity-10">
            <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path d="M0 50 Q25 25 50 50 T100 50" stroke="currentColor" strokeWidth="0.5" fill="none" />
              <path d="M0 60 Q25 35 50 60 T100 60" stroke="currentColor" strokeWidth="0.5" fill="none" />
              <path d="M0 40 Q25 15 50 40 T100 40" stroke="currentColor" strokeWidth="0.5" fill="none" />
            </svg>
          </div>

          {/* Event Name */}
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-6">{event.title}</h1>

          {/* Event Details Grid */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div>
              <label className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Location</label>
              <p className="text-gray-900 dark:text-white font-medium">
                {event.is_virtual ? 'Online Event' : getLocationName(event.location)}
              </p>
            </div>
            <div>
              <label className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Date</label>
              <p className="text-gray-900 dark:text-white font-medium">{formatMultiDayDate(event.start_date, event.end_date)}</p>
            </div>
            <div>
              <label className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Time</label>
              <p className="text-gray-900 dark:text-white font-medium">{formatTime(event.start_date)}</p>
            </div>
            <div>
              <label className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Attendee</label>
              <p className="text-gray-900 dark:text-white font-medium">{attendee.name || attendee.email}</p>
            </div>
            <div>
              <label className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Ticket type</label>
              <p className="text-gray-900 dark:text-white font-medium">
                {event.is_free ? 'Free Admission' : 'Paid Ticket'}
              </p>
            </div>
            <div>
              <label className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Price</label>
              <p className="text-gray-900 dark:text-white font-medium">
                {event.is_free ? 'Free' : `₹${event.ticket_price}`}
              </p>
            </div>
          </div>
        </div>

        {/* Dashed Separator */}
        <div className="border-t-2 border-dashed border-gray-300 dark:border-gray-600 relative">
          <div className="absolute left-0 top-1/2 transform -translate-y-1/2 w-4 h-4 bg-transparent rounded-full -ml-2"></div>
          <div className="absolute right-0 top-1/2 transform -translate-y-1/2 w-4 h-4 bg-transparent rounded-full -mr-2"></div>
        </div>

        {/* QR Code Section */}
        <div className="p-6 flex items-center justify-between">
          <div className="flex-1">
            <div className="mb-2">
              <label className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Ticket ID</label>
              <p className="text-gray-900 dark:text-white font-medium">{getTicketId()}</p>
            </div>
            <div>
              <span className="text-xs text-gray-500 dark:text-gray-400">By </span>
              <span className="text-blue-600 dark:text-blue-400 font-medium">Nexus Events</span>
            </div>
          </div>
          <div className="ml-4 qr-code-container">
            <QRCodeComponent value={getQRValue()} size={96} />
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="absolute bottom-3 left-0 right-0 p-4 pt-8 w-full max-w-sm mx-auto flex justify-center gap-3 pointer-events-none">
        {/* Apple Wallet Button: Show on iOS OR on Desktop (not Android) */}
        {(isIOSDevice || (!isAndroidDevice && !isIOSDevice)) && (
          <button
            onClick={handleAddToAppleWallet}
            disabled={isGeneratingPass}
            aria-label="Add to Apple Wallet"
            title="Add to Apple Wallet"
            className="inline-flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed pointer-events-auto"
            type="button"
          >
            {isGeneratingPass ? (
              <Loader2 className="w-6 h-6 animate-spin text-gray-900" />
            ) : (
              <img
                src="/assets/icons/wallet/apple-wallet.svg"
                alt="Apple Wallet"
                className="h-12 w-auto object-contain"
              />
            )}
          </button>
        )}

        {/* Google & Samsung Section: Show on Android OR on Desktop (not iOS) */}
        {!isIOSDevice && (
          <div className="flex flex-col items-center gap-1 pointer-events-auto">
            {/* Google Wallet Button */}
            <button
              onClick={handleAddToGoogleWallet}
              disabled={isGoogleWalletLoading}
              aria-label="Add to Google Wallet"
              title="Add to Google Wallet"
              className="inline-flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              type="button"
            >
              {isGoogleWalletLoading ? (
                <div className="flex items-center justify-center h-12 px-6 bg-black text-white rounded-full text-sm font-medium border border-gray-700 shadow-md">
                  <Loader2 className="w-5 h-5 animate-spin mr-2" />
                  <span className="animate-pulse">Connecting Google...</span>
                </div>
              ) : (
                <img
                  src="/assets/icons/wallet/google-wallet.svg"
                  alt="Add to Google Wallet"
                  className="h-[42px] sm:h-[48px] w-auto object-contain shadow-sm rounded-full overflow-hidden"
                />
              )}
            </button>

            {/* Samsung Wallet Button: Only on Android */}
            {isAndroidDevice && (
              <div className="flex flex-col items-center">
                <div
                  id="samsung-wallet-btn-container"
                  className="inline-flex items-center justify-center min-h-[44px] min-w-[200px] relative overflow-hidden"
                >
                  {/* Samsung Wallet SDK will inject the button here */}
                </div>
                {samsungWalletError && (
                  <span className="text-[10px] text-red-500 mt-1 max-w-[180px] text-center leading-tight break-words">
                    {samsungWalletError}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default EventTicketView; 
