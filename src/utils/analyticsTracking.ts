import { supabase } from '@/integrations/supabase/client';

/**
 * Analytics tracking utility for NexusEvents
 * Provides functions to track event views, shares, and ticket interactions
 */

/**
 * Generate a fingerprint for anonymous users
 * @returns A fingerprint string
 */
const generateFingerprint = (): string => {
  // Create a fingerprint based on available browser information
  const components = [
    navigator.userAgent,
    navigator.language,
    screen.width,
    screen.height,
    screen.colorDepth,
    new Date().getTimezoneOffset()
  ];
  
  // Add canvas fingerprinting if available
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (ctx) {
      canvas.width = 200;
      canvas.height = 50;
      ctx.font = '18px Arial';
      ctx.fillText('NexusEvents Fingerprint', 10, 30);
      components.push(canvas.toDataURL());
    }
  } catch (e) {
    // Canvas might not be available
  }
  
  // Create a hash from the components
  let hash = 0;
  const str = components.join('|');
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0; // Convert to 32bit integer
  }
  
  return 'fp_' + Math.abs(hash).toString(36);
};

/**
 * Track an event view
 * @param eventId The ID of the event being viewed
 * @param referrer Optional referrer information
 * @param force Whether to force tracking even if debounce period hasn't elapsed
 */
export const trackEventView = async (eventId: string, referrer?: string, force: boolean = false): Promise<void> => {
  try {
    const currentPath = window.location.pathname;
    
    // Check if we're on the manage event page or any other non-detail page - if so, don't track
    // We want to track ONLY when the path is exactly /event/{eventId} with nothing after it
    const exactEventPathRegex = new RegExp(`^/event/${eventId}$`);
    const isExactEventPath = exactEventPathRegex.test(currentPath);
    
    if (!isExactEventPath) {
      // Not on the exact event details page, skip tracking
      return;
    }
    
    // Apply debouncing to prevent duplicate tracking
    const now = Date.now();
    const lastTracked = trackedEvents.get(eventId);
    
    // Skip if we've tracked this event recently and not forcing
    if (!force && lastTracked && (now - lastTracked) <= DEBOUNCE_TIME) {
      return;
    }
    
    // Reset the tracking timestamp only if we're actually going to track
    trackedEvents.set(eventId, now);
    
    // Get user information
    const { data: user } = await supabase.auth.getUser();
    const userId = user?.user?.id;
    
    // Generate fingerprint for anonymous users
    const fingerprint = generateFingerprint();
    const visitorId = userId || fingerprint;
    
    // Try to use the serverless function first
    try {
      const response = await fetch('/.netlify/functions/track-event-view', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          eventId,
          userId,
          fingerprint,
          referrer: referrer || document.referrer,
          userAgent: navigator.userAgent
        })
      });
      
      if (response.ok) {
        return; // Exit if successful
      }
      // If serverless function fails, continue to fallback
    } catch (e) {
      // Serverless function not available, falling back to direct DB access
    }
    
    // Fallback to direct database access if serverless function fails
    // Check if this visitor has already viewed this event
    const { data: existingViews, error: viewsError } = await supabase
      .from('analytics_event_views')
      .select('id, view_count')
      .eq('event_id', eventId)
      .eq('visitor_id', visitorId)
      .maybeSingle();
      
    if (viewsError) {
      // Try to create the table if it doesn't exist
      await createAnalyticsTable();
    }
    
    if (existingViews) {
      // Update existing view count
      await supabase
        .from('analytics_event_views')
        .update({
          view_count: (existingViews.view_count || 0) + 1,
          last_viewed_at: new Date().toISOString(),
          user_agent: navigator.userAgent,
          updated_at: new Date().toISOString()
        })
        .eq('id', existingViews.id);
    } else {
      // Create new view record
      await supabase
        .from('analytics_event_views')
        .insert({
          event_id: eventId,
          user_id: userId,
          visitor_id: visitorId,
          view_count: 1,
          referrer: referrer || document.referrer,
          user_agent: navigator.userAgent
        });
    }
  } catch (error) {
    // Fail silently - analytics should not break the user experience
  }
};

/**
 * Create the analytics_event_views table if it doesn't exist
 */
const createAnalyticsTable = async (): Promise<void> => {
  try {
    // Check if the table exists
    const { error: checkError } = await supabase.rpc('check_table_exists', {
      table_name: 'analytics_event_views'
    });
    
    if (checkError) {
      // Try to create the table using direct SQL
      await supabase.rpc('create_analytics_views_table');
    }
  } catch (error) {
    // Fail silently
  }
};

/**
 * Track an event share
 * @param eventId The ID of the event being shared
 * @param platform The platform where the event is being shared
 * @param shareUrl Optional URL that was shared
 */
