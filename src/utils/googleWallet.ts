/**
 * Utility for generating "Add to Google Wallet" links via the NexusEvents
 * server-side Netlify function.
 *
 * The function signs a JWT with the Google Cloud service account private key
 * and returns a pay.google.com/gp/v/save/<signed_jwt> URL.
 */

export interface GoogleWalletPassOptions {
  ticketId: string;
  attendee: {
    name?: string;
    email: string;
    seat?: string;
    row?: string;
    section?: string;
    user_id?: string;
  };
  event: {
    id: string;
    title: string;
    start_date: string;
    end_date?: string;
    location?: string;
    is_virtual?: boolean;
    is_free?: boolean;
    ticket_price?: number;
    cover_image?: string;
  };
}

/**
 * Calls the server-side Netlify function to get a signed Google Wallet URL,
 * then opens it in a new tab (or redirects) so the user can save the pass.
 */
export const addToGoogleWallet = async (options: GoogleWalletPassOptions): Promise<void> => {
  const response = await fetch('/.netlify/functions/google-wallet-pass', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options),
  });

  if (!response.ok) {
    let errorMessage = `Server error: ${response.status} ${response.statusText}`;
    try {
      const data = await response.json();
      if (data?.error) errorMessage = data.error;
    } catch {
      // keep the HTTP status message
    }
    throw new Error(errorMessage);
  }

  const data = await response.json();

  if (!data?.url) {
    throw new Error('No URL returned from Google Wallet service.');
  }

  // Open the "Save to Google Wallet" page
  window.open(data.url, '_blank', 'noopener,noreferrer');
};
