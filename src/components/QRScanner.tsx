import React, { useEffect, useState, useRef } from 'react';
import QrScanner from 'qr-scanner';
import { Button } from '@/components/ui/button';
import { X, AlertCircle } from 'lucide-react';
import { Loader } from '@/components/ui/loader';

interface QRScannerProps {
  onScan: (data: string) => void;
  onClose: () => void;
}

const QRScanner: React.FC<QRScannerProps> = ({ onScan, onClose }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<QrScanner | null>(null);

  useEffect(() => {
    // Wait for the component to be fully mounted
    const timer = setTimeout(() => {
      if (videoRef.current) {
        initializeScanner();
      }
    }, 500);

    return () => {
      clearTimeout(timer);
      if (scannerRef.current) {
        scannerRef.current.destroy();
        scannerRef.current = null;
      }
    };
  }, []);

  const initializeScanner = async () => {
    if (!videoRef.current) {
      console.error('Video ref not available');
      return;
    }

    try {
      const qrScanner = new QrScanner(
        videoRef.current,
        (result) => {
          onScan(result.data);
        },
        {
          highlightScanRegion: true,
          highlightCodeOutline: true,
        }
      );

      await qrScanner.start();
      scannerRef.current = qrScanner;
      setIsScanning(true);
      setIsLoading(false);
    } catch (err: any) {
      console.error('Scanner initialization error:', err);
      setError(err.message || 'Failed to initialize camera scanner');
      setIsLoading(false);
    }
  };

  const handleTestScan = () => {
    const testData = `eventId:test@example.com`;
    onScan(testData);
  };

  const retryScanner = () => {
    setError(null);
    setIsLoading(true);
    
    if (scannerRef.current) {
      scannerRef.current.destroy();
      scannerRef.current = null;
    }
    
    setTimeout(() => {
      initializeScanner();
    }, 200);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-lg w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Camera Access</h3>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        <div className="p-4">
          {isLoading && (
            <div className="text-center py-8">
              <Loader size="lg" className="mx-auto mb-3 text-blue-600 dark:text-blue-400" />
              <p className="text-gray-600 dark:text-gray-400">Initializing camera scanner...</p>
            </div>
          )}

          {error && (
            <div className="text-center py-8">
              <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-3" />
              <p className="text-red-600 dark:text-red-400 font-medium mb-2">Scanner Error</p>
              <p className="text-gray-600 dark:text-gray-400 text-sm mb-4">{error}</p>
              
              <div className="space-y-2">
                <Button onClick={retryScanner} className="w-full">
                  Try Again
                </Button>
              </div>
            </div>
          )}

          {!isLoading && !error && (
            <div className="space-y-4">
              <div className="text-center mb-4">
                <p className="text-gray-600 dark:text-gray-400 text-sm">
                  Point your camera at a QR code to scan
                </p>
              </div>

              <div className="relative aspect-square w-full bg-black rounded-lg overflow-hidden border-2 border-gray-200 dark:border-gray-700">
                <video 
                  ref={videoRef} 
                  className="w-full h-full object-cover"
                  playsInline
                  muted
                />
              </div>

              <div className="space-y-2">
                <Button onClick={handleTestScan} className="w-full">
                   Test QR Scan (Simulated)
                </Button>
                <Button onClick={onClose} variant="outline" className="w-full">
                  Close Scanner
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default QRScanner; 