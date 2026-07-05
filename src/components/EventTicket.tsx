import React from 'react';
import QRCodeComponent from './QRCode';

interface EventTicketProps {
  eventName: string;
  eventSubtitle: string;
  location: string;
  date: string;
  time: string;
  section?: string;
  seat?: string;
  ticketType: string;
  price: string;
  ticketId: string;
  platform: string;
  isVIP?: boolean;
  qrValue: string;
}

const EventTicket: React.FC<EventTicketProps> = ({
  eventName,
  eventSubtitle,
  location,
  date,
  time,
  section,
  seat,
  ticketType,
  price,
  ticketId,
  platform,
  isVIP = false,
  qrValue
}) => {
  return (
    <div className="min-h-screen bg-gray-900 dark:bg-gray-900 p-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 max-w-sm mx-auto">
        <div className="flex items-center">
          <button className="text-white mr-3">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <span className="text-white text-lg font-medium">Your ticket</span>
        </div>
        <div className="flex items-center space-x-4">
          <button className="text-white">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
          </button>
          <button className="text-white">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.367 2.684 3 3 0 00-5.367-2.684z" />
            </svg>
          </button>
        </div>
      </div>

      {/* Ticket Card */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl overflow-hidden shadow-xl relative max-w-sm mx-auto">
        {/* Perforated cutouts */}
        <div className="absolute left-0 top-1/2 transform -translate-y-1/2 w-4 h-4 bg-gray-900 dark:bg-gray-900 rounded-full -ml-2"></div>
        <div className="absolute right-0 top-1/2 transform -translate-y-1/2 w-4 h-4 bg-gray-900 dark:bg-gray-900 rounded-full -mr-2"></div>

        {/* Event Details Section */}
        <div className="p-6 relative">
          {/* VIP Badge */}
          {isVIP && (
            <div className="absolute top-4 right-4">
              <div className="w-16 h-16 bg-red-500 rounded-full border-2 border-white dark:border-gray-800 flex items-center justify-center relative">
                <div className="text-white text-xs font-bold text-center leading-tight">
                  <div className="flex items-center justify-center mb-1">
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M12 2L15.09 8.26L22 9L17 14.14L18.18 21L12 17.77L5.82 21L7 14.14L2 9L8.91 8.26L12 2Z" />
                    </svg>
                  </div>
                  <div>EXCLUSIVE</div>
                  <div className="text-lg">V.I.P</div>
                </div>
              </div>
            </div>
          )}

          {/* Background Pattern */}
          <div className="absolute inset-0 opacity-5">
            <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path d="M0 50 Q25 25 50 50 T100 50" stroke="currentColor" strokeWidth="0.5" fill="none"/>
              <path d="M0 60 Q25 35 50 60 T100 60" stroke="currentColor" strokeWidth="0.5" fill="none"/>
              <path d="M0 40 Q25 15 50 40 T100 40" stroke="currentColor" strokeWidth="0.5" fill="none"/>
            </svg>
          </div>

          {/* Event Name */}
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-1">{eventName}</h1>
          <p className="text-gray-600 dark:text-gray-400 text-lg mb-6">{eventSubtitle}</p>

          {/* Event Details Grid */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div>
              <label className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Location</label>
              <p className="text-gray-900 dark:text-gray-100 font-medium">{location}</p>
            </div>
            <div>
              <label className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Date</label>
              <p className="text-gray-900 dark:text-gray-100 font-medium">{date}</p>
            </div>
            <div>
              <label className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Time</label>
              <p className="text-gray-900 dark:text-gray-100 font-medium">{time}</p>
            </div>
            {section && (
              <div>
                <label className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Section</label>
                <p className="text-gray-900 dark:text-gray-100 font-medium">{section}</p>
              </div>
            )}
            {seat && (
              <div>
                <label className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Seat</label>
                <p className="text-gray-900 dark:text-gray-100 font-medium">{seat}</p>
              </div>
            )}
            <div>
              <label className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Ticket type</label>
              <p className="text-gray-900 dark:text-gray-100 font-medium">{ticketType}</p>
            </div>
            <div>
              <label className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Price</label>
              <p className="text-gray-900 dark:text-gray-100 font-medium">{price}</p>
            </div>
          </div>
        </div>

        {/* Dashed Separator */}
        <div className="border-t-2 border-dashed border-gray-300 dark:border-gray-600 relative">
          <div className="absolute left-0 top-1/2 transform -translate-y-1/2 w-4 h-4 bg-gray-900 dark:bg-gray-900 rounded-full -ml-2"></div>
          <div className="absolute right-0 top-1/2 transform -translate-y-1/2 w-4 h-4 bg-gray-900 dark:bg-gray-900 rounded-full -mr-2"></div>
        </div>

        {/* QR Code Section */}
        <div className="p-6 flex items-center justify-between">
          <div className="flex-1">
            <div className="mb-2">
              <label className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Ticket ID</label>
              <p className="text-gray-900 dark:text-gray-100 font-medium">{ticketId}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500 dark:text-gray-400">By </span>
              <span className="text-blue-600 dark:text-blue-400 font-medium">{platform}</span>
            </div>
          </div>
          <div className="ml-4">
            <QRCodeComponent value={qrValue} size={100} />
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="mt-6 space-y-3 max-w-sm mx-auto">
        <button className="w-full bg-blue-600 dark:bg-blue-700 text-white py-3 px-6 rounded-lg font-medium">
          Get directions
        </button>
        <button className="w-full border border-blue-600 dark:border-blue-400 text-blue-600 dark:text-blue-400 py-3 px-6 rounded-lg font-medium">
          Back to Home
        </button>
      </div>
    </div>
  );
};

export default EventTicket; 