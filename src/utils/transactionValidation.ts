import { supabase } from '@/integrations/supabase/client';

export interface TransactionCheckResult {
  transactionExists: boolean;
  eventTitle?: string;
  eventId?: string;
  userName?: string;
  createdAt?: string;
}

export interface TransactionData {
  transactionId: string;
  eventId: string;
  userId: string;
  amount: number;
  upiId: string;
  paymentMethod?: string;
  screenshotUrl?: string;
}

/**
 * Extract transaction ID from UPI payment screenshot text
 * Looks for 12-digit numeric transaction reference numbers
 */
export const extractTransactionId = (text: string): string | null => {
  // Look for 12-digit numeric transaction IDs
  const transactionIdRegex = /\b\d{12}\b/g;
  const matches = text.match(transactionIdRegex);
  
  if (matches && matches.length > 0) {
    // Return the first 12-digit number found
    return matches[0];
  }
  
  // Also try to find transaction IDs in common UPI formats
  const upiTransactionRegex = /(?:Txn|Transaction|Ref|Reference)[\s#:]*(\d{12})/gi;
  const upiMatches = text.match(upiTransactionRegex);
  
  if (upiMatches && upiMatches.length > 0) {
    const extracted = upiMatches[0].match(/\d{12}/);
    if (extracted) {
      return extracted[0];
    }
  }
  
  return null;
};

/**
 * Check if a transaction ID already exists in the database
 */
export const checkTransactionExists = async (transactionId: string): Promise<TransactionCheckResult> => {
  try {
    const { data, error } = await supabase.rpc('check_transaction_exists', {
      p_transaction_id: transactionId
    });

    if (error) {
      console.error('Error checking transaction:', error);
      return { transactionExists: false };
    }

    if (data && data.length > 0) {
      const result = data[0];
      return {
        transactionExists: result.transaction_exists,
        eventTitle: result.event_title,
        eventId: result.event_id,
        userName: result.user_name,
        createdAt: result.created_at
      };
    }

    return { transactionExists: false };
  } catch (error) {
    console.error('Error checking transaction:', error);
    return { transactionExists: false };
  }
};

/**
 * Store a new transaction in the database
 */
export const storeTransaction = async (transactionData: TransactionData): Promise<{ success: boolean; message: string }> => {
  try {
    const { data, error } = await supabase
      .from('transactions')
      .insert({
        transaction_id: transactionData.transactionId,
        event_id: transactionData.eventId,
        user_id: transactionData.userId,
        amount: transactionData.amount,
        upi_id: transactionData.upiId,
        payment_method: transactionData.paymentMethod || 'upi',
        status: 'pending',
        screenshot_url: transactionData.screenshotUrl
      })
      .select()
      .single();

    if (error) {
      console.error('Error storing transaction:', error);
      return { success: false, message: error.message };
    }

    return { success: true, message: 'Transaction stored successfully' };
  } catch (error) {
    console.error('Error storing transaction:', error);
    return { success: false, message: 'Failed to store transaction' };
  }
};

/**
 * Update transaction status (verified, rejected, cancelled)
 */
export const updateTransactionStatus = async (
  transactionId: string, 
  status: 'verified' | 'rejected' | 'cancelled',
  adminUserId?: string,
  adminNotes?: string
): Promise<{ success: boolean; message: string }> => {
  try {
    const updateData: any = {
      status,
      updated_at: new Date().toISOString()
    };

    if (status === 'verified') {
      updateData.verified_at = new Date().toISOString();
      updateData.verified_by = adminUserId;
    } else if (status === 'rejected') {
      updateData.rejected_at = new Date().toISOString();
      updateData.rejected_by = adminUserId;
    } else if (status === 'cancelled') {
      updateData.cancelled_at = new Date().toISOString();
    }

    if (adminNotes) {
      updateData.admin_notes = adminNotes;
    }

    const { error } = await supabase
      .from('transactions')
      .update(updateData)
      .eq('transaction_id', transactionId);

    if (error) {
      console.error('Error updating transaction status:', error);
      return { success: false, message: error.message };
    }

    return { success: true, message: 'Transaction status updated successfully' };
  } catch (error) {
    console.error('Error updating transaction status:', error);
    return { success: false, message: 'Failed to update transaction status' };
  }
};

/**
 * Clean up transaction when registration is cancelled or payment is rejected
 */
export const cleanupTransaction = async (transactionId: string): Promise<{ success: boolean; message: string }> => {
  try {
    const { data, error } = await supabase.rpc('cleanup_transaction', {
      p_transaction_id: transactionId
    });

    if (error) {
      console.error('Error cleaning up transaction:', error);
      return { success: false, message: error.message };
    }

    return { success: true, message: 'Transaction cleaned up successfully' };
  } catch (error) {
    console.error('Error cleaning up transaction:', error);
    return { success: false, message: 'Failed to clean up transaction' };
  }
};

/**
 * Get transaction details for admin verification
 */
export const getTransactionDetails = async (transactionId: string) => {
  try {
    const { data, error } = await supabase
      .from('transactions')
      .select(`
        *,
        events:event_id (
          title,
          start_date,
          creator_id
        ),
        profiles:user_id (
          full_name,
          email
        )
      `)
      .eq('transaction_id', transactionId)
      .single();

    if (error) {
      console.error('Error fetching transaction details:', error);
      return null;
    }

    return data;
  } catch (error) {
    console.error('Error fetching transaction details:', error);
    return null;
  }
};

/**
 * Get all transactions for an event (for hosts/admins)
 */
export const getEventTransactions = async (eventId: string) => {
  try {
    const { data, error } = await supabase
      .from('transactions')
      .select(`
        *,
        profiles:user_id (
          full_name,
          email
        )
      `)
      .eq('event_id', eventId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching event transactions:', error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error('Error fetching event transactions:', error);
    return [];
  }
};
