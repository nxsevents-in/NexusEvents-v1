import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Loader2, Settings, Info } from "lucide-react";
import { Loader } from "@/components/ui/loader";

interface CustomField {
  id: string;
  field_title: string;
  field_type: 'text' | 'email' | 'phone' | 'number' | 'textarea' | 'select' | 'multiple_choice' | 'regex';
  is_required: boolean;
  field_options?: string[];
  display_order: number;
  placeholder?: string;
  field_info?: string;
  regex_pattern?: string;
  regex_error_message?: string;
}

interface CustomFieldsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (responses: Record<string, string>) => void;
  customFields: CustomField[];
  isLoading?: boolean;
}

export const CustomFieldsModal = ({
  isOpen,
  onClose,
  onSubmit,
  customFields,
  isLoading = false
}: CustomFieldsModalProps) => {
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  // Validation functions
  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const validatePhone = (phone: string): boolean => {
    // Remove all non-digit characters for validation
    const cleanPhone = phone.replace(/\D/g, '');
    // Accept phone numbers between 7-15 digits (international standard)
    return cleanPhone.length >= 7 && cleanPhone.length <= 15;
  };

  const validateNumber = (value: string): boolean => {
    return !isNaN(Number(value)) && value.trim() !== '';
  };

  const validateRegex = (value: string, pattern: string): boolean => {
    try {
      const regex = new RegExp(pattern);
      return regex.test(value);
    } catch (error) {
      console.error('Invalid regex pattern:', error);
      return false; // If pattern is invalid, fail validation
    }
  };

  const validateField = (field: CustomField, value: string): string | null => {
    // Skip validation if field is empty and not required
    if (!value.trim() && !field.is_required) {
      return null;
    }

    // Check if required field is empty
    if (field.is_required && !value.trim()) {
      return `${field.field_title} is required`;
    }

    // Type-specific validation
    switch (field.field_type) {
      case 'email':
        if (value.trim() && !validateEmail(value.trim())) {
          return 'Please enter a valid email address';
        }
        break;

      case 'phone':
        if (value.trim() && !validatePhone(value.trim())) {
          return 'Please enter a valid phone number (7-15 digits)';
        }
        break;

      case 'number':
        if (value.trim() && !validateNumber(value.trim())) {
          return 'Please enter a valid number';
        }
        break;

      case 'text':
      case 'textarea':
        // Text fields can have minimum length validation if needed
        if (value.trim() && value.trim().length < 2) {
          return `${field.field_title} must be at least 2 characters long`;
        }
        break;

      case 'select':
      case 'multiple_choice':
        // Select/radio validation: required means one option must be chosen
        break;

      case 'regex':
        if (value.trim() && field.regex_pattern) {
          if (!validateRegex(value.trim(), field.regex_pattern)) {
            return field.regex_error_message || 'Input does not match the required format';
          }
        }
        break;
    }

    return null;
  };

  const handleFieldChange = (fieldId: string, value: string, field: CustomField) => {
    setResponses({ ...responses, [fieldId]: value });

    // Real-time validation
    const error = validateField(field, value);
    setValidationErrors(prev => ({
      ...prev,
      [fieldId]: error || ''
    }));
  };

  const handleSubmit = async () => {
    // Validate all fields
    const errors: Record<string, string> = {};
    let hasErrors = false;

    customFields.forEach(field => {
      const value = responses[field.id] || '';
      const error = validateField(field, value);
      if (error) {
        errors[field.id] = error;
        hasErrors = true;
      }
    });

    setValidationErrors(errors);

    if (hasErrors) {
      toast({
        title: "Validation Error",
        description: "Please fix the errors below and try again.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(responses);
      setResponses({});
      setValidationErrors({});
      onClose(); // Close the modal after successful submission
    } catch (error) {
      console.error('Error submitting custom fields:', error);
      toast({
        title: "Error",
        description: "Failed to submit registration. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) {
      setResponses({});
      setValidationErrors({});
      onClose();
    }
  };

  const formatPhoneNumber = (value: string): string => {
    // Remove all non-digit characters
    const cleanValue = value.replace(/\D/g, '');

    // Format as Indian phone number: +91 XXXXX XXXXX or XXXXX XXXXX
    if (cleanValue.length === 10) {
      return `${cleanValue.slice(0, 5)} ${cleanValue.slice(5)}`;
    } else if (cleanValue.length === 12 && cleanValue.startsWith('91')) {
      return `+91 ${cleanValue.slice(2, 7)} ${cleanValue.slice(7)}`;
    } else if (cleanValue.length === 11 && cleanValue.startsWith('0')) {
      return `${cleanValue.slice(0, 5)} ${cleanValue.slice(5)}`;
    }

    return value; // Return as-is for international numbers
  };

  if (isLoading) {
    return (
      <Dialog open={isOpen} onOpenChange={handleClose}>
        <DialogContent
          className="sm:max-w-md w-[90vw] bg-white/95 dark:bg-gray-800/95 backdrop-blur-md border border-gray-200/50 dark:border-gray-700/50 mx-auto rounded-lg"
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <DialogHeader className="pb-2 sm:pb-3">
            <DialogTitle className="text-sm sm:text-lg font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2">
              <Settings className="w-4 h-4 text-gray-600 dark:text-gray-400" />
              Loading...
            </DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-center py-4 sm:py-8">
            <Loader size="lg" className="text-gray-500" />
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent
        className="sm:max-w-md w-[90vw] max-h-[80vh] overflow-y-auto bg-white/95 dark:bg-gray-800/95 backdrop-blur-md border border-gray-200/50 dark:border-gray-700/50 mx-auto rounded-lg"
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader className="pb-2 sm:pb-3">
          <DialogTitle className="text-sm sm:text-lg font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2">
            <div className="w-4 h-4 sm:w-6 sm:h-6 bg-gradient-to-br from-indigo-400 to-purple-400 rounded-lg flex items-center justify-center flex-shrink-0">
              <Settings className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-white" />
            </div>
            <span className="truncate">Additional Information</span>
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">
            Please provide the following information to complete your registration.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2.5 sm:space-y-4 py-1 sm:py-2">
          {customFields.map((field) => (
            <div key={field.id} className="space-y-1 sm:space-y-2">
              <Label className="text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-1">
                <span className="truncate">{field.field_title}</span>
                {field.is_required && <span className="text-red-500 text-xs flex-shrink-0">*</span>}
                {field.field_info && (
                  <Popover>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className="inline-flex p-0.5 rounded-full text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-gray-400"
                        aria-label="Field info"
                      >
                        <Info className="w-3.5 h-3.5 flex-shrink-0" />
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="max-w-[280px] text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 shadow-lg" align="start">
                      {field.field_info}
                    </PopoverContent>
                  </Popover>
                )}
              </Label>

              {field.field_type === 'select' ? (
                <Select
                  value={responses[field.id] || ''}
                  onValueChange={(value) => handleFieldChange(field.id, value, field)}
                >
                  <SelectTrigger className={`bg-white/80 dark:bg-gray-700/80 border-gray-200 dark:border-gray-600 text-gray-900 dark:text-gray-100 hover:bg-white/90 dark:hover:bg-gray-700/90 h-8 sm:h-10 text-xs sm:text-sm ${validationErrors[field.id] ? 'border-red-500 dark:border-red-500' : ''}`}>
                    <SelectValue placeholder={field.placeholder || 'Select an option'} />
                  </SelectTrigger>
                  <SelectContent>
                    {field.field_options?.map((option) => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : field.field_type === 'multiple_choice' ? (
                <div className={`space-y-2 ${validationErrors[field.id] ? 'border border-red-500 dark:border-red-500 rounded-md p-2' : ''}`}>
                  {field.field_options?.map((option) => {
                    const stored = responses[field.id] || '';
                    const selected = stored.split(',').map((s) => s.trim()).filter(Boolean);
                    const checked = selected.includes(option);
                    return (
                      <div key={option} className="flex items-center space-x-2">
                        <Checkbox
                          id={`${field.id}-${option}`}
                          checked={checked}
                          onCheckedChange={(value) => {
                            const isChecked = value === true;
                            const next = isChecked
                              ? [...selected, option]
                              : selected.filter((s) => s !== option);
                            handleFieldChange(field.id, next.join(', '), field);
                          }}
                        />
                        <Label
                          htmlFor={`${field.id}-${option}`}
                          className="text-xs sm:text-sm font-normal text-gray-700 dark:text-gray-300 cursor-pointer"
                        >
                          {option}
                        </Label>
                      </div>
                    );
                  })}
                </div>
              ) : field.field_type === 'textarea' ? (
                <Textarea
                  placeholder={field.placeholder || `Enter ${field.field_title.toLowerCase()}`}
                  value={responses[field.id] || ''}
                  onChange={(e) => handleFieldChange(field.id, e.target.value, field)}
                  className={`bg-white/80 dark:bg-gray-700/80 border-gray-200 dark:border-gray-600 text-gray-900 dark:text-gray-100 placeholder:text-gray-500 dark:placeholder:text-gray-400 hover:bg-white/90 dark:hover:bg-gray-700/90 text-xs sm:text-sm resize-none ${validationErrors[field.id] ? 'border-red-500 dark:border-red-500' : ''}`}
                  rows={2}
                />
              ) : (
                <Input
                  type={field.field_type === 'phone' ? 'tel' : field.field_type}
                  placeholder={
                    field.placeholder ??
                    (field.field_type === 'email' ? 'example@email.com' :
                      field.field_type === 'phone' ? '98765 43210' :
                        field.field_type === 'number' ? 'Enter a number' :
                          `Enter ${field.field_title.toLowerCase()}`)
                  }
                  value={responses[field.id] || ''}
                  onChange={(e) => {
                    let value = e.target.value;
                    // Format phone number as user types
                    if (field.field_type === 'phone') {
                      value = formatPhoneNumber(value);
                    }
                    handleFieldChange(field.id, value, field);
                  }}
                  className={`bg-white/80 dark:bg-gray-700/80 border-gray-200 dark:border-gray-600 text-gray-900 dark:text-gray-100 placeholder:text-gray-500 dark:placeholder:text-gray-400 hover:bg-white/90 dark:hover:bg-gray-700/90 h-8 sm:h-10 text-xs sm:text-sm ${validationErrors[field.id] ? 'border-red-500 dark:border-red-500' : ''}`}
                />
              )}

              {/* Validation Error Message */}
              {validationErrors[field.id] && (
                <p className="text-xs text-red-500 dark:text-red-400 mt-1">
                  {validationErrors[field.id]}
                </p>
              )}
            </div>
          ))}
        </div>

        <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-2 sm:pt-3">
          <Button
            variant="outline"
            onClick={handleClose}
            disabled={isSubmitting}
            className="w-full sm:w-auto bg-white/80 dark:bg-gray-700/80 border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-white/90 dark:hover:bg-gray-700/90 h-8 sm:h-10 text-xs sm:text-sm"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="w-full sm:w-auto bg-gray-600 hover:bg-gray-700 text-white h-8 sm:h-10 text-xs sm:text-sm"
          >
            {isSubmitting ? (
              <>
                <Loader size="sm" className="mr-1.5 sm:mr-2" />
                Completing...
              </>
            ) : (
              'Complete Registration'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}; 