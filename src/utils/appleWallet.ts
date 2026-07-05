/**
 * Utility for generating Apple Wallet passes using the WalletWallet API.
 */

export interface AppleWalletField {
  label: string;
  value: string;
}

export interface AppleWalletPassOptions {
  barcodeValue: string;
  barcodeFormat: "QR" | "PDF417" | "Aztec" | "Code128";
  logoText?: string;
  description?: string;
  colorPreset?: "dark" | "blue" | "green" | "red" | "purple" | "orange";
  primaryFields?: AppleWalletField[];
  secondaryFields?: AppleWalletField[];
  headerFields?: AppleWalletField[];
  backFields?: AppleWalletField[];
  // Legacy support
  title?: string;
  label?: string;
  value?: string;
  cardLabel?: string;
}

/**
 * Generates and downloads an Apple Wallet (.pkpass) file.
 * Calls a same-origin serverless endpoint that keeps the WalletWallet API key server-side.
 */
export const downloadAppleWalletPass = async (options: AppleWalletPassOptions) => {
  const devApiKey = import.meta.env.DEV ? import.meta.env.VITE_WALLET_WALLET_API_KEY : undefined;

  const downloadViaWalletWallet = async (url: string, apiKey?: string) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { 'Authorization': `Bearer ${apiKey.trim()}` } : {})
      },
      body: JSON.stringify(options)
    });

    if (!response.ok) {
      let errorMessage = `API Error: ${response.status} ${response.statusText}`;

      try {
        const errorText = await response.text();
        if (errorText) {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.error || errorData.message || errorText;
        }
      } catch {
        // Fall back to the HTTP status message if the body is not JSON.
      }

      throw new Error(errorMessage);
    }

    return response;
  };

  try {
    let response: Response;

    try {
      response = await downloadViaWalletWallet('/.netlify/functions/apple-wallet-pass');
    } catch (error) {
      if (!import.meta.env.DEV || !devApiKey) {
        throw error;
      }

      response = await downloadViaWalletWallet('https://api.walletwallet.dev/api/pkpass', devApiKey);
    }

    // The response is a binary file (.pkpass)
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const safeTitle = String(options.title || 'event-ticket').replace(/[^a-z0-9]/gi, '_').toLowerCase();
    const fileName = `${safeTitle}.pkpass`;
    
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    
    // Cleanup
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    
    return true;
  } catch (error: any) {
    console.error("Error generating Apple Wallet pass:", error);
    throw error;
  }
};
