import React, { useState } from 'react';
import { validateTicketById, TicketValidationResult } from '@/utils/ticketUtils';

interface TicketValidatorProps {
  onValidationComplete?: (result: TicketValidationResult) => void;
}

const TicketValidator: React.FC<TicketValidatorProps> = ({ onValidationComplete }) => {
  const [ticketId, setTicketId] = useState('');
  const [isValidating, setIsValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<TicketValidationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleValidate = async () => {
    if (!ticketId.trim()) {
      setError('Please enter a ticket ID');
      return;
    }

    setIsValidating(true);
    setError(null);
    setValidationResult(null);

    try {
      const result = await validateTicketById(ticketId.trim());
      setValidationResult(result);
      
      if (onValidationComplete) {
        onValidationComplete(result);
      }
    } catch (err) {
      setError('Error validating ticket. Please try again.');
      console.error('Ticket validation error:', err);
    } finally {
      setIsValidating(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleValidate();
    }
  };

  const resetForm = () => {
    setTicketId('');
    setValidationResult(null);
    setError(null);
  };

  return (
    <div className="max-w-md mx-auto p-6 bg-white rounded-lg shadow-md">
      <h2 className="text-2xl font-bold text-gray-900 mb-6 text-center">
        Ticket Validation
      </h2>

      <div className="space-y-4">
        {/* Ticket ID Input */}
        <div>
          <label htmlFor="ticketId" className="block text-sm font-medium text-gray-700 mb-2">
            Ticket ID
          </label>
          <input
            type="text"
            id="ticketId"
            value={ticketId}
            onChange={(e) => setTicketId(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Enter ticket ID (e.g., CON2024-ABC12)"
            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            disabled={isValidating}
          />
        </div>

        {/* Error Message */}
        {error && (
          <div className="text-red-600 text-sm bg-red-50 p-3 rounded-md">
            {error}
          </div>
        )}

        {/* Validation Button */}
        <button
          onClick={handleValidate}
          disabled={isValidating || !ticketId.trim()}
          className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isValidating ? 'Validating...' : 'Validate Ticket'}
        </button>

        {/* Validation Result */}
        {validationResult && (
          <div className={`mt-4 p-4 rounded-md ${
            validationResult.is_valid 
              ? 'bg-green-50 border border-green-200' 
              : 'bg-red-50 border border-red-200'
          }`}>
            {validationResult.is_valid ? (
              <div className="space-y-2">
                <div className="flex items-center">
                  <svg className="w-5 h-5 text-green-600 mr-2" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  <span className="text-green-800 font-semibold">Valid Ticket</span>
                </div>
                <div className="text-sm text-green-700">
                  <p><strong>Event:</strong> {validationResult.event_title}</p>
                  <p><strong>Attendee:</strong> {validationResult.attendee_name}</p>
                  <p><strong>Date:</strong> {new Date(validationResult.event_date!).toLocaleDateString()}</p>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center">
                  <svg className="w-5 h-5 text-red-600 mr-2" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  <span className="text-red-800 font-semibold">Invalid Ticket</span>
                </div>
                <div className="text-sm text-red-700">
                  <p>{validationResult.error_message}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Reset Button */}
        {validationResult && (
          <button
            onClick={resetForm}
            className="w-full bg-gray-600 text-white py-2 px-4 rounded-md hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
          >
            Validate Another Ticket
          </button>
        )}
      </div>
    </div>
  );
};

export default TicketValidator; 