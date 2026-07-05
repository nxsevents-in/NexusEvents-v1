import React, { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { X, Camera, Type, RefreshCw, List, Settings, ExternalLink, UserCheck } from 'lucide-react';
import QrScanner from 'qr-scanner';
import { toast } from 'sonner';

interface EnhancedQRScannerProps {
  onScan: (data: string) => void;
  onClose: () => void;
  eventId?: string;
  isPaused?: boolean;
  title?: string;
  subtitle?: string;
  checkedInCount?: number;
  totalAttendees?: number;
  onViewList?: () => void;
  lastCheckIn?: {
    name: string;
    time: string;
  } | null;
  currentDay?: number;
  isMultiDay?: boolean;
}

const EnhancedQRScanner: React.FC<EnhancedQRScannerProps> = ({ 
  onScan, 
  onClose, 
  isPaused = false,
  title = "Event Check-in",
  subtitle = new Date().toLocaleString(),
  checkedInCount = 0,
  totalAttendees = 0,
  onViewList,
  lastCheckIn,
  currentDay = 1,
  isMultiDay = false
}) => {
  const [activeMode, setActiveMode] = useState<'scan' | 'manual'>('scan');
  const [manualTicketId, setManualTicketId] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [retryTrigger, setRetryTrigger] = useState(0);
  const [errorDetails, setErrorDetails] = useState<string | null>(null);
  const [cameras, setCameras] = useState<Array<{ id: string; label: string }>>([]);
  const [activeCameraId, setActiveCameraId] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<QrScanner | null>(null);

  const isProcessingRef = useRef(false);

  // Handle Pause/Resume based on isPaused prop
  useEffect(() => {
    if (scannerRef.current && isScanning) {
      if (isPaused) {
        scannerRef.current.pause();
      } else {
        scannerRef.current.start();
        isProcessingRef.current = false;
      }
    }
  }, [isPaused, isScanning]);

  // Handle Scanner Initialization
  useEffect(() => {
    // Initial attempt to start scanner
    if (activeMode === 'scan') {
      initScanner(activeCameraId || 'environment');
    }

    return () => {
      if (scannerRef.current) {
        scannerRef.current.destroy();
        scannerRef.current = null;
      }
      setIsScanning(false);
    };
  }, [activeMode]);

  const initScanner = async (preferredId?: string) => {
    if (!videoRef.current) return;
    setIsInitializing(true);
    setErrorDetails(null);

    try {
      // Icebreaker only on first mount or if no ID specified
      if (!preferredId || preferredId === 'environment') {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { facingMode: 'environment' } 
          });
          stream.getTracks().forEach(track => track.stop());
        } catch (permErr: any) {
          if (permErr.name === 'NotAllowedError' || permErr.name === 'PermissionsPolicyError') {
            setErrorDetails('Camera blocked by browser security. Hint: If you are in a preview, try "Open in New Tab".');
            setIsScanning(false);
            setIsInitializing(false);
            return;
          }
        }
      }

      const qrScanner = new QrScanner(videoRef.current, (result) => {
        if (isProcessingRef.current || isPaused) return;
        isProcessingRef.current = true;
        onScan(result.data);
        setTimeout(() => { isProcessingRef.current = false; }, 1000);
      }, {
        preferredCamera: (preferredId || 'environment') as any,
        maxScansPerSecond: 10,
      });

      await qrScanner.start();
      
      scannerRef.current = qrScanner;
      setIsScanning(true);
      // Populate camera list with explicit label request
      const devices = await QrScanner.listCameras(true);
      if (devices && devices.length) {
        setCameras(devices.map(d => ({ id: d.id, label: d.label })));
        // @ts-ignore
        setActiveCameraId(qrScanner?._activeCamera?.id || devices[0].id);
      } else {
        // Fallback for some Android browsers that wait for active stream
        setTimeout(async () => {
          const reDevices = await QrScanner.listCameras(true);
          if (reDevices && reDevices.length) {
            setCameras(reDevices.map(d => ({ id: d.id, label: d.label })));
          }
        }, 1000);
      }
      setIsInitializing(false);

    } catch (err: any) {
      try {
        if (scannerRef.current) {
          scannerRef.current.destroy();
        }
        
        const qrScanner = new QrScanner(videoRef.current, (result) => {
          if (isProcessingRef.current || isPaused) return;
          isProcessingRef.current = true;
          onScan(result.data);
          setTimeout(() => { isProcessingRef.current = false; }, 1000);
        }, { maxScansPerSecond: 10 });

        await qrScanner.start();
        
        scannerRef.current = qrScanner;
        setIsScanning(true);
        setIsInitializing(false);
      } catch (fallBackErr: any) {
        if (fallBackErr.toString().includes('not found') || fallBackErr.name === 'NotFoundError') {
          setErrorDetails('No camera hardware detected. Please ensure your camera is connected.');
        } else {
          setErrorDetails(fallBackErr.message || String(fallBackErr));
        }
        setIsScanning(false);
        setIsInitializing(false);
      }
    }
  };


  const handleManualSubmit = () => {
    if (!manualTicketId.trim()) {
      toast.error('Please enter details');
      return;
    }
    onScan(`manual:${manualTicketId.trim()}`);
  };

  const progress = totalAttendees > 0 ? (checkedInCount / totalAttendees) * 100 : 0;

  return (
    <div className="fixed inset-0 bg-white/95 dark:bg-black/95 z-50 flex flex-col overflow-hidden backdrop-blur-sm">
      
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200/50 dark:border-gray-800/50 bg-white/50 dark:bg-black/50 z-10">
        <div className="flex flex-col">
          <h1 className="text-xl font-bold text-gray-900 dark:text-white truncate max-w-[200px] sm:max-w-md">
            {title}
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">
            {subtitle}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-9 w-9 rounded-xl text-gray-400 hover:text-red-600 dark:text-gray-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all duration-200"
            onClick={onClose}
          >
            <X className="w-5 h-5" />
          </Button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto flex flex-col items-center p-4 sm:p-6 gap-6 w-full max-w-2xl mx-auto">
        
        {/* Camera Container */}
        <div className="relative w-full aspect-square sm:aspect-video rounded-xl overflow-hidden shadow-2xl border border-gray-200 dark:border-gray-800 bg-black">
          {activeMode === 'scan' ? (
            <>
              <video 
                ref={videoRef} 
                className="w-full h-full object-cover"
                playsInline
                autoPlay
                muted
              />
              
              {/* Scan region visualization (Subtle) */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="relative w-64 h-64 sm:w-80 sm:h-80 border border-white/20 rounded-2xl">
                  {/* Rounded Corners */}
                  <div className="absolute -top-[1px] -left-[1px] w-6 h-6 border-t-2 border-l-2 border-white rounded-tl-2xl shadow-[0_0_8px_white]"></div>
                  <div className="absolute -top-[1px] -right-[1px] w-6 h-6 border-t-2 border-r-2 border-white rounded-tr-2xl shadow-[0_0_8px_white]"></div>
                  <div className="absolute -bottom-[1px] -left-[1px] w-6 h-6 border-b-2 border-l-2 border-white rounded-bl-2xl shadow-[0_0_8px_white]"></div>
                  <div className="absolute -bottom-[1px] -right-[1px] w-6 h-6 border-b-2 border-r-2 border-white rounded-br-2xl shadow-[0_0_8px_white]"></div>
                  
                  {isScanning && !isPaused && (
                    <div className="absolute top-0 left-0 right-0 h-[1.5px] bg-white shadow-[0_0_15px_white] animate-scan-fast"></div>
                  )}
                </div>
              </div>

              {isPaused && (
                <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px] flex items-center justify-center z-20 transition-all">
                  <div className="bg-white/10 px-4 py-2 rounded-full border border-white/20 text-white text-[10px] font-bold tracking-widest uppercase">Paused</div>
                </div>
              )}
            </>
          ) : (
            <div className="w-full h-full bg-white dark:bg-gray-900 flex flex-col items-center justify-center p-8">
              <div className="w-16 h-16 bg-blue-50 dark:bg-blue-900/10 rounded-2xl flex items-center justify-center mb-4">
                <Type className="w-8 h-8 text-blue-600 dark:text-blue-400" />
              </div>
              <h2 className="text-xl font-bold mb-1">Manual Entry</h2>
              <p className="text-xs text-gray-500 mb-6 text-center">Enter ticket ID or guest email</p>
              
              <div className="w-full max-w-xs space-y-3">
                <Input
                  type="text"
                  placeholder="Ticket ID or Email"
                  value={manualTicketId}
                  onChange={(e) => setManualTicketId(e.target.value)}
                  className="h-12 text-center rounded-xl font-mono text-sm"
                  onKeyDown={(e) => e.key === 'Enter' && handleManualSubmit()}
                />
                <Button 
                  onClick={handleManualSubmit}
                  className="w-full h-11 rounded-xl font-semibold bg-blue-600 hover:bg-blue-700 text-sm"
                >
                  Confirm
                </Button>
              </div>
            </div>
          )}

          {isInitializing && activeMode === 'scan' && (
            <div className="absolute inset-0 bg-gray-950 flex flex-col items-center justify-center p-6 text-center z-40">
              <RefreshCw className="w-10 h-10 text-blue-500 animate-spin mb-4" />
              <p className="text-white font-medium">Setting up sensor...</p>
            </div>
          )}

          {!isScanning && !isInitializing && activeMode === 'scan' && (
            <div className="absolute inset-0 bg-gray-950 flex flex-col items-center justify-center p-6 text-center z-40">
              <div className="w-16 h-16 bg-red-900/20 rounded-2xl flex items-center justify-center mb-4">
                <Camera className="w-8 h-8 text-red-500" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">Camera Access Required</h3>
              <p className="text-sm text-gray-400 mb-2 max-w-[200px]">We need camera permission to scan QR codes.</p>
              {errorDetails && (
                <p className="text-[10px] text-red-400 font-mono mb-6 bg-red-950/50 px-2 py-1 rounded border border-red-900/30">
                  {errorDetails}
                </p>
              )}
              <div className="flex flex-col gap-3 w-full max-w-[200px]">
                <Button 
                  onClick={() => initScanner()} 
                  variant="default"
                  className="rounded-xl bg-blue-600 hover:bg-blue-700 h-11 font-bold"
                >
                  Allow Access
                </Button>
                <p className="text-[10px] text-gray-500">
                  Hint: Check browser site settings if no popup appears.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Stats Card (Matched to Overview Style) */}
        <div className="w-full bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl border border-gray-200/50 dark:border-gray-800/50 p-5 shadow-sm text-left">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 uppercase tracking-wider opacity-60">
              {isMultiDay ? `Day ${currentDay} — At a Glance` : 'At a Glance'}
            </h3>
            {lastCheckIn && (
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 px-2 py-0.5 rounded-full">
                <UserCheck className="w-3 h-3" />
                MOST RECENT: {lastCheckIn.name.toUpperCase()}
              </div>
            )}
          </div>

          <div className="text-2xl font-bold text-green-600 dark:text-green-400 mb-3">{checkedInCount} Checked In</div>
          
          <div className="h-2 w-full bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden mb-3">
            <div 
              className="h-full bg-green-500 transition-all duration-700 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-xs font-medium">
            <div className="flex items-center gap-1.5 text-gray-600 dark:text-gray-400">
              <span className="w-1.5 h-1.5 rounded-full bg-gray-400"></span>
              <span>{totalAttendees} Registered</span>
            </div>
            <button 
              onClick={onClose}
              className="text-gray-400 hover:text-gray-900 dark:hover:text-white flex items-center gap-1 transition-colors"
            >
              Manage Event Page
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>
        </div>

      </div>


      <style>{`
        @keyframes scan-line-v2 {
          0% { top: 10%; opacity: 0; }
          10% { opacity: 1; }
          90% { opacity: 1; }
          100% { top: 90%; opacity: 0; }
        }
        .animate-scan-line-v2 {
          animation: scan-line-v2 2s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
};

export default EnhancedQRScanner;