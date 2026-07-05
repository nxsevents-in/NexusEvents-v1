import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { Plus, Trash2, MessageCircle, Mail, Phone } from "lucide-react";

interface ContactDetail {
  id: string;
  type: 'whatsapp' | 'email' | 'phone';
  value: string;
  label?: string;
}

interface ContactDetailsManagerProps {
  contactDetails: ContactDetail[];
  onContactDetailsChange: (details: ContactDetail[]) => void;
}

export const ContactDetailsManager = ({ 
  contactDetails, 
  onContactDetailsChange 
}: ContactDetailsManagerProps) => {
  const { toast } = useToast();
  const [showAddContact, setShowAddContact] = useState(false);
  const [newContact, setNewContact] = useState<Partial<ContactDetail>>({
    type: 'whatsapp',
    value: '',
    label: ''
  });

  const addContactDetail = () => {
    if (!newContact.value?.trim()) {
      toast({
        title: "Contact Value Required",
        description: "Please enter a contact value.",
        variant: "destructive",
      });
      return;
    }

    // Validate contact value based on type
    const validationError = validateContactValue(newContact.type!, newContact.value);
    if (validationError) {
      toast({
        title: "Invalid Contact Value",
        description: validationError,
        variant: "destructive",
      });
      return;
    }

    const contact: ContactDetail = {
      id: `temp-${Date.now()}`,
      type: newContact.type!,
      value: newContact.value.trim(),
      label: newContact.label?.trim() || undefined
    };

    onContactDetailsChange([...contactDetails, contact]);
    setNewContact({
      type: 'whatsapp',
      value: '',
      label: ''
    });
    setShowAddContact(false);
  };

  const updateContactDetail = (index: number, updates: Partial<ContactDetail>) => {
    const updatedContacts = [...contactDetails];
    updatedContacts[index] = { ...updatedContacts[index], ...updates };
    onContactDetailsChange(updatedContacts);
  };

  const removeContactDetail = (index: number) => {
    const updatedContacts = contactDetails.filter((_, i) => i !== index);
    onContactDetailsChange(updatedContacts);
  };

  const validateContactValue = (type: string, value: string): string | null => {
    switch (type) {
      case 'email':
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(value)) {
          return "Please enter a valid email address.";
        }
        break;
      case 'phone':
      case 'whatsapp':
        const phoneRegex = /^[+]?[\d\s\-\(\)]{10,}$/;
        if (!phoneRegex.test(value)) {
          return "Please enter a valid phone number (minimum 10 digits).";
        }
        break;
    }
    return null;
  };

  const getContactIcon = (type: string) => {
    switch (type) {
      case 'whatsapp':
        return (
          <svg 
            xmlns="http://www.w3.org/2000/svg" 
            width="16" 
            height="16" 
            fill="currentColor" 
            className="text-green-500" 
            viewBox="0 0 16 16"
          >
            <path d="M13.601 2.326A7.85 7.85 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.9 7.9 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.9 7.9 0 0 0 13.6 2.326zM7.994 14.521a6.6 6.6 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.56 6.56 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592m3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.015-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.73.73 0 0 0-.529.247c-.182.198-.691.677-.691 1.654s.71 1.916.81 2.049c.098.133 1.394 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232"/>
          </svg>
        );
      case 'email':
        return <Mail className="w-4 h-4 text-blue-500" />;
      case 'phone':
        return <Phone className="w-4 h-4 text-gray-500" />;
      default:
        return <MessageCircle className="w-4 h-4" />;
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

  return (
    <div className="bg-white/30 dark:bg-gray-800/30 backdrop-blur-md rounded-2xl p-3 lg:p-4 shadow-sm border border-gray-100/20 dark:border-gray-700/20">
      <div className="space-y-3 lg:space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <MessageCircle className="w-4 h-4 text-gray-500 dark:text-gray-400" />
            <span className="font-semibold text-gray-900 dark:text-gray-100 text-sm lg:text-base">
              Contact Details <span className="text-red-500">*</span>
            </span>
          </div>
          <Button
            onClick={() => setShowAddContact(true)}
            size="sm"
            className="bg-gray-600 hover:bg-gray-700 text-white h-8 px-3 text-xs"
          >
            <Plus className="w-3 h-3 mr-1" />
            Add Contact
          </Button>
        </div>
        
        <p className="text-xs text-gray-600 dark:text-gray-400">
          Add contact information for attendees to reach you.
        </p>

        {/* Existing Contact Details */}
        {contactDetails.length > 0 && (
          <div className="space-y-3">
            {contactDetails.map((contact, index) => (
              <div key={contact.id} className="p-3 bg-white/20 dark:bg-gray-700/20 rounded-lg border border-gray-100/30 dark:border-gray-600/30">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 mt-2">
                    {getContactIcon(contact.type)}
                  </div>
                  
                  <div className="flex-1 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Contact Type</label>
                        <div className="text-sm text-gray-900 dark:text-gray-100 bg-white/80 dark:bg-gray-600/80 border border-gray-200 dark:border-gray-600 rounded-md px-3 py-1.5">
                          {getContactTypeLabel(contact.type)}
                        </div>
                      </div>
                      
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Contact Value</label>
                        <div className="text-sm text-gray-900 dark:text-gray-100 bg-white/80 dark:bg-gray-600/80 border border-gray-200 dark:border-gray-600 rounded-md px-3 py-1.5">
                          {contact.value}
                        </div>
                      </div>
                    </div>

                    {contact.label && (
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Label</label>
                        <div className="text-sm text-gray-900 dark:text-gray-100 bg-white/80 dark:bg-gray-600/80 border border-gray-200 dark:border-gray-600 rounded-md px-3 py-1.5">
                          {contact.label}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-end">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => removeContactDetail(index)}
                        className="text-red-600 hover:text-red-700 h-8 w-8 p-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Add New Contact Form */}
        {showAddContact && (
          <div className="p-3 bg-blue-50/50 dark:bg-blue-900/20 rounded-lg border border-blue-200/30 dark:border-blue-600/30">
            <h4 className="font-medium text-gray-900 dark:text-gray-100 mb-3 text-sm">Add New Contact</h4>
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Contact Type</label>
                  <Select
                    value={newContact.type}
                    onValueChange={(value: 'whatsapp' | 'email' | 'phone') => 
                      setNewContact(prev => ({ ...prev, type: value }))
                    }
                  >
                    <SelectTrigger className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 text-sm h-8 text-gray-900 dark:text-gray-100">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="whatsapp">WhatsApp</SelectItem>
                      <SelectItem value="email">Email</SelectItem>
                      <SelectItem value="phone">Phone</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="space-y-1">
                  <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                    {newContact.type === 'email' ? 'Email Address' : 'Phone Number'}
                  </label>
                  <Input
                    type={newContact.type === 'email' ? 'email' : 'tel'}
                    placeholder={
                      newContact.type === 'email' 
                        ? 'example@email.com' 
                        : '+91 98765 43210'
                    }
                    value={newContact.value}
                    onChange={(e) => setNewContact(prev => ({ ...prev, value: e.target.value }))}
                    className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 text-sm h-8 text-gray-900 dark:text-gray-100"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Label (Optional)</label>
                <Input
                  placeholder="e.g., Primary, Support"
                  value={newContact.label || ''}
                  onChange={(e) => setNewContact(prev => ({ ...prev, label: e.target.value }))}
                  className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 text-sm h-8 text-gray-900 dark:text-gray-100"
                />
              </div>

              <div className="flex gap-2">
                <Button onClick={addContactDetail} className="bg-blue-600 hover:bg-blue-700 text-white h-8 text-xs">
                  Add Contact
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => {
                    setShowAddContact(false);
                    setNewContact({
                      type: 'whatsapp',
                      value: '',
                      label: ''
                    });
                  }}
                  className="h-8 text-xs"
                >
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        )}

        {contactDetails.length === 0 && !showAddContact && (
          <div className="text-center py-6 text-gray-500 dark:text-gray-400">
            <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">No contact details added yet.</p>
            <p className="text-xs text-red-500">Contact details are required for event creation.</p>
          </div>
        )}
      </div>
    </div>
  );
};