export const trackEventShare = async (
  eventId: string, 
  platform: 'facebook' | 'twitter' | 'whatsapp' | 'email' | 'copy' | 'other',
  shareUrl?: string
): Promise<void> => {
  try {
    
    // Get user information
    const { data: user } = await supabase.auth.getUser();
    const userId = user?.user?.id;
    
    // Generate fingerprint for anonymous users
    const fingerprint = generateFingerprint();
    const visitorId = userId || fingerprint;
    
    
    // Try to use the serverless function first
    try {
      const response = await fetch('/.netlify/functions/track-event-share', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          eventId,
          userId,
          visitorId,
          platform,
          shareUrl,
          userAgent: navigator.userAgent
        })
      });
      
      if (response.ok) {
        return; // Exit if successful
      } else {
        const errorData = await response.json().catch(() => ({}));
      }
      // If serverless function fails, continue to fallback
    } catch (e) {
    }
    
    // Fallback to direct database access
    
    // First try without visitor_id to avoid schema cache issues
    const { data, error } = await supabase
      .from('analytics_event_shares')
      .insert({
        event_id: eventId,
        user_id: userId,
        platform,
        share_url: shareUrl
      });
      
    if (error) {
      
      // If the error is related to visitor_id, try again without it
      if (error.message && error.message.includes('visitor_id')) {
        const { data: retryData, error: retryError } = await supabase
          .from('analytics_event_shares')
          .insert({
            event_id: eventId,
            user_id: userId,
            platform,
            share_url: shareUrl
          });
          
        if (retryError) {
        } else {
        }
      }
    } else {
    }
  } catch (error) {
    // Fail silently - analytics should not break the user experience
  }
};

/**
 * Track a ticket interaction
 * @param eventId The ID of the event
 * @param ticketId The ID of the ticket
 * @param interactionType The type of interaction
 * @param metadata Optional additional data about the interaction
 */
export const trackTicketInteraction = async (
  eventId: string,
  ticketId: string,
  interactionType: 'view' | 'download' | 'share' | 'add_to_wallet' | 'other',
  metadata?: Record<string, any>
): Promise<void> => {
  try {
    if (!eventId) return;
    const { data: user } = await supabase.auth.getUser();
    const userId = user?.user?.id;
    const isValidUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
    const safeTicketId = ticketId && isValidUuid(ticketId) ? ticketId : null;
    const safeMetadata = {
      ...(metadata || {}),
      ...(safeTicketId ? {} : { fallback_ticket_id: ticketId || null })
    };

    await supabase
      .from('analytics_ticket_interactions')
      .insert({
        event_id: eventId,
        ticket_id: safeTicketId,
        user_id: userId,
        interaction_type: interactionType,
        metadata: safeMetadata
      });
  } catch (error) {
    // Fail silently - analytics should not break the user experience
  }
};

/**
 * Track an event check-in
 * @param eventId The ID of the event
 * @param attendeeId The ID of the attendee record
 * @param checkInMethod The method used for check-in
 * @param isEarlyCheckIn Whether this is an early check-in
 */
export const trackEventCheckIn = async (
  eventId: string,
  attendeeId: string,
  checkInMethod: 'qr' | 'manual' | 'other',
  isEarlyCheckIn: boolean = false,
  checkInDay: number = 1
): Promise<void> => {
  try {
    const { data: user } = await supabase.auth.getUser();
    const userId = user?.user?.id;
    
    await supabase
      .from('event_check_ins')
      .insert({
        event_id: eventId,
        attendee_id: attendeeId,
        user_id: userId,
        checked_in_by: userId,
        check_in_method: checkInMethod,
        is_early_check_in: isEarlyCheckIn,
        check_in_day: checkInDay
      });
  } catch (error) {
    // Fail silently - analytics should not break the user experience
  }
};

// Store previously tracked events to prevent duplicate tracking
const trackedEvents = new Map<string, number>();
const DEBOUNCE_TIME = 30 * 60 * 1000; // 30 minutes in milliseconds

/**
 * Initialize analytics tracking for the current page
 * This should be called on initial page load
 */
export const initAnalytics = (): void => {
  // Set up global error tracking
  const originalOnError = window.onerror;
  window.onerror = (message, source, lineno, colno, error) => {
    // Call original handler if it exists
    if (originalOnError) {
      originalOnError.apply(window, [message, source, lineno, colno, error]);
    }
    
    // Don't prevent default error handling
    return false;
  };
};

export default {
  trackEventView,
  trackEventShare,
  trackTicketInteraction,
  trackEventCheckIn,
  initAnalytics
};
