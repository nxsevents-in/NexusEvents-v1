import React from 'react';
import { useHaptics } from '@/hooks/useHaptics';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from '@/components/ui/drawer';
import { MessageCircle, Mail, Phone, ExternalLink, Copy, X } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';

import { copyToClipboard as copyAction } from '@/utils/clipboard';

interface ContactDetail {
  id: string;
  type: 'whatsapp' | 'email' | 'phone';
  value: string;
  label?: string;
}

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  contactDetails: ContactDetail[];
  eventTitle?: string;
  hostEmail?: string | null;
  isMobile?: boolean; // Added isMobile prop
}

export const ContactModal: React.FC<ContactModalProps> = ({
  isOpen,
  onClose,
  contactDetails,
  eventTitle = 'Event',
  hostEmail,
  isMobile = false,
}) => {
  const { toast } = useToast();
  const haptics = useHaptics();

  const handleContactAction = async (contact: ContactDetail) => {
    haptics.tap();
    try {
      switch (contact.type) {
        case 'whatsapp':
          // Format phone number for WhatsApp (remove spaces, dashes, etc.)
          const cleanPhone = contact.value.replace(/[\s\-\(\)]/g, '');
          // Remove leading 91 or +91 if present to avoid duplication
          const plainPhone = cleanPhone.replace(/^(\+91|91)/, '');
          const whatsappUrl = `https://wa.me/91${plainPhone}`;
          window.open(whatsappUrl, '_blank');
          break;

        case 'email':
          const subject = `Inquiry about "${eventTitle}"`;
          const emailUrl = `mailto:${contact.value}?subject=${encodeURIComponent(subject)}`;
          // Use window.location.href for mailto to avoid blank page
          window.location.href = emailUrl;
          break;

        case 'phone':
          const phoneUrl = `tel:${contact.value}`;
          // Use window.location.href for tel to avoid blank page
          window.location.href = phoneUrl;
          break;
      }
    } catch (error) {
      console.error('Error opening contact:', error);
      toast({
        title: "Error",
        description: "Unable to open contact. Please try again.",
        variant: "destructive",
      });
    }
  };

  const copyToClipboard = async (value: string, type: string) => {
    haptics.tap();
    const success = await copyAction(value);
    
    if (success) {
      haptics.success();
      toast({
        title: "Copied!",
        description: `${type} copied to clipboard.`,
      });
    } else {
      haptics.error();
      toast({
        title: "Error",
        description: "Unable to copy to clipboard.",
        variant: "destructive",
      });
    }
  };

  const getContactIcon = (type: string) => {
    switch (type) {
      case 'whatsapp':
        return (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            fill="currentColor"
            className="text-green-600 dark:text-green-400"
            viewBox="0 0 16 16"
          >
            <path d="M13.601 2.326A7.85 7.85 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.9 7.9 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.9 7.9 0 0 0 13.6 2.326zM7.994 14.521a6.6 6.6 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.56 6.56 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592m3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.015-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.73.73 0 0 0-.529.247c-.182.198-.691.677-.691 1.654s.71 1.916.81 2.049c.098.133 1.394 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232" />
          </svg>
        );
      case 'email':
        return <Mail className="w-5 h-5 text-blue-500" />;
      case 'phone':
        return <Phone className="w-5 h-5 text-gray-500" />;
      default:
        return <MessageCircle className="w-5 h-5 text-gray-500" />;
    }
  };

  const getContactTypeLabel = (type: string) => {
    switch (type) {
      case 'whatsapp':
        return 'WhatsApp';
      case 'email':
        return 'Email';
      case 'phone':
        return 'Phone';
      default:
        return type;
    }
  };

  const getActionLabel = (type: string) => {
    switch (type) {
      case 'whatsapp':
        return 'Open WhatsApp';
      case 'email':
        return 'Send Email';
      case 'phone':
        return 'Call';
      default:
        return 'Contact';
    }
  };

  const modalBody = (
    <div className="space-y-4">
      <div className="space-y-2">
        {contactDetails.length === 0 ? (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">
            <MessageCircle className="w-10 h-10 mx-auto mb-3 opacity-20" />
            <p className="text-sm font-medium">No direct contact details provided.</p>
            <p className="text-xs mt-1">You can still try the general email below.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {contactDetails.map((contact) => (
              <div 
                key={contact.id} 
                className="flex items-center justify-between p-3 text-sm rounded-lg bg-gray-100/60 dark:bg-gray-800/60 border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                onClick={() => handleContactAction(contact)}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex items-center justify-center w-8">
                    {getContactIcon(contact.type)}
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-medium text-gray-900 dark:text-gray-100">
                      {getContactTypeLabel(contact.type)}
                      {contact.label && (
                        <span className="text-xs font-normal text-gray-500 ml-1.5 opacity-70">
                          ({contact.label})
                        </span>
                      )}
                    </span>
                    <span className="truncate text-xs text-gray-500 dark:text-gray-400">
                      {contact.value}
                    </span>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={(e) => {
                    e.stopPropagation();
                    copyToClipboard(contact.value, getContactTypeLabel(contact.type));
                  }}
                  className="h-8 w-8 rounded-full hover:bg-white dark:hover:bg-black/20"
                >
                  <Copy className="w-3.5 h-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* General Email Fallback - Only if not already there */}
      {!contactDetails.some(c => c.type === 'email' && c.value === hostEmail) && (
        <div className="pt-2">
          <p className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-2 px-1">Other Options</p>
          <div 
            className="flex items-center justify-between p-3 text-sm rounded-lg bg-blue-50/50 dark:bg-blue-900/10 border border-blue-100/50 dark:border-blue-900/30 hover:bg-blue-100/50 dark:hover:bg-blue-900/20 transition-colors cursor-pointer"
            onClick={() => {
              const subject = `Inquiry about "${eventTitle}"`;
              const body = `Hi,\n\nI'm interested in your event "${eventTitle}" and would like to get in touch.\n\nBest regards`;
              const mailtoLink = `mailto:${hostEmail || ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
              window.location.href = mailtoLink;
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex items-center justify-center w-8">
                <Mail className="w-5 h-5 text-blue-500" />
              </span>
              <div className="flex flex-col min-w-0">
                <span className="font-medium text-blue-700 dark:text-blue-300">General Inquiry</span>
                <span className="truncate text-xs text-blue-600/60 dark:text-blue-400/60">Send an email to host</span>
              </div>
            </div>
            <ExternalLink className="w-3.5 h-3.5 text-blue-400" />
          </div>
        </div>
      )}
    </div>
  );

  if (isMobile) {
    return (
      <Drawer open={isOpen} onOpenChange={onClose}>
        <DrawerContent
          overlayClassName="bg-black/20 backdrop-blur-sm"
          showHandle={false}
          className="px-4 pb-0 rounded-t-[32px] max-h-[85vh] flex flex-col bg-white/85 dark:bg-gray-950/85 backdrop-blur-2xl border-t border-gray-200/40 dark:border-white/20"
        >
          <DrawerHeader className="px-0 pb-3 flex flex-row items-start justify-between border-b border-gray-200/40 dark:border-white/10 text-left">
            <div>
              <DrawerTitle className="text-lg font-semibold text-gray-900 dark:text-gray-50">
                Contact the Host
              </DrawerTitle>
              <DrawerDescription className="text-sm text-gray-500 dark:text-gray-400">
                Get in touch with the organizer for more details.
              </DrawerDescription>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="rounded-full h-8 w-8 bg-white/10 hover:bg-white/20 dark:bg-black/20 dark:hover:bg-black/40 text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </Button>
          </DrawerHeader>
          <div className="overflow-y-auto px-0 pt-4 pb-10 flex-1">
            {modalBody}
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent
        overlayClassName="bg-black/20 backdrop-blur-sm"
        className="sm:max-w-md max-h-[85vh] flex flex-col p-0 rounded-[32px] overflow-hidden bg-white/85 dark:bg-gray-950/85 backdrop-blur-2xl border-gray-200/40 dark:border-white/20"
      >
        <DialogHeader className="border-b border-gray-200/40 dark:border-white/10 px-6 py-5 text-left">
          <DialogTitle className="text-lg font-semibold text-gray-900 dark:text-gray-50">
            Contact the Host
          </DialogTitle>
          <DialogDescription className="text-sm text-gray-500 dark:text-gray-400">
            Get in touch with the organizer for more details.
          </DialogDescription>
        </DialogHeader>
        <div className="overflow-y-auto px-6 py-5 flex-1">
          {modalBody}
        </div>
      </DialogContent>
    </Dialog>
  );
};
