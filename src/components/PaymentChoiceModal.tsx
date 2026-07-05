import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { CreditCard, Clock, Smartphone } from 'lucide-react';

interface PaymentChoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventTitle: string;
  ticketPrice: number;
  onUPISelected: () => void;
  onOfflineSelected: () => void;
}

const PaymentChoiceModal: React.FC<PaymentChoiceModalProps> = ({
  isOpen,
  onClose,
  eventTitle,
  ticketPrice,
  onUPISelected,
  onOfflineSelected,
}) => {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[95vw] max-w-[500px] mx-auto rounded-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <CreditCard className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            Choose Payment Method
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Event Info */}
          <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Event:</p>
            <p className="font-medium text-gray-900 dark:text-gray-100 text-sm">{eventTitle}</p>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Amount: ₹{ticketPrice}</p>
          </div>

          {/* Payment Options */}
          <div className="space-y-3">
            <Button
              onClick={onUPISelected}
              className="w-full h-16 bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/30 text-gray-900 dark:text-gray-100 border border-blue-200 dark:border-blue-800 flex items-center justify-start gap-3 p-4 relative"
            >
              <Smartphone className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              <div className="text-left">
                <p className="font-medium">Pay with UPI</p>
                <p className="text-sm text-gray-600 dark:text-gray-400">Convenient payment via UPI apps</p>
              </div>
              <div className="absolute top-1 right-1">
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-200">
                  Convenient
                </span>
              </div>
            </Button>

            <Button
              onClick={onOfflineSelected}
              className="w-full h-16 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-900 dark:text-gray-100 border border-gray-200 dark:border-gray-600 flex items-center justify-start gap-3 p-4"
            >
              <Clock className="w-6 h-6 text-gray-600 dark:text-gray-400" />
              <div className="text-left">
                <p className="font-medium">Pay Offline</p>
                <p className="text-sm text-gray-600 dark:text-gray-400">Pay at counter or contact host</p>
              </div>
            </Button>
          </div>

          {/* Info */}
          <div className="p-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg">
            <p className="text-sm text-gray-700 dark:text-gray-300">
              <strong>UPI Payment:</strong> Convenient payment with screenshot verification<br/>
              <strong>Offline Payment:</strong> Manual verification by host required
            </p>
          </div>
        </div>

        <div className="pt-4">
          <Button
            variant="outline"
            onClick={onClose}
            className="w-full"
          >
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PaymentChoiceModal;
