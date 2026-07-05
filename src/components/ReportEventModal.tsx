import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { AlertTriangle, Flag, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/components/ui/use-toast";
import { useHaptics } from '@/hooks/useHaptics';

interface ReportEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventId: string;
  eventTitle: string;
}

const reportReasons = [
  { value: 'inappropriate_content', label: 'Inappropriate Content' },
  { value: 'spam_or_misleading', label: 'Spam or Misleading Information' },
  { value: 'fake_event', label: 'Fake or Non-existent Event' },
  { value: 'harassment', label: 'Harassment or Bullying' },
  { value: 'illegal_activity', label: 'Illegal Activity' },
  { value: 'copyright_violation', label: 'Copyright Violation' },
  { value: 'privacy_violation', label: 'Privacy Violation' },
  { value: 'other', label: 'Other' }
];

export const ReportEventModal: React.FC<ReportEventModalProps> = ({
  isOpen,
  onClose,
  eventId,
  eventTitle
}) => {
  const [reason, setReason] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const haptics = useHaptics();

  const handleSubmit = async () => {
    if (!reason || !description.trim()) {
      toast({
        title: "Missing Information",
        description: "Please select a reason and provide a description for your report.",
        variant: "destructive",
      });
      return;
    }

    if (description.trim().length < 10) {
      toast({
        title: "Description Too Short",
        description: "Please provide a more detailed description (at least 10 characters).",
        variant: "destructive",
      });
      return;
    }

    haptics.warning();
    setIsSubmitting(true);

    try {
      // Get current user
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      
      if (!currentUser) {
        throw new Error('User not authenticated');
      }

      const { data, error } = await (supabase as any)
        .from('event_reports')
        .insert({
          event_id: eventId,
          reported_by: currentUser.id,
          report_reason: reason,
          report_details: description.trim(),
          status: 'pending'
        })
        .select();

      if (error) {
        console.error('Supabase error:', error);
        throw error;
      }

      haptics.success();
      toast({
        title: "Report Submitted",
        description: "Thank you for your report. We will review it and take appropriate action.",
      });

      // Reset form and close modal
      setReason('');
      setDescription('');
      onClose();
    } catch (error) {
      console.error('Error submitting report:', error);
      
      let errorMessage = "Failed to submit report. Please try again.";
      
      if (error instanceof Error) {
        if (error.message.includes('permission')) {
          errorMessage = "Permission denied. Please make sure you're logged in.";
        } else if (error.message.includes('foreign key')) {
          errorMessage = "Invalid event. Please refresh the page and try again.";
        } else if (error.message.includes('not authenticated')) {
          errorMessage = "Please log in to submit a report.";
        } else {
          errorMessage = error.message;
        }
      }
      
      haptics.error();
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) {
      setReason('');
      setDescription('');
      onClose();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="w-[95vw] max-w-[500px] mx-auto rounded-xl">
        <DialogHeader className="pb-4">
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Flag className="w-5 h-5 text-red-500" />
            Report Event
          </DialogTitle>
          <DialogDescription className="text-sm">
            Help us keep the community safe by reporting events that violate our guidelines.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Event Info */}
          <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Event being reported:</p>
            <p className="font-medium text-gray-900 dark:text-gray-100 text-sm">{eventTitle}</p>
          </div>

          {/* Report Reason */}
          <div className="space-y-2">
            <Label htmlFor="reason" className="text-sm font-medium">Reason for Report *</Label>
            <Select value={reason} onValueChange={(v) => {
              haptics.selection();
              setReason(v);
            }}>
              <SelectTrigger className="h-10">
                <SelectValue placeholder="Select a reason" />
              </SelectTrigger>
              <SelectContent>
                {reportReasons.map((reportReason) => (
                  <SelectItem key={reportReason.value} value={reportReason.value}>
                    {reportReason.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Report Description */}
          <div className="space-y-2">
            <Label htmlFor="description" className="text-sm font-medium">Description *</Label>
            <Textarea
              id="description"
              placeholder="Please provide specific details about why you're reporting this event..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-[100px] resize-none"
              maxLength={1000}
            />
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {description.length}/1000 characters
            </p>
          </div>

          {/* Warning */}
          <div className="p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-yellow-600 dark:text-yellow-400 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-yellow-800 dark:text-yellow-200">
                <p className="font-medium mb-1">Important:</p>
                <p className="text-xs">False reports may result in account suspension. Please only report events that genuinely violate our community guidelines.</p>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2 pt-4">
          <Button
            variant="outline"
            onClick={handleClose}
            disabled={isSubmitting}
            className="w-full sm:w-auto"
          >
            Cancel
          </Button>
          
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting || !reason || !description.trim()}
            className="bg-red-600 hover:bg-red-700 text-white w-full sm:w-auto"
          >
            {isSubmitting ? "Submitting..." : "Submit Report"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
