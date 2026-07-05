import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Download, Share2, Printer, BarChart4 } from 'lucide-react';
import EventAnalytics from './EventAnalytics';

interface EventAnalyticsTabProps {
  eventId: string;
  isOrganizer: boolean;
}

const EventAnalyticsTab: React.FC<EventAnalyticsTabProps> = ({ eventId, isOrganizer }) => {
  const [exportFormat, setExportFormat] = useState<'pdf' | 'csv'>('pdf');
  
  // Only organizers should be able to view analytics
  if (!isOrganizer) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Analytics</CardTitle>
          <CardDescription>
            Event analytics are only available to event organizers
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <BarChart4 className="h-16 w-16 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">Analytics Not Available</h3>
            <p className="text-sm text-muted-foreground max-w-md">
              You need to be the event organizer to view detailed analytics for this event.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const handleExport = (format: 'pdf' | 'csv') => {
    setExportFormat(format);
    // In a real implementation, this would trigger the export process
    // You could implement actual export functionality here
  };
  
  const handlePrint = () => {
    window.print();
  };
  
  const handleShare = () => {
    // In a real implementation, this would open a share dialog
    // You could implement actual sharing functionality here
  };

  return (
    <div className="space-y-6">
      {/* Analytics Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Event Analytics</h2>
          <p className="text-muted-foreground">
            Comprehensive insights and performance metrics for your event
          </p>
        </div>
        
        <div className="flex items-center space-x-2">
          <div className="hidden md:flex space-x-2">
            <Button variant="outline" size="sm" onClick={() => handleExport('pdf')}>
              <Download className="mr-2 h-4 w-4" />
              Export PDF
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
              <Download className="mr-2 h-4 w-4" />
              Export CSV
            </Button>
          </div>
          
          <Button variant="outline" size="sm" onClick={handlePrint}>
            <Printer className="mr-2 h-4 w-4" />
            <span className="hidden md:inline">Print</span>
          </Button>
          
          <Button variant="outline" size="sm" onClick={handleShare}>
            <Share2 className="mr-2 h-4 w-4" />
            <span className="hidden md:inline">Share</span>
          </Button>
          
          <div className="md:hidden">
            <Button variant="outline" size="sm" onClick={() => handleExport(exportFormat)}>
              <Download className="mr-2 h-4 w-4" />
              Export
            </Button>
          </div>
        </div>
      </div>
      
      {/* Analytics Content */}
      <div className="print:block" id="analytics-content">
        <EventAnalytics eventId={eventId} />
      </div>
      
      {/* Print-specific styles */}
      <style jsx global>{`
        @media print {
          nav, header, footer, .no-print {
            display: none !important;
          }
          
          body, html {
            width: 100%;
            margin: 0;
            padding: 0;
          }
          
          #analytics-content {
            width: 100%;
            padding: 0;
          }
        }
      `}</style>
    </div>
  );
};

export default EventAnalyticsTab;
