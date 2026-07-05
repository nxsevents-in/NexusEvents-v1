import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  Clock, 
  User, 
  Calendar,
  DollarSign,
  CreditCard,
  FileText,
  Eye,
  EyeOff,
  Loader2
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { 
  getTransactionDetails, 
  updateTransactionStatus, 
  getEventTransactions 
} from '@/utils/transactionValidation';
import { ProfileImage } from '@/components/ProfileImage';
import { NotificationService } from '@/utils/notificationService';

interface TransactionVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventId: string;
  onTransactionUpdated?: () => void;
}

interface Transaction {
  id: string;
  transaction_id: string;
  event_id: string;
  user_id: string;
  amount: number;
  upi_id: string;
  payment_method: string;
  status: string;
  screenshot_url: string | null;
  created_at: string;
  updated_at: string;
  verified_at: string | null;
  rejected_at: string | null;
  cancelled_at: string | null;
  verified_by: string | null;
  rejected_by: string | null;
  admin_notes: string | null;
  events?: {
    title: string;
    start_date: string;
    creator_id: string;
  };
  profiles?: {
    full_name: string;
    email: string;
    avatar_url: string | null;
  };
}

const TransactionVerificationModal: React.FC<TransactionVerificationModalProps> = ({
  isOpen,
  onClose,
  eventId,
  onTransactionUpdated
}) => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [adminNotes, setAdminNotes] = useState('');
  const [showScreenshot, setShowScreenshot] = useState(false);
  const [filter, setFilter] = useState<'all' | 'pending' | 'verified' | 'rejected'>('pending');

  const { toast } = useToast();

  // Load transactions when modal opens
  useEffect(() => {
    if (isOpen) {
      loadTransactions();
    }
  }, [isOpen, eventId]);

  const loadTransactions = async () => {
    setIsLoading(true);
    try {
      const data = await getEventTransactions(eventId);
      setTransactions(data);
    } catch (error) {
      console.error('Error loading transactions:', error);
      toast({
        title: "Error",
        description: "Failed to load transactions",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleTransactionSelect = async (transactionId: string) => {
    try {
      const details = await getTransactionDetails(transactionId);
      if (details) {
        setSelectedTransaction(details);
        setAdminNotes(details.admin_notes || '');
      }
    } catch (error) {
      console.error('Error loading transaction details:', error);
      toast({
        title: "Error",
        description: "Failed to load transaction details",
        variant: "destructive",
      });
    }
  };

  const handleStatusUpdate = async (status: 'verified' | 'rejected') => {
    if (!selectedTransaction) return;

    setIsUpdating(true);
    try {
      const result = await updateTransactionStatus(
        selectedTransaction.transaction_id,
        status,
        undefined, // adminUserId - would need to get current user
        adminNotes || undefined
      );

      if (result.success) {
        toast({
          title: "Transaction Updated",
          description: `Transaction ${status} successfully`,
        });

        // Notify user about transaction status change
        await NotificationService.notifyUserOnTransactionStatusChange(selectedTransaction.transaction_id, status);

        // Refresh transactions
        await loadTransactions();
        
        // Clear selection
        setSelectedTransaction(null);
        setAdminNotes('');
        
        // Notify parent component
        onTransactionUpdated?.();
      } else {
        toast({
          title: "Error",
          description: result.message,
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error updating transaction:', error);
      toast({
        title: "Error",
        description: "Failed to update transaction",
        variant: "destructive",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'verified':
        return <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">Verified</Badge>;
      case 'rejected':
        return <Badge className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">Rejected</Badge>;
      case 'cancelled':
        return <Badge className="bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200">Cancelled</Badge>;
      default:
        return <Badge className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">Pending</Badge>;
    }
  };

  const filteredTransactions = transactions.filter(t => 
    filter === 'all' || t.status === filter
  );

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5" />
            Payment Transactions
          </DialogTitle>
        </DialogHeader>

        <div className="flex gap-4 h-[70vh]">
          {/* Transactions List */}
          <div className="w-1/2 space-y-4 overflow-y-auto">
            {/* Filter Tabs */}
            <div className="flex gap-2">
              {(['all', 'pending', 'verified', 'rejected'] as const).map((filterType) => (
                <Button
                  key={filterType}
                  variant={filter === filterType ? "default" : "outline"}
                  size="sm"
                  onClick={() => setFilter(filterType)}
                  className="capitalize"
                >
                  {filterType}
                </Button>
              ))}
            </div>

            {/* Transactions List */}
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="text-center text-black">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                  <p className="text-sm text-gray-500">Loading transactions...</p>
                </div>
              </div>
            ) : filteredTransactions.length === 0 ? (
              <div className="text-center py-8">
                <CreditCard className="w-12 h-12 text-gray-400 mx-auto mb-2" />
                <p className="text-gray-500">No transactions found</p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredTransactions.map((transaction) => (
                  <Card 
                    key={transaction.id}
                    className={`cursor-pointer transition-colors ${
                      selectedTransaction?.id === transaction.id 
                        ? 'ring-2 ring-blue-500 bg-blue-50 dark:bg-blue-900/20' 
                        : 'hover:bg-gray-50 dark:hover:bg-gray-800'
                    }`}
                    onClick={() => handleTransactionSelect(transaction.transaction_id)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                           <ProfileImage 
                             avatarUrl={transaction.profiles?.avatar_url}
                             fullName={transaction.profiles?.full_name}
                             email={transaction.profiles?.email}
                             size="sm"
                             className="w-8 h-8"
                           />
                          <div>
                            <p className="font-medium text-sm">
                              {transaction.profiles?.full_name || 'Unknown User'}
                            </p>
                            <p className="text-xs text-gray-500">
                              {transaction.profiles?.email}
                            </p>
                          </div>
                        </div>
                        {getStatusBadge(transaction.status)}
                      </div>
                      
                      <div className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-1">
                          <DollarSign className="w-4 h-4 text-green-600" />
                          <span className="font-medium">₹{transaction.amount}</span>
                        </div>
                        <div className="flex items-center gap-1 text-gray-500">
                          <Clock className="w-4 h-4" />
                          <span>{new Date(transaction.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                      
                      <div className="mt-2 text-xs text-gray-500">
                        <p>Transaction ID: {transaction.transaction_id}</p>
                        <p>UPI ID: {transaction.upi_id}</p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Transaction Details */}
          <div className="w-1/2 border-l pl-4 overflow-y-auto">
            {selectedTransaction ? (
              <div className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Transaction Details</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* User Info */}
                    <div className="flex items-center gap-3">
                       <ProfileImage 
                         avatarUrl={selectedTransaction.profiles?.avatar_url}
                         fullName={selectedTransaction.profiles?.full_name}
                         email={selectedTransaction.profiles?.email}
                         size="md"
                         className="w-12 h-12"
                       />
                      <div>
                        <p className="font-medium">
                          {selectedTransaction.profiles?.full_name || 'Unknown User'}
                        </p>
                        <p className="text-sm text-gray-500">
                          {selectedTransaction.profiles?.email}
                        </p>
                      </div>
                    </div>

                    <Separator />

                    {/* Transaction Info */}
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <Label className="text-gray-500">Amount</Label>
                        <p className="font-medium">₹{selectedTransaction.amount}</p>
                      </div>
                      <div>
                        <Label className="text-gray-500">Status</Label>
                        <div className="mt-1">
                          {getStatusBadge(selectedTransaction.status)}
                        </div>
                      </div>
                      <div>
                        <Label className="text-gray-500">Transaction ID</Label>
                        <p className="font-mono text-xs">{selectedTransaction.transaction_id}</p>
                      </div>
                      <div>
                        <Label className="text-gray-500">UPI ID</Label>
                        <p className="text-xs">{selectedTransaction.upi_id}</p>
                      </div>
                      <div>
                        <Label className="text-gray-500">Submitted</Label>
                        <p className="text-xs">{new Date(selectedTransaction.created_at).toLocaleString()}</p>
                      </div>
                      <div>
                        <Label className="text-gray-500">Last Updated</Label>
                        <p className="text-xs">{new Date(selectedTransaction.updated_at).toLocaleString()}</p>
                      </div>
                    </div>

                    {/* Screenshot */}
                    {selectedTransaction.screenshot_url && (
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <Label className="text-gray-500">Payment Screenshot</Label>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setShowScreenshot(!showScreenshot)}
                          >
                            {showScreenshot ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            {showScreenshot ? 'Hide' : 'Show'}
                          </Button>
                        </div>
                        {showScreenshot && (
                          <div className="border rounded-lg p-2">
                            <img 
                              src={selectedTransaction.screenshot_url} 
                              alt="Payment screenshot"
                              className="w-full h-auto rounded"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {/* Admin Notes */}
                    <div>
                      <Label htmlFor="admin-notes">Admin Notes</Label>
                      <Textarea
                        id="admin-notes"
                        value={adminNotes}
                        onChange={(e) => setAdminNotes(e.target.value)}
                        placeholder="Add notes about this transaction..."
                        className="mt-1"
                        rows={3}
                      />
                    </div>

                    {/* Action Buttons */}
                    {selectedTransaction.status === 'pending' && (
                      <div className="flex gap-2 pt-4">
                        <Button
                          onClick={() => handleStatusUpdate('verified')}
                          disabled={isUpdating}
                          className="flex-1 bg-green-600 hover:bg-green-700"
                        >
                          <CheckCircle className="w-4 h-4 mr-2" />
                          Verify Payment
                        </Button>
                        <Button
                          onClick={() => handleStatusUpdate('rejected')}
                          disabled={isUpdating}
                          variant="destructive"
                          className="flex-1"
                        >
                          <XCircle className="w-4 h-4 mr-2" />
                          Reject Payment
                        </Button>
                      </div>
                    )}

                    {/* Status History */}
                    {selectedTransaction.status !== 'pending' && (
                      <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                        <Label className="text-gray-500">Status History</Label>
                        <div className="mt-2 space-y-1 text-sm">
                          {selectedTransaction.verified_at && (
                            <div className="flex items-center gap-2 text-green-600">
                              <CheckCircle className="w-4 h-4" />
                              <span>Verified on {new Date(selectedTransaction.verified_at).toLocaleString()}</span>
                            </div>
                          )}
                          {selectedTransaction.rejected_at && (
                            <div className="flex items-center gap-2 text-red-600">
                              <XCircle className="w-4 h-4" />
                              <span>Rejected on {new Date(selectedTransaction.rejected_at).toLocaleString()}</span>
                            </div>
                          )}
                          {selectedTransaction.cancelled_at && (
                            <div className="flex items-center gap-2 text-gray-600">
                              <AlertTriangle className="w-4 h-4" />
                              <span>Cancelled on {new Date(selectedTransaction.cancelled_at).toLocaleString()}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            ) : (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <FileText className="w-12 h-12 text-gray-400 mx-auto mb-2" />
                  <p className="text-gray-500">Select a transaction to view details</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default TransactionVerificationModal;













