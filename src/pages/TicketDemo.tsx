import React from 'react';
import EventTicket from '@/components/EventTicket';

const TicketDemo: React.FC = () => {
  // Sample data matching the Arctic Monkeys ticket
  const ticketData = {
    eventName: "Arctic Monkeys",
    eventSubtitle: "Live in London",
    location: "O2 Arena, London",
    date: "Sat, October 12, 2024",
    time: "7:00 PM",
    section: "A1",
    seat: "32",
    ticketType: "VIP Admission",
    price: "$ 125.00",
    ticketId: "AMK2024-12345",
    platform: "Ticketly",
    isVIP: true,
    qrValue: "AMK2024-12345:VIP:A1:32:O2Arena:2024-10-12T19:00:00Z"
  };

  return (
    <div>
      <EventTicket {...ticketData} />
    </div>
  );
};

export default TicketDemo; 