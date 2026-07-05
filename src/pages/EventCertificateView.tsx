import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Loader } from '@/components/ui/loader';
import { Download, ShieldAlert, ChevronLeft, ChevronRight } from 'lucide-react';
import { toPng } from 'html-to-image';
import { DotLottieReact } from '@lottiefiles/dotlottie-react';

const isUuid = (id: string | undefined) => {
  if (!id) return false;
  const regex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return regex.test(id);
};

export default function EventCertificateView() {
  const { eventId, attendeeId } = useParams();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [certConfig, setCertConfig] = useState<any>(null);
  const [allCertificates, setAllCertificates] = useState<{name: string, isMain: boolean}[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  
  const certificateRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [viewScale, setViewScale] = useState(1);
  const [certHeight, setCertHeight] = useState(600); // Default placeholder height

  useEffect(() => {
    loadCertificateData();
    const link = document.createElement('link');
    link.href = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@400;700&family=Dancing+Script:wght@400;700&family=Playfair+Display:ital,wght@0,400;0,700;1,400&family=Montserrat:wght@400;600&display=swap';
    link.rel = 'stylesheet';
    document.head.appendChild(link);
    return () => { document.head.removeChild(link); };
  }, [eventId, attendeeId]);

  // Responsive scaling logic
  useEffect(() => {
    const updateScale = () => {
      if (!containerRef.current) return;
      const availableWidth = containerRef.current.offsetWidth;
      // We base scaling on an 800px reference width
      if (availableWidth < 800) {
        setViewScale(availableWidth / 800);
      } else {
        setViewScale(1);
      }
    };

    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [isLoading]);

  const loadCertificateData = async () => {
    if (!eventId) return;

    try {
      setIsLoading(true);
      setError(null);

      // 1. Resolve Event ID if it's a slug
      let resolvedEventId = eventId;
      if (!isUuid(eventId)) {
        const { data: eventData, error: eventErr } = await supabase
          .from('events')
          .select('id')
          .eq('slug', eventId)
          .maybeSingle();
        
        if (eventErr || !eventData) throw new Error('Event not found.');
        resolvedEventId = eventData.id;
      }

      // 2. Identify the attendee ID we should use
      let effectiveAttendeeId = attendeeId;

      if (!effectiveAttendeeId) {
        // No attendeeId in URL, try to find the one for the current user
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) {
          throw new Error('Please log in to view your certificate.');
        }

        const { data: attendeeRecord, error: attendeeFetchErr } = await supabase
          .from('event_attendees')
          .select('id')
          .eq('event_id', resolvedEventId)
          .eq('user_id', session.user.id)
          .maybeSingle();

        if (attendeeFetchErr || !attendeeRecord) {
          throw new Error('No registration found for this event. Please ensure you have RSVPed.');
        }
        effectiveAttendeeId = attendeeRecord.id;
      }

      // Validate the resulting ID is a UUID
      if (!isUuid(effectiveAttendeeId)) {
        throw new Error('Invalid certificate reference.');
      }

      // 3. Load Certificate Template Configuration
      const { data: configData, error: configError } = await supabase
        .from('event_certificates')
        .select('*')
        .eq('event_id', resolvedEventId)
        .maybeSingle();
        
      if (configError || !configData) {
        throw new Error('Certificates are not yet available for this event.');
      }
      
      // NEW: Check if certificate is active
      if (!configData.is_active) {
        throw new Error('Certificates are currently disabled by the event organizer.');
      }
      
      setCertConfig(configData);

      // 4. Load Attendee Data for rendering
      const { data: attendeeData, error: attendeeError } = await supabase
        .from('event_attendees')
        .select('user_id')
        .eq('id', effectiveAttendeeId)
        .eq('event_id', resolvedEventId)
        .maybeSingle();

      if (attendeeError || !attendeeData) {
        throw new Error('Invalid certificate link or registration not found.');
      }
      
      const { data: profile, error: profileErr } = await supabase
        .from('profiles')
        .select('full_name, email')
        .eq('user_id', attendeeData.user_id)
        .maybeSingle();
        
      if (profileErr || !profile) {
        throw new Error('Profile details could not be retrieved.');
      }

      // NEW: Check if "Only Checked-in" is enabled
      if (configData.only_checked_in) {
        const { data: checkInData, error: checkInError } = await supabase
          .from('event_check_ins')
          .select('id')
          .eq('attendee_id', effectiveAttendeeId)
          .maybeSingle();
          
        if (checkInError || !checkInData) {
          throw new Error('Certificates are only available to attendees who have checked in to the event.');
        }
      }

      const mainName = profile.full_name || profile.email || 'Participant';
      
      // 5. Load Additional Certificates for this attendee
      const { data: addData } = await supabase
        .from('event_additional_certificates')
        .select('full_name')
        .eq('attendee_id', effectiveAttendeeId)
        .eq('event_id', resolvedEventId);
      
      const combined = [
        { name: mainName, isMain: true },
        ...(addData?.map(c => ({ name: c.full_name, isMain: false })) || [])
      ];
      
      setAllCertificates(combined);
      
    } catch (err: any) {
      console.error('Certificate View Error:', err);
      setError(err.message || 'Failed to load certificate');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!certificateRef.current || !certConfig) return;
    
    try {
      setIsDownloading(true);
      // Wait a moment for fonts/images to fully render if needed
      await new Promise(res => setTimeout(res, 800));
      
      const dataUrl = await toPng(certificateRef.current, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: '#ffffff',
      });
      
      // Convert Data URL to Blob for cleaner download on mobile (especially iOS)
      const resp = await fetch(dataUrl);
      const blob = await resp.blob();
      const blobUrl = URL.createObjectURL(blob);
      
      const link = document.createElement('a');
      link.download = `certificate_${allCertificates[activeIndex].name.replace(/\s+/g, '_')}.png`;
      link.href = blobUrl;
      link.click();

      // Clean up
      setTimeout(() => URL.revokeObjectURL(blobUrl), 100);
    } catch (err) {
      console.error('Download error:', err);
    } finally {
      setIsDownloading(false);
    }
  };

  const onImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalHeight, naturalWidth } = e.currentTarget;
    // Calculate display height based on aspect ratio and 800px width
    const ratio = naturalHeight / naturalWidth;
    setCertHeight(800 * ratio);
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen bg-gray-50 dark:bg-gray-900">
        <Loader size="lg" />
      </div>
    );
  }

  if (error || !certConfig) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50 dark:bg-gray-900 p-4">
        <ShieldAlert className="w-16 h-16 text-red-500 mb-4" />
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Oops!</h1>
        <p className="text-gray-600 dark:text-gray-400 text-center">{error || 'Certificate not found'}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full relative bg-gray-50/50 dark:bg-gray-900 pt-20 pb-12 px-4 sm:px-6 lg:px-8 flex flex-col items-center overflow-hidden">
      {/* Confetti Animation Layer */}
      <div className="fixed inset-0 pointer-events-none z-[100] flex items-center justify-center">
        <DotLottieReact
          src="/assets/animations/confetti-animation.lottie"
          autoplay
          loop={false}
          style={{ width: '100%', height: '100%' }}
        />
      </div>

      {/* Teal Glow Right */}
      <div
        className="pointer-events-none absolute inset-0 z-0 dark:opacity-30"
        style={{
          backgroundImage: `
            radial-gradient(
              circle at top right,
              rgba(56, 193, 182, 0.5),
              transparent 70%
            )
          `,
          filter: "blur(80px)",
          backgroundRepeat: "no-repeat",
        }}
      />
      
      <div className="max-w-4xl w-full text-center mb-8 relative z-10">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white sm:text-4xl">
          {allCertificates.length > 1 ? 'Your Team Certificates' : 'Your Participation Certificate'}
        </h1>
        <p className="mt-3 text-base text-gray-500 dark:text-gray-400 text-center max-w-2xl mx-auto px-4">
          Congratulations! {allCertificates.length > 1 ? 'Here are the certificates for your team.' : `Here is your official certificate, ${allCertificates[activeIndex]?.name}.`}
        </p>
      </div>

      {allCertificates.length > 1 && (
        <div className="flex items-center gap-4 mb-6">
          <Button 
            variant="outline" 
            size="icon" 
            onClick={() => setActiveIndex(prev => (prev > 0 ? prev - 1 : allCertificates.length - 1))}
            className="rounded-full h-10 w-10 border-gray-200 dark:border-gray-800"
          >
            <ChevronLeft className="w-5 h-5" />
          </Button>
          <div className="flex flex-col items-center">
             <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-widest mb-1">
               Recipient {activeIndex + 1} of {allCertificates.length}
             </span>
             <h3 className="text-lg font-bold text-gray-900 dark:text-white">{allCertificates[activeIndex].name}</h3>
          </div>
          <Button 
            variant="outline" 
            size="icon" 
            onClick={() => setActiveIndex(prev => (prev < allCertificates.length - 1 ? prev + 1 : 0))}
            className="rounded-full h-10 w-10 border-gray-200 dark:border-gray-800"
          >
            <ChevronRight className="w-5 h-5" />
          </Button>
        </div>
      )}

      <div ref={containerRef} className="w-full max-w-4xl flex flex-col items-center">
        {/* The Scaling Wrapper */}
        <div 
          style={{ 
            width: '800px',
            height: `${certHeight}px`,
            transform: `scale(${viewScale})`,
            transformOrigin: 'top center',
            marginBottom: `${certHeight * (viewScale - 1)}px` // Compares height after scaling
          }}
          className="relative"
        >
          {/* The Certificate Container (Reference size 800px) */}
          <div 
            className="relative bg-white shadow-[0_30px_60px_-15px_rgba(0,0,0,0.3)] dark:shadow-[0_30px_60px_-15px_rgba(0,0,0,0.5)] rounded-sm"
            ref={certificateRef}
            style={{ width: '800px', height: `${certHeight}px`, position: 'relative' }}
          >
            <img 
              src={certConfig.template_url} 
              alt="Certificate Background" 
              crossOrigin="anonymous"
              onLoad={onImageLoad}
              className="w-full h-auto block" 
              style={{ width: '800px' }}
            />
            <div
              className="absolute flex items-center justify-center pointer-events-none"
              style={{
                left: `${certConfig.name_x}%`,
                top: `${certConfig.name_y}%`,
                width: `${certConfig.name_width}%`,
                height: `${certConfig.name_height}%`,
              }}
            >
              <span
                style={{
                  fontSize: `${certConfig.font_size}px`,
                  color: certConfig.font_color,
                  fontFamily: certConfig.font_family || 'Inter, sans-serif',
                  fontWeight: 'bold',
                  whiteSpace: 'nowrap',
                  textAlign: 'center'
                }}
              >
                {allCertificates[activeIndex]?.name}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 flex justify-center w-full px-4">
        <Button 
          onClick={handleDownload} 
          disabled={isDownloading} 
          className="w-full sm:w-auto px-10 bg-gray-900 dark:bg-white text-white dark:text-gray-900 hover:opacity-90 transition-opacity rounded-lg text-sm h-11"
        >
          {isDownloading ? <Loader size="sm" className="mr-2" /> : <Download className="w-4 h-4 mr-2" />}
          Download
        </Button>
      </div>
    </div>
  );
}
