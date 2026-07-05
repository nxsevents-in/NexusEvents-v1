import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertCircle, CheckCircle, Clock } from 'lucide-react';
import { Loader } from '@/components/ui/loader';
import { useToast } from '@/components/ui/use-toast';

interface OfflinePaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventTitle: string;
  ticketPrice: number;
  offlineInstructions: string;
  onPaymentComplete: () => void;
}

const OfflinePaymentModal: React.FC<OfflinePaymentModalProps> = ({
  isOpen,
  onClose,
  eventTitle,
  ticketPrice,
  offlineInstructions,
  onPaymentComplete
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      // Call the payment complete callback
      await onPaymentComplete();
      
      toast({
        title: "Offline Payment Request Submitted",
        description: "Your payment request has been sent to the host for verification. You'll receive a notification once verified.",
      });
      
      onClose();
    } catch (error) {
      console.error('Error submitting offline payment:', error);
      toast({
        title: "Error",
        description: "Failed to submit payment request. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[95vw] max-w-[500px] mx-auto rounded-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Clock className="w-5 h-5 text-orange-500" />
            Offline Payment Request
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Event Info */}
          <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">Event:</p>
            <p className="font-bold text-gray-900 dark:text-gray-100 text-xl mb-3">{eventTitle}</p>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Amount:</p>
            <p className="font-bold text-gray-900 dark:text-gray-100 text-2xl">₹{ticketPrice}</p>
          </div>

          {/* Payment Instructions */}
          <div className="p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-blue-800 dark:text-blue-200">
                <p className="font-medium mb-1">Payment Instructions:</p>
                <p className="text-xs">{offlineInstructions}</p>
              </div>
            </div>
          </div>

          {/* Important Notice */}
          <div className="p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
            <div className="flex items-start gap-2">
              <Clock className="w-4 h-4 text-yellow-600 dark:text-yellow-400 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-yellow-800 dark:text-yellow-200">
                <p className="font-medium mb-1">Important:</p>
                <p className="text-xs">
                  After making the payment offline, click "Submit Request" below. The host will verify your payment and approve your registration. You'll receive a notification once verified.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 pt-4">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
            className="w-full sm:w-auto"
          >
            Cancel
          </Button>
          
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="bg-orange-600 hover:bg-orange-700 text-white w-full sm:w-auto"
          >
            {isSubmitting ? (
                              <Loader size="sm" className="text-white" />
            ) : (
              <>
                <CheckCircle className="w-4 h-4 mr-2" />
                Submit Request
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default OfflinePaymentModal;
