import React, { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { QRCodeSVG } from 'qrcode.react';
import {
  QrCode, Upload, CheckCircle, XCircle, AlertTriangle, AlertCircle, Copy, Check,
  ArrowLeft, Users, X, ImageIcon, Smartphone, Info, Ticket, Tag, Clock
} from 'lucide-react';
import { Loader } from '@/components/ui/loader';
import { useToast } from '@/components/ui/use-toast';
import { processPaymentScreenshot } from '@/utils/upiPayment';
import { supabase } from '@/integrations/supabase/client';
import { validatePaymentScreenshot } from '@/utils/geminiValidation';
import { validateUPIId, validateFileUpload, logSecurityEvent, detectSuspiciousPatterns } from '@/utils/networkSecurity';
import { extractTransactionId, checkTransactionExists, storeTransaction } from '@/utils/transactionValidation';
import { copyToClipboard as copyAction } from '@/utils/clipboard';
import { useHaptics } from '@/hooks/useHaptics';

// Helper to compress image for localStorage (max 800px)
const compressImage = (dataUrl: string): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const MAX_WIDTH = 800;
      let width = img.width;
      let height = img.height;
      if (width > MAX_WIDTH) {
        height = Math.round((height * MAX_WIDTH) / width);
        width = MAX_WIDTH;
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.7));
    };
    img.src = dataUrl;
  });
};

// ============================================
// TYPES
// ============================================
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

interface UPIPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventTitle: string;
  ticketPrice: number;
  eventUpiId?: string;
  eventId: string;
  hostName?: string;
  paymentMethod?: 'upi' | 'offline' | 'both';
  offlineInstructions?: string;
  forceCustomFieldsOnly?: boolean;
  onPaymentComplete: (upiId: string, screenshotUrl?: string, aiValidationResult?: any, finalPrice?: number) => void;
  onOfflinePaymentComplete?: (customFieldResponses?: Record<string, string>) => void;
  // Custom fields (additional information step)
  customFields?: CustomField[];
  onCustomFieldsAndPaymentComplete?: (customFieldResponses: Record<string, string>, upiId: string, screenshotUrl?: string, aiValidationResult?: any, finalPrice?: number) => void;
  onCustomFieldsOnlyComplete?: (customFieldResponses: Record<string, string>) => void;
  userId?: string;
  userName?: string;
}


// ============================================
// CUSTOM FIELDS FORM STEP
// ============================================
function CustomFieldsStep({
  customFields,
  onSubmit,
  onBack,
  isOnlyStep,
  initialResponses = {},
  eventId,
  userId,
}: {
  customFields: CustomField[];
  onSubmit: (responses: Record<string, string>) => void;
  onBack: () => void;
  isOnlyStep: boolean;
  initialResponses?: Record<string, string>;
  eventId: string;
  userId?: string;
}) {
  const STORAGE_KEY = `custom_fields_${eventId}_${userId || 'guest'}`;

  const [responses, setResponses] = useState<Record<string, string>>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return initialResponses;
      }
    }
    return initialResponses;
  });

  // Save to localStorage as user types
  useEffect(() => {
    if (Object.keys(responses).length > 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(responses));
    }
  }, [responses, STORAGE_KEY]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const haptics = useHaptics();

  const validateEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  const validatePhone = (v: string) => { const c = v.replace(/\D/g, ''); return c.length >= 7 && c.length <= 15; };
  const validateNumber = (v: string) => !isNaN(Number(v)) && v.trim() !== '';
  const validateRegex = (v: string, p: string) => { try { return new RegExp(p).test(v); } catch { return false; } };

  const validateField = (field: CustomField, value: string): string | null => {
    if (!value.trim() && !field.is_required) return null;
    if (field.is_required && !value.trim()) return `${field.field_title} is required`;
    switch (field.field_type) {
      case 'email': if (value.trim() && !validateEmail(value.trim())) return 'Please enter a valid email address'; break;
      case 'phone': if (value.trim() && !validatePhone(value.trim())) return 'Please enter a valid phone number (7–15 digits)'; break;
      case 'number': if (value.trim() && !validateNumber(value.trim())) return 'Please enter a valid number'; break;
      case 'text': case 'textarea': if (value.trim() && value.trim().length < 2) return `${field.field_title} must be at least 2 characters`; break;
      case 'regex': if (value.trim() && field.regex_pattern && !validateRegex(value.trim(), field.regex_pattern)) return field.regex_error_message || 'Input does not match the required format'; break;
    }
    return null;
  };

  const handleChange = (fieldId: string, value: string, field: CustomField) => {
    setResponses(prev => ({ ...prev, [fieldId]: value }));
    const err = validateField(field, value);
    setErrors(prev => ({ ...prev, [fieldId]: err || '' }));
  };

  const formatPhone = (value: string) => {
    const c = value.replace(/\D/g, '');
    if (c.length === 10) return `${c.slice(0, 5)} ${c.slice(5)}`;
    if (c.length === 12 && c.startsWith('91')) return `+91 ${c.slice(2, 7)} ${c.slice(7)}`;
    return value;
  };

  const handleSubmit = async () => {
    const errs: Record<string, string> = {};
    let hasErr = false;
    customFields.forEach(f => {
      const err = validateField(f, responses[f.id] || '');
      if (err) { errs[f.id] = err; hasErr = true; }
    });
    setErrors(errs);
    if (hasErr) {
      haptics.error();
      toast({ title: 'Validation Error', description: 'Please fix the errors below.', variant: 'destructive' });
      return;
    }
    haptics.medium();
    setIsSubmitting(true);
    try {
      await onSubmit(responses);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-1">Additional Information</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Please provide the following details to complete your registration.
        </p>
      </div>

      <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-6 space-y-5">
        {customFields.map((field) => (
          <div key={field.id} className="space-y-1.5">
            <Label className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
              <span>{field.field_title}</span>
              {field.is_required && <span className="text-red-500 text-xs">*</span>}
              {field.field_info && (
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      onClick={() => haptics.tap()}
                      className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                    >
                      <Info className="w-3.5 h-3.5" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="z-[200] max-w-xs text-sm bg-white/95 dark:bg-gray-800/95 border border-gray-200/50 dark:border-gray-700/50" align="start">
                    {field.field_info}
                  </PopoverContent>
                </Popover>
              )}
            </Label>

            {field.field_type === 'select' ? (
              <Select value={responses[field.id] || ''} onValueChange={v => { haptics.tap(); handleChange(field.id, v, field); }}>
                <SelectTrigger
                  onClick={() => haptics.tap()}
                  className={`bg-gray-50/50 dark:bg-gray-800/40 backdrop-blur-sm border-gray-200/50 dark:border-gray-700/50 h-10 text-sm ${errors[field.id] ? 'border-red-400 dark:border-red-500' : ''}`}
                >
                  <SelectValue placeholder={field.placeholder || 'Select an option'} />
                </SelectTrigger>
                <SelectContent className="z-[200]">
                  {field.field_options?.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                </SelectContent>
              </Select>
            ) : field.field_type === 'multiple_choice' ? (
              <div className={`space-y-2 ${errors[field.id] ? 'border border-red-400 dark:border-red-500 rounded-lg p-3' : ''}`}>
                {field.field_options?.map(option => {
                  const stored = responses[field.id] || '';
                  const selected = stored.split(',').map(s => s.trim()).filter(Boolean);
                  const checked = selected.includes(option);
                  return (
                    <div key={option} className="flex items-center gap-2">
                      <Checkbox
                        id={`${field.id}-${option}`}
                        checked={checked}
                        onCheckedChange={val => {
                          haptics.tap();
                          const next = val ? [...selected, option] : selected.filter(s => s !== option);
                          handleChange(field.id, next.join(', '), field);
                        }}
                      />
                      <Label htmlFor={`${field.id}-${option}`} className="text-sm font-normal cursor-pointer text-gray-700 dark:text-gray-300">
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
                onChange={e => handleChange(field.id, e.target.value, field)}
                className={`bg-gray-50/50 dark:bg-gray-800/40 backdrop-blur-sm border-gray-200/50 dark:border-gray-700/50 text-base md:text-sm resize-none ${errors[field.id] ? 'border-red-400 dark:border-red-500' : ''}`}
                rows={3}
              />
            ) : (
              <Input
                type={field.field_type === 'phone' ? 'tel' : field.field_type === 'regex' ? 'text' : field.field_type}
                placeholder={field.placeholder ?? (
                  field.field_type === 'email' ? 'example@email.com' :
                    field.field_type === 'phone' ? '98765 43210' :
                      field.field_type === 'number' ? 'Enter a number' :
                        `Enter ${field.field_title.toLowerCase()}`
                )}
                value={responses[field.id] || ''}
                onChange={e => {
                  let v = e.target.value;
                  if (field.field_type === 'phone') v = formatPhone(v);
                  handleChange(field.id, v, field);
                }}
                className={`bg-gray-50/50 dark:bg-gray-800/40 backdrop-blur-sm border-gray-200/50 dark:border-gray-700/50 h-10 text-base md:text-sm ${errors[field.id] ? 'border-red-400 dark:border-red-500' : ''}`}
              />
            )}
            {errors[field.id] && (
              <p className="text-xs text-red-500 dark:text-red-400">{errors[field.id]}</p>
            )}
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <Button
          onClick={handleSubmit}
          disabled={isSubmitting}
          className="w-full h-10 px-5 rounded-xl text-sm font-medium shadow-sm transition-all duration-200 bg-gray-900 hover:bg-gray-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white"
        >
          {isSubmitting
            ? <><Loader size="sm" className="mr-2" />Saving...</>
            : isOnlyStep ? 'Complete Registration' : 'Continue to Payment →'
          }
        </Button>
        <p className="text-xs text-gray-400 dark:text-gray-500 text-center">
          All fields marked with <span className="text-red-500">*</span> are required.
        </p>
      </div>
    </div>
  );
}

// ============================================
// SCREENSHOT UPLOAD COMPONENT
// ============================================
function ScreenshotUpload({
  onFileSelect, selectedFile, onClear, preview, isValidating, validationResult, transactionCheckResult,
}: {
  onFileSelect: (file: File) => void;
  selectedFile: File | null;
  onClear: () => void;
  preview: string | null;
  isValidating: boolean;
  validationResult: any;
  transactionCheckResult: any;
}) {
  const [isDragging, setIsDragging] = useState(false);
  const haptics = useHaptics();

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file?.type.startsWith('image/')) onFileSelect(file);
  }, [onFileSelect]);

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <div className="flex items-center justify-center w-6 h-6 rounded-full bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 text-xs font-medium">2</div>
          <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">Upload Payment Screenshot</h3>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400 ml-8">Upload a screenshot with the UTR number visible</p>
      </div>

      {!selectedFile ? (
        <div
          onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={e => { e.preventDefault(); setIsDragging(false); }}
          onDrop={handleDrop}
          className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-all min-h-[140px] flex flex-col justify-center ${isDragging
              ? 'border-blue-400 bg-blue-50/50 dark:bg-blue-900/10 backdrop-blur-sm'
              : 'border-gray-200/70 dark:border-gray-700/60 hover:border-blue-300 dark:hover:border-blue-700 bg-gray-50/50 dark:bg-gray-800/40 backdrop-blur-sm'
            }`}
        >
          <input
            type="file"
            accept="image/*"
            tabIndex={-1}
            onChange={e => {
              e.target.blur();
              const f = e.target.files?.[0];
              if (f) onFileSelect(f);
            }}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer text-[16px]"
          />
          <div className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-white/80 dark:bg-gray-700/60 backdrop-blur-sm border border-gray-200/50 dark:border-gray-600/50 flex items-center justify-center shadow-sm">
              <Upload className="h-5 w-5 text-gray-500 dark:text-gray-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-900 dark:text-gray-100">Drop your screenshot here</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">or click to browse · PNG, JPG up to 5MB</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="relative bg-gray-50/50 dark:bg-gray-800/40 backdrop-blur-sm rounded-xl p-4 border border-gray-200/50 dark:border-gray-700/50 min-h-[140px] flex flex-col justify-center overflow-hidden">
          {isValidating && preview && (
            <div className="absolute inset-0 z-10 pointer-events-none rounded-xl overflow-hidden">
              {/* Mesh Grid Overlay */}
              <div
                className="absolute inset-0 opacity-[0.08] dark:opacity-[0.15]"
                style={{
                  backgroundImage: `linear-gradient(to right, #60a5fa 1px, transparent 1px), linear-gradient(to bottom, #60a5fa 1px, transparent 1px)`,
                  backgroundSize: '15px 15px'
                }}
              />

              {/* Horizontal Scanning Shimmer */}
              <div
                className="absolute inset-y-0 -left-1/4 w-1/2 bg-gradient-to-r from-transparent via-blue-400/25 to-transparent animate-[horizontal-shimmer_2s_linear_infinite]"
              />

              {/* Central Pulse Ring */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-16 h-16 border border-blue-400/30 rounded-full animate-[ping_2s_cubic-bezier(0,0,0.2,1)_infinite]" />
              </div>

              {/* Corner Indicators */}
              <div className="absolute top-2 left-2 w-4 h-4 border-l border-t border-blue-400/60 rounded-tl-sm animate-pulse" />
              <div className="absolute top-2 right-2 w-4 h-4 border-r border-t border-blue-400/60 rounded-tr-sm animate-pulse" />
              <div className="absolute bottom-2 left-2 w-4 h-4 border-l border-b border-blue-400/60 rounded-bl-sm animate-pulse" />
              <div className="absolute bottom-2 right-2 w-4 h-4 border-r border-b border-blue-400/60 rounded-br-sm animate-pulse" />
            </div>
          )}
          <div className="flex items-start gap-4 w-full">
            <div className="relative w-20 h-20 rounded-lg overflow-hidden bg-gray-200 dark:bg-gray-700 shrink-0">
              {preview ? <img src={preview} alt="Payment screenshot" className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center"><ImageIcon className="h-8 w-8 text-gray-400" /></div>}
              {!selectedFile && preview && (
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                  <Upload className="h-4 w-4 text-white animate-pulse" />
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0 w-full overflow-hidden">
              <p className="text-sm font-medium text-gray-900 dark:text-gray-100 break-all w-full">
                {selectedFile
                  ? (selectedFile.name.length > 25
                    ? `${selectedFile.name.substring(0, 10)}...${selectedFile.name.substring(selectedFile.name.length - 10)}`
                    : selectedFile.name)
                  : 'Restore screenshot'}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{selectedFile ? `${(selectedFile.size / 1024).toFixed(1)} KB` : 'Please re-pick file to submit'}</p>
              {isValidating && (
                <p className="text-xs text-blue-600 dark:text-blue-400 mt-2 flex items-center gap-1"><Loader size="sm" className="text-blue-600" /> Validating with AI...</p>
              )}
              {!isValidating && validationResult && (
                <div className="mt-2">
                  <p className={`text-xs flex items-center gap-1 ${validationResult.isValid ? 'text-green-600 dark:text-green-400' : 'text-yellow-600 dark:text-yellow-400'}`}>
                    {validationResult.isValid ? <><CheckCircle className="w-3 h-3" /> Valid ({validationResult.confidence}% confidence)</> : <><AlertTriangle className="w-3 h-3" /> AI Warning – can still submit</>}
                  </p>
                  {transactionCheckResult?.transactionExists && (
                    <p className="text-xs text-red-600 dark:text-red-400 mt-1 flex items-center gap-1"><XCircle className="w-3 h-3" /> Duplicate transaction detected</p>
                  )}
                </div>
              )}
            </div>
            <button
              onClick={() => {
                haptics.tap();
                onClear();
              }}
              className="shrink-0 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {!isValidating && validationResult && !validationResult.isValid && (
            <div className="mt-4 p-3 bg-yellow-50/50 dark:bg-yellow-900/10 border border-yellow-100/50 dark:border-yellow-900/20 rounded-lg animate-in fade-in slide-in-from-top-1 duration-300">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 text-yellow-600 dark:text-yellow-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-yellow-800 dark:text-yellow-300">Screenshot Analysis</p>
                  <p className="text-xs text-yellow-700/90 dark:text-yellow-400/80 leading-relaxed italic line-clamp-4">{validationResult.reason}</p>
                </div>
              </div>
            </div>
          )}

          {!isValidating && transactionCheckResult?.transactionExists && (
            <div className="mt-2 p-2 bg-red-50/50 dark:bg-red-900/10 border border-red-100/50 dark:border-red-900/20 rounded-lg flex items-center gap-2">
              <XCircle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0" />
              <p className="text-[11px] font-medium text-red-800 dark:text-red-300">This transaction was already used for {transactionCheckResult.eventTitle}.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================
// MAIN UPI PAYMENT MODAL
// ============================================
const UPIPaymentModal: React.FC<UPIPaymentModalProps> = ({
  isOpen, onClose, eventTitle, ticketPrice, eventUpiId, eventId, hostName,
  paymentMethod = 'upi', offlineInstructions, forceCustomFieldsOnly = false,
  onPaymentComplete, onOfflinePaymentComplete, customFields = [], onCustomFieldsAndPaymentComplete, onCustomFieldsOnlyComplete, userId, userName
}) => {
  const hasCustomFields = customFields.length > 0;
  const hasPayment = ticketPrice > 0;
  const flowHasPayment = hasPayment && !forceCustomFieldsOnly;
  const hasUpiPayment = paymentMethod === 'upi' || paymentMethod === 'both';
  const hasOfflinePayment = paymentMethod === 'offline' || paymentMethod === 'both';
  const needsPaymentMethodChoice = flowHasPayment && hasUpiPayment && hasOfflinePayment;

  // Steps: custom fields (if any), payment method selection (if both),
  // upi-input (if no eventUpiId), payment (UPI), offline (instructions + submit)
  type Step = 'custom-fields' | 'payment-method' | 'upi-input' | 'payment' | 'offline';

  const getInitialStep = (): Step => {
    if (hasCustomFields) return 'custom-fields';
    if (!flowHasPayment) return 'payment';
    if (needsPaymentMethodChoice) return 'payment-method';
    if (hasOfflinePayment && !hasUpiPayment) return 'offline';
    if (hasUpiPayment && !eventUpiId?.trim()) return 'upi-input';
    return 'payment';
  };

  const MODAL_DATA_KEY = `nx_modal_data_${eventId}_${userId || 'guest'}`;
  const ACTIVE_FLAG = `nx_modal_active_${eventId}_${userId || 'guest'}`;

  // When modal is open, ensure the flag is set so we can recover from OS unloads (e.g. switching to UPI app)
  useEffect(() => {
    if (isOpen) {
      localStorage.setItem(ACTIVE_FLAG, 'true');
    }
  }, [isOpen, ACTIVE_FLAG]);

  // Sync load from localStorage
  const getSavedData = () => {
    try {
      const s = localStorage.getItem(MODAL_DATA_KEY);
      return s ? JSON.parse(s) : null;
    } catch (e) { return null; }
  };
  const savedData = getSavedData();

  const [currentStep, setCurrentStep] = useState<Step>(() => savedData?.currentStep || getInitialStep());
  const [customFieldResponses, setCustomFieldResponses] = useState<Record<string, string>>(() => savedData?.responses || {});
  const [upiId, setUpiId] = useState(() => savedData?.upiId || '');
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(() => savedData?.preview || null);
  const [isUploading, setIsUploading] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [isOfflineSubmitting, setIsOfflineSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [validationResult, setValidationResult] = useState<{ isValid: boolean; confidence: number; reason: string; transactionId?: string } | null>(() => savedData?.validationResult || null);
  const [transactionCheckResult, setTransactionCheckResult] = useState<{ transactionExists: boolean; eventTitle?: string; userName?: string } | null>(() => savedData?.transactionResult || null);
  const [couponCode, setCouponCode] = useState('');
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string, discount: number, type: 'rs' | 'percent' } | null>(() => savedData?.appliedCoupon || null);
  const [showGrandAnimation, setShowGrandAnimation] = useState(false);
  const [availableCoupons, setAvailableCoupons] = useState<any[]>([]);

  const haptics = useHaptics();
  const { toast } = useToast();

  useEffect(() => {
    const fetchCoupons = async () => {
      if (!isOpen || !eventId) return;
      const { data } = await supabase
        .from('coupons')
        .select('*')
        .eq('event_id', eventId)
        .eq('visibility', 'public')
        .eq('is_active', true);

      if (data) {
        // Filter out expired coupons locally
        setAvailableCoupons(data.filter(c => c.max_uses === null || Number(c.current_uses) < Number(c.max_uses)));
      }
    };
    fetchCoupons();
  }, [isOpen, eventId]);

  // SAVE STATE whenever relevant pieces change
  useEffect(() => {
    try {
      const data: any = {
        currentStep,
        responses: customFieldResponses,
        validationResult,
        transactionResult: transactionCheckResult,
        upiId,
        appliedCoupon
      };

      // Save the preview if we have it
      if (screenshotPreview) {
        data.preview = screenshotPreview;
      }

      localStorage.setItem(MODAL_DATA_KEY, JSON.stringify(data));
    } catch (e) {
      console.warn('LocalStorage quota exceeded, saving partial state');
      // Retry without preview to at least keep the analysis and step progress
      try {
        const partialData = {
          currentStep,
          responses: customFieldResponses,
          validationResult,
          transactionResult: transactionCheckResult,
          upiId
        };
        localStorage.setItem(MODAL_DATA_KEY, JSON.stringify(partialData));
      } catch (e2) { }
    }
  }, [currentStep, customFieldResponses, validationResult, transactionCheckResult, screenshotPreview, upiId, appliedCoupon, MODAL_DATA_KEY]);

  const generateUPIUrl = (id: string, amount: number) =>
    `upi://pay?pa=${encodeURIComponent(id)}&pn=${encodeURIComponent(hostName || 'Event Host')}&tn=${encodeURIComponent(`${eventTitle} - ${userName || 'Registration'}`)}&am=${amount}&cu=INR`;

  const activeUpiId = upiId || eventUpiId || '';


  // Lock body scroll
  useEffect(() => {
    if (isOpen) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = '';
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  const handleClose = () => {
    localStorage.removeItem(ACTIVE_FLAG);
    setCurrentStep(getInitialStep());
    setCustomFieldResponses({});
    setUpiId('');
    setScreenshotFile(null);
    setScreenshotPreview(null);
    setValidationResult(null);
    setTransactionCheckResult(null);
    setAppliedCoupon(null);
    setCouponCode('');
    setIsOfflineSubmitting(false);
    onClose();
  };

  const handleBack = () => {
    haptics.tap();
    if (currentStep === 'payment') {
      if (needsPaymentMethodChoice) {
        setCurrentStep('payment-method');
      } else if (!eventUpiId?.trim()) {
        setCurrentStep('upi-input');
      } else if (hasCustomFields) {
        setCurrentStep('custom-fields');
      } else {
        handleClose();
      }
    } else if (currentStep === 'upi-input') {
      if (needsPaymentMethodChoice) {
        setCurrentStep('payment-method');
      } else if (hasCustomFields) {
        setCurrentStep('custom-fields');
      } else {
        handleClose();
      }
    } else if (currentStep === 'offline') {
      if (needsPaymentMethodChoice) {
        setCurrentStep('payment-method');
      } else if (hasCustomFields) {
        setCurrentStep('custom-fields');
      } else {
        handleClose();
      }
    } else if (currentStep === 'payment-method') {
      if (hasCustomFields) setCurrentStep('custom-fields');
      else handleClose();
    } else {
      handleClose();
    }
  };

  const handleApplyCoupon = async (forcedCode?: string) => {
    const codeToApply = (forcedCode || couponCode).trim();
    if (!codeToApply) return;

    console.log(`[REG-FLOW] handleApplyCoupon: attempting ${codeToApply}`);
    setIsApplyingCoupon(true);
    haptics.tap();

    try {
      const { data, error } = await supabase
        .from('coupons')
        .select('*')
        .eq('event_id', eventId)
        .eq('is_active', true)
        .ilike('code', codeToApply)
        .maybeSingle();

      if (error || !data) {
        toast({ title: 'Invalid Coupon', description: 'This coupon code does not exist.', variant: 'destructive' });
        haptics.error();
        setIsApplyingCoupon(false);
        return;
      }

      if (data.max_uses !== null && data.current_uses >= data.max_uses) {
        toast({ title: 'Coupon Expired', description: 'This coupon has reached its maximum usage limit.', variant: 'destructive' });
        haptics.error();
        setIsApplyingCoupon(false);
        return;
      }

      setAppliedCoupon({ code: data.code, discount: data.discount_value, type: data.discount_type as 'rs' | 'percent' });
      console.log(`[REG-FLOW] handleApplyCoupon: success, discount=${data.discount_value}${data.discount_type}`);
      
      // Trigger celebratory animation
      setShowGrandAnimation(true);
      setTimeout(() => setShowGrandAnimation(false), 2400);

      // Clear validation result if price changes
      if (screenshotFile) {
        setValidationResult(null);
        setTransactionCheckResult(null);
      }
      toast({ title: 'Coupon Applied!', description: `You saved ${data.discount_type === 'rs' ? '₹' : ''}${data.discount_value}${data.discount_type === 'percent' ? '%' : ''} on this registration.` });
      haptics.success();
    } catch (err: any) {
      toast({ title: 'Error', description: 'Failed to apply coupon.', variant: 'destructive' });
      haptics.error();
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  const calculateDiscountedPrice = () => {
    if (!appliedCoupon) return ticketPrice;
    if (appliedCoupon.type === 'rs') return Math.max(0, ticketPrice - appliedCoupon.discount);
    return Math.max(0, ticketPrice - (ticketPrice * (appliedCoupon.discount / 100)));
  };

  const finalPrice = calculateDiscountedPrice();

  const upiUrl = activeUpiId ? generateUPIUrl(activeUpiId, finalPrice) : '';

  // ── Custom fields submit ──
  const handleCustomFieldsSubmit = async (responses: Record<string, string>) => {
    console.log(`[REG-FLOW] handleCustomFieldsSubmit (Modal): received`, responses);
    setCustomFieldResponses(responses);
    if (!flowHasPayment) {
      // No payment needed — just fire the callback and close
      console.log(`[REG-FLOW] handleCustomFieldsSubmit (Modal): no payment needed, calling onCustomFieldsOnlyComplete`);
      onCustomFieldsOnlyComplete?.(responses);

      // Clear persistence on success
      localStorage.removeItem(MODAL_DATA_KEY);
      const STORAGE_KEY = `custom_fields_${eventId}_${userId || 'guest'}`;
      localStorage.removeItem(STORAGE_KEY);

      handleClose();
      return;
    }
    // Move to payment
    haptics.medium();
    if (needsPaymentMethodChoice) {
      setCurrentStep('payment-method');
    } else if (hasOfflinePayment && !hasUpiPayment) {
      setCurrentStep('offline');
    } else if (!eventUpiId?.trim()) {
      setCurrentStep('upi-input');
    } else {
      setCurrentStep('payment');
    }
  };

  // ── UPI ID input submit ──
  const handleUpiSubmit = () => {
    if (!upiId.trim()) { toast({ title: 'UPI ID Required', description: 'Please enter a valid UPI ID', variant: 'destructive' }); return; }
    if (!validateUPIId(upiId.trim())) { toast({ title: 'Invalid UPI ID', description: 'Please enter a valid UPI ID (e.g., username@bank)', variant: 'destructive' }); return; }
    const suspicious = detectSuspiciousPatterns(upiId);
    if (suspicious.length > 0) {
      haptics.error();
      logSecurityEvent('Suspicious UPI ID detected', { upiId, patterns: suspicious });
      toast({ title: 'Invalid Input', description: 'Please enter a valid UPI ID', variant: 'destructive' });
      return;
    }
    haptics.medium();
    setCurrentStep('payment');
  };

  // ── Screenshot select ──
  const handleFileSelect = useCallback(async (file: File) => {
    haptics.tap();
    const validation = validateFileUpload(file);
    if (!validation.isValid) { toast({ title: 'Invalid File', description: validation.error || 'Please select a valid image file', variant: 'destructive' }); return; }
    const suspicious = detectSuspiciousPatterns(file.name);
    if (suspicious.length > 0) { logSecurityEvent('Suspicious filename', { filename: file.name, patterns: suspicious }); toast({ title: 'Invalid File', description: 'Please select a valid image file', variant: 'destructive' }); return; }

    setScreenshotFile(file);
    setValidationResult(null);
    setTransactionCheckResult(null);

    console.log(`[REG-FLOW] handleFileSelect: file=${file.name}, size=${file.size}`);
    const reader = new FileReader();
    reader.onload = async (e) => {
      const imageData = e.target?.result as string;
      const compressed = await compressImage(imageData);
      setScreenshotPreview(compressed);
      setIsValidating(true);
      console.log(`[REG-FLOW] handleFileSelect: starting AI validation`);
      try {
        const result = await validatePaymentScreenshot(imageData, finalPrice, activeUpiId);
        const transactionId = result.detectedTransactionId || extractTransactionId(imageData);
        const updatedResult = { ...result, transactionId: transactionId || undefined };
        setValidationResult(updatedResult);
        if (transactionId) {
          const txCheck = await checkTransactionExists(transactionId);
          setTransactionCheckResult(txCheck);
          if (txCheck.transactionExists) {
            haptics.error();
            toast({ title: 'Duplicate Transaction', description: `Already used for "${txCheck.eventTitle}"`, variant: 'destructive' });
            return;
          }
        }
        if (result.isValid) {
          console.log(`[REG-FLOW] handleFileSelect: AI validation success, confidence=${result.confidence}`);
          haptics.success();
          toast({ title: 'Valid Payment Screenshot', description: `Verified with ${result.confidence}% confidence` });
        } else {
          console.log(`[REG-FLOW] handleFileSelect: AI validation warning: ${result.reason}`);
          haptics.warning();
          toast({ title: 'AI Warning', description: result.reason, variant: 'destructive' });
        }
      } catch {
        haptics.error();
        setValidationResult({ isValid: false, confidence: 0, reason: 'Validation failed' });
        toast({ title: 'Validation Error', description: 'Failed to validate. You can still proceed.', variant: 'destructive' });
      } finally {
        setIsValidating(false);
      }
    };
    reader.readAsDataURL(file);
  }, [activeUpiId, finalPrice, toast]);

  const handleClearFile = useCallback(() => {
    haptics.tap();
    setScreenshotFile(null);
    setScreenshotPreview(null);
    setValidationResult(null);
    setTransactionCheckResult(null);
  }, [haptics]);

  const copyUPIId = async () => {
    if (!activeUpiId) return;
    const ok = await copyAction(activeUpiId);
    if (ok) {
      haptics.success();
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
    else {
      haptics.error();
      toast({ title: 'Error', description: 'Unable to copy', variant: 'destructive' });
    }
  };

  // ── Final payment submit ──
  const handleVerificationSubmit = async () => {
    if (finalPrice > 0 && !screenshotFile) { toast({ title: 'Screenshot Required', description: 'Please upload your payment screenshot', variant: 'destructive' }); return; }
    if (finalPrice > 0 && transactionCheckResult?.transactionExists) { toast({ title: 'Duplicate Transaction', description: 'This screenshot has already been used.', variant: 'destructive' }); return; }

    console.log(`[REG-FLOW] handleVerificationSubmit: start, price=${finalPrice}, hasScreenshot=${!!screenshotFile}`);
    setIsUploading(true);
    try {
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      if (!currentUser) throw new Error('Not authenticated');

      let screenshotUrl = undefined;
      let finalValidationResult = validationResult;

      // Inject the applied coupon code and final price into the validation result so the host can see it
      finalValidationResult = {
        ...(finalValidationResult || {}),
        appliedCouponCode: appliedCoupon?.code,
        finalPrice: finalPrice,
        originalPrice: ticketPrice,
        discountValue: appliedCoupon?.discount,
        discountType: appliedCoupon?.type
      } as any;

      if (finalPrice > 0 && screenshotFile) {
        const result = await processPaymentScreenshot(screenshotFile, eventId, currentUser.id);
        if (!result.success) throw new Error(result.error || 'Failed to process payment');
        screenshotUrl = result.screenshotUrl;

        if (validationResult?.transactionId) {
          await storeTransaction({ transactionId: validationResult.transactionId, eventId, userId: currentUser.id, amount: finalPrice, upiId: activeUpiId, paymentMethod: 'upi', screenshotUrl }).catch(() => { });
        }
      }

      // Best effort update of coupon count
      if (appliedCoupon) {
        try {
          await supabase.rpc('increment_coupon_uses', { coupon_code: appliedCoupon.code, event_uuid: eventId });
        } catch (e) {
          console.error("Failed to increment coupon uses:", e);
        }
      }

      if (finalPrice <= 0) {
        toast({ title: 'Registration Successful', description: 'Your free registration is confirmed.' });
      } else {
        toast({ title: 'Payment Verification Submitted', description: 'Your registration will be confirmed after verification.' });
      }
      if (hasCustomFields && onCustomFieldsAndPaymentComplete) {
        console.log(`[REG-FLOW] handleVerificationSubmit: calling onCustomFieldsAndPaymentComplete`);
        onCustomFieldsAndPaymentComplete(customFieldResponses, activeUpiId, screenshotUrl, finalValidationResult, finalPrice);
      } else {
        console.log(`[REG-FLOW] handleVerificationSubmit: calling onPaymentComplete`);
        onPaymentComplete(activeUpiId, screenshotUrl, finalValidationResult, finalPrice);
      }

      // Clear persistence on success
      localStorage.removeItem(MODAL_DATA_KEY);
      const STORAGE_KEY = `custom_fields_${eventId}_${userId || 'guest'}`;
      localStorage.removeItem(STORAGE_KEY);

      haptics.magic();
      handleClose();
    } catch (error) {
      haptics.error();
      toast({ title: 'Upload Failed', description: 'Please try again.', variant: 'destructive' });
    } finally {
      setIsUploading(false);
    }
  };

  const handleOfflineSubmit = async () => {
    if (finalPrice <= 0) {
      const couponResult = {
        appliedCouponCode: appliedCoupon?.code,
        finalPrice,
        originalPrice: ticketPrice,
        discountValue: appliedCoupon?.discount,
        discountType: appliedCoupon?.type
      };
      if (hasCustomFields && onCustomFieldsAndPaymentComplete) {
        onCustomFieldsAndPaymentComplete(customFieldResponses, activeUpiId, undefined, couponResult, finalPrice);
      } else {
        onPaymentComplete(activeUpiId, undefined, couponResult, finalPrice);
      }

      // Clear persistence on success
      localStorage.removeItem(MODAL_DATA_KEY);
      const STORAGE_KEY = `custom_fields_${eventId}_${userId || 'guest'}`;
      localStorage.removeItem(STORAGE_KEY);

      haptics.magic();
      handleClose();
      return;
    }

    if (!onOfflinePaymentComplete) {
      handleClose();
      return;
    }
    setIsOfflineSubmitting(true);
    haptics.medium();
    try {
      await onOfflinePaymentComplete(customFieldResponses);
      toast({ title: 'Offline Payment Request Submitted', description: 'Your request has been sent to the host for verification.' });

      // Clear persistence on success
      localStorage.removeItem(MODAL_DATA_KEY);
      const STORAGE_KEY = `custom_fields_${eventId}_${userId || 'guest'}`;
      localStorage.removeItem(STORAGE_KEY);

      haptics.magic();
      handleClose();
    } catch (error) {
      haptics.error();
      toast({ title: 'Error', description: 'Failed to submit offline payment request. Please try again.', variant: 'destructive' });
    } finally {
      setIsOfflineSubmitting(false);
    }
  };

  const renderCouponSection = () => (
    <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-4 sm:p-5">
      <div className="mb-2 sm:mb-3">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 uppercase tracking-wider">Apply Coupon</h3>
      </div>
      {!appliedCoupon ? (
        <div className="space-y-3 sm:space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="ENTER CODE"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              className="bg-gray-50/50 dark:bg-gray-800/40 border-gray-200/50 dark:border-gray-700/50 h-9 rounded-xl text-base md:text-[11px] font-mono tracking-tight uppercase"
            />
            <Button
              onClick={() => handleApplyCoupon()}
              disabled={isApplyingCoupon || !couponCode.trim()}
              className="whitespace-nowrap px-4 h-9 rounded-xl bg-blue-600 hover:bg-blue-500 transition-all text-[11px] font-bold shadow-sm active:scale-95"
            >
              {isApplyingCoupon ? <Loader size="sm" /> : 'Apply'}
            </Button>
          </div>

          {/* Available Coupons Hint */}
          {availableCoupons.length > 0 && (
            <div className="pt-1 sm:pt-2">
              <p className="text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
                Available Coupons
              </p>
              <div className="space-y-2">
                {availableCoupons.map((coupon) => (
                  <button
                    key={coupon.id}
                    onClick={() => handleApplyCoupon(coupon.code)}
                    className="w-full flex items-center justify-between p-2.5 sm:p-3 rounded-xl border border-dashed border-blue-200/60 dark:border-blue-800/40 bg-blue-50/20 dark:bg-blue-900/5 hover:bg-blue-50/50 dark:hover:bg-blue-900/10 hover:border-blue-300 dark:hover:border-blue-700/50 transition-all text-left group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center border border-blue-100/50 dark:border-blue-800/30 group-hover:scale-105 transition-transform">
                        <Ticket className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-blue-700 dark:text-blue-300">{coupon.code}</p>
                        <p className="text-[10px] sm:text-[11px] text-blue-600/60 dark:text-blue-400/60">Apply for instant discount</p>
                      </div>
                    </div>
                    <span className="text-[10px] sm:text-xs font-bold text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-900/60 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-lg border border-blue-200 dark:border-blue-800/50 shadow-sm">
                      {coupon.discount_type === 'rs' ? `₹${coupon.discount_value}` : `${coupon.discount_value}%`} OFF
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="flex items-center justify-between p-3.5 bg-green-50/40 dark:bg-green-900/10 border border-green-100/60 dark:border-green-800/40 rounded-xl shadow-sm group">
          <div className="flex items-center gap-3.5 overflow-hidden">
            <div className="w-9 h-9 rounded-full bg-green-100 dark:bg-green-900/40 flex items-center justify-center border border-green-200/50 dark:border-green-700/30 shrink-0">
              <Ticket className="w-4.5 h-4.5 text-green-600 dark:text-green-400" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-green-900 dark:text-green-100 tracking-wide uppercase truncate">
                  {appliedCoupon.code}
                </span>
                <span className="shrink-0 inline-flex items-center text-[10px] font-bold px-2 py-0.5 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded-lg border border-green-200 dark:border-green-800/50 whitespace-nowrap shadow-sm">
                  {appliedCoupon.type === 'rs' ? `₹${appliedCoupon.discount}` : `${appliedCoupon.discount}%`} OFF
                </span>
              </div>
              <p className="text-[10px] text-green-600/80 dark:text-green-400 font-medium leading-tight">Coupon code applied successfully</p>
            </div>
          </div>
          <button
            onClick={() => { 
              setAppliedCoupon(null); 
              setCouponCode(''); 
              if (screenshotFile) {
                setValidationResult(null);
                setTransactionCheckResult(null);
              }
              haptics.tap(); 
            }}
            className="p-2 ml-2 rounded-full text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all duration-200 shrink-0"
            aria-label="Remove coupon"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );

  const backLabel = (() => {
    if (currentStep === 'custom-fields' || (!hasCustomFields && !flowHasPayment)) return 'Back to event';
    if (currentStep === 'payment-method') return hasCustomFields ? 'Back to additional info' : 'Back to event';
    if (currentStep === 'offline') return needsPaymentMethodChoice ? 'Back to payment options' : hasCustomFields ? 'Back to additional info' : 'Back to event';
    if (currentStep === 'upi-input') return needsPaymentMethodChoice ? 'Back to payment options' : hasCustomFields ? 'Back to additional info' : 'Back to event';
    if (currentStep === 'payment') return needsPaymentMethodChoice ? 'Back to payment options' : hasCustomFields ? 'Back to additional info' : 'Back to event';
    return 'Back to event';
  })();

  return (
    <motion.div
      initial={{ y: '100%', opacity: 0.8 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: '100%', opacity: 0.8 }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="fixed inset-0 z-[100] flex flex-col bg-white dark:bg-black overflow-y-auto"
    >

      {/* ── Blue ambient glow ── */}
      <div className="fixed inset-0 z-0 pointer-events-none dark:hidden" style={{ backgroundImage: `radial-gradient(circle at 50% 100%, rgba(96,165,250,0.35) 0%, transparent 60%), radial-gradient(circle at 50% 100%, rgba(59,130,246,0.3) 0%, transparent 70%), radial-gradient(circle at 50% 100%, rgba(147,197,253,0.4) 0%, transparent 80%)` }} />
      <div className="fixed inset-0 z-0 pointer-events-none hidden dark:block" style={{ backgroundImage: `radial-gradient(circle at 50% 100%, rgba(37,99,235,0.45) 0%, transparent 60%), radial-gradient(circle at 50% 100%, rgba(99,102,241,0.35) 0%, transparent 70%), radial-gradient(circle at 50% 100%, rgba(59,130,246,0.25) 0%, transparent 80%)` }} />

      {/* ── Main Content ── */}
      <main className="relative z-10 flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 lg:py-8">
        {/* Back button */}
        <div className="mb-6 lg:mb-8 lg:sticky lg:top-8 z-20 w-fit">
          <button
            onClick={handleBack}
            className="group flex items-center gap-2 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 transition-all duration-200"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="text-sm font-medium">{backLabel}</span>
          </button>
        </div>

        {/* ── Step: Custom Fields ── */}
        {currentStep === 'custom-fields' && (
          <CustomFieldsStep
            customFields={customFields}
            onSubmit={handleCustomFieldsSubmit}
            onBack={handleClose}
            isOnlyStep={!flowHasPayment}
            initialResponses={customFieldResponses}
            eventId={eventId}
            userId={userId}
          />
        )}

        {/* ── Step: Payment Method Selection ── */}
        {currentStep === 'payment-method' && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-1">Choose Payment Method</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Select how you&apos;d like to pay to complete your registration.
              </p>
            </div>

            <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-6">
              <div className="space-y-5">
                <div>
                  <p className="text-xs uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-1">You&apos;re registering for</p>
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 leading-snug">{eventTitle}</h2>
                </div>
                <div className="flex items-center justify-between pt-4 border-t border-gray-200/60 dark:border-gray-700/60">
                  <span className="text-base font-medium text-gray-900 dark:text-gray-100">Amount</span>
                  <div className="text-right">
                    {appliedCoupon && (
                      <p className="text-xs text-gray-400 line-through">₹{ticketPrice.toLocaleString()}</p>
                    )}
                    <span className="text-xl font-bold text-gray-900 dark:text-gray-100">₹{finalPrice.toLocaleString()}</span>
                  </div>
                </div>
              </div>
            </div>

            {renderCouponSection()}

            <div className="space-y-3">
              {hasUpiPayment && (
                <button
                  onClick={() => {
                    haptics.tap();
                    if (!eventUpiId?.trim()) setCurrentStep('upi-input');
                    else setCurrentStep('payment');
                  }}
                  className="w-full text-left bg-white/95 dark:bg-gray-900/40 backdrop-blur-sm border border-gray-200 dark:border-gray-800 rounded-xl p-4 transition-all duration-200 hover:border-blue-400/50 dark:hover:border-blue-500/50 hover:bg-white dark:hover:bg-gray-900/60 group"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-blue-500/[0.08] dark:bg-blue-400/[0.12] flex items-center justify-center shrink-0 border border-blue-100/50 dark:border-blue-900/30 group-hover:scale-105 transition-transform duration-300">
                      <Smartphone className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <p className="font-semibold text-gray-900 dark:text-gray-100">Pay with UPI</p>
                        <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-800/50">
                          Fast
                        </span>
                      </div>
                      <p className="text-[12px] text-gray-500 dark:text-gray-400 leading-normal">
                        Pay via any UPI app and upload your screenshot for verification.
                      </p>
                    </div>
                  </div>
                </button>
              )}

              {hasOfflinePayment && (
                <button
                  onClick={() => {
                    haptics.tap();
                    setCurrentStep('offline');
                  }}
                  className="w-full text-left bg-white/95 dark:bg-gray-900/40 backdrop-blur-sm border border-gray-200 dark:border-gray-800 rounded-xl p-4 transition-all duration-200 hover:border-amber-400/50 dark:hover:border-amber-500/50 hover:bg-white dark:hover:bg-gray-900/60 group"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-amber-500/[0.08] dark:bg-amber-400/[0.12] flex items-center justify-center shrink-0 border border-amber-100/50 dark:border-amber-900/30 group-hover:scale-105 transition-transform duration-300">
                      <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <p className="font-semibold text-gray-900 dark:text-gray-100">Pay Offline</p>
                        <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border border-amber-100 dark:border-amber-800/50">
                          Manual
                        </span>
                      </div>
                      <p className="text-[12px] text-gray-500 dark:text-gray-400 leading-normal">
                        Follow the host&apos;s instructions and submit your offline payment request.
                      </p>
                    </div>
                  </div>
                </button>
              )}
            </div>

            <p className="text-xs text-gray-400 dark:text-gray-500 text-center">
              Choose the option that works best for you. The host will verify all paid registrations.
            </p>
          </div>
        )}

        {/* ── Step: Offline Payment ── */}
        {currentStep === 'offline' && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-1">Offline Payment</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Complete your payment offline and submit the request for verification.
              </p>
            </div>

            <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-6">
              <div className="space-y-5">
                <div>
                  <p className="text-xs uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-1">You&apos;re registering for</p>
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 leading-snug">{eventTitle}</h2>
                </div>
                <div className="flex items-center justify-between pt-4 border-t border-gray-200/60 dark:border-gray-700/60">
                  <span className="text-base font-medium text-gray-900 dark:text-gray-100">Amount</span>
                  <div className="text-right">
                    {appliedCoupon && (
                      <p className="text-xs text-gray-400 line-through">₹{ticketPrice.toLocaleString()}</p>
                    )}
                    <span className="text-xl font-bold text-gray-900 dark:text-gray-100">₹{finalPrice.toLocaleString()}</span>
                  </div>
                </div>
              </div>
            </div>

            {renderCouponSection()}

            {finalPrice > 0 ? (
              <>
                <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-6">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-full bg-blue-50/80 dark:bg-blue-900/30 flex items-center justify-center border border-blue-100/60 dark:border-blue-800/40 shrink-0">
                      <AlertCircle className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-1">Payment Instructions</p>
                      <p className="text-sm text-gray-700 dark:text-gray-300">
                        {offlineInstructions?.trim() || 'Please contact the host for payment details.'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-6">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-full bg-amber-50/80 dark:bg-amber-900/30 flex items-center justify-center border border-amber-100/60 dark:border-amber-800/40 shrink-0">
                      <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-1">Important</p>
                      <p className="text-sm text-gray-700 dark:text-gray-300">
                        After you pay offline, submit the request below. The host will verify your payment and confirm your registration.
                      </p>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="bg-green-50/50 dark:bg-green-900/10 border border-green-200/50 dark:border-green-800/50 backdrop-blur-md rounded-xl shadow-lg p-6 text-center space-y-3">
                <div className="w-12 h-12 bg-green-100 dark:bg-green-900/40 rounded-full flex items-center justify-center mx-auto border border-green-200 dark:border-green-800/60">
                  <Check className="w-6 h-6 text-green-600 dark:text-green-400" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-green-900 dark:text-green-100">100% Discount Applied!</h3>
                  <p className="text-sm text-green-700 dark:text-green-300 mt-1">No payment required. You can complete your registration now.</p>
                </div>
              </div>
            )}

            <Button
              onClick={handleOfflineSubmit}
              disabled={isOfflineSubmitting}
              className="w-full h-10 px-5 rounded-xl text-sm font-medium shadow-sm transition-all duration-200 bg-gray-900 hover:bg-gray-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white"
            >
              {isOfflineSubmitting
                ? <><Loader size="sm" className="mr-2" />Submitting...</>
                : finalPrice > 0 ? 'Submit Offline Payment Request' : 'Complete Registration'}
            </Button>
            <p className="text-xs text-gray-400 dark:text-gray-500 text-center">
              {finalPrice > 0
                ? 'You\'ll receive a confirmation once the host verifies your payment.'
                : 'Your registration will be confirmed immediately.'}
            </p>
          </div>
        )}

        {/* ── Step: UPI ID Input ── */}
        {currentStep === 'upi-input' && (
          <div className="max-w-md mx-auto">
            <div className="mb-8">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-1">Set Up UPI Payment</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">Enter the UPI ID to receive payments for this event.</p>
            </div>
            <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-6 space-y-5">
              <div className="flex items-center justify-center">
                <div className="w-16 h-16 bg-blue-50 dark:bg-blue-900/20 rounded-full flex items-center justify-center">
                  <QrCode className="w-8 h-8 text-blue-600 dark:text-blue-400" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="upi-id" className="text-sm font-medium text-gray-700 dark:text-gray-300">UPI ID</Label>
                <input id="upi-id" type="text" placeholder="username@bank" value={upiId} onChange={e => setUpiId(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleUpiSubmit()}
                  className="w-full text-center bg-gray-50/50 dark:bg-gray-800/40 backdrop-blur-sm border border-gray-200/50 dark:border-gray-700/50 rounded-lg h-10 px-3 text-base md:text-sm text-gray-900 dark:text-gray-100 outline-none focus:ring-2 focus:ring-blue-500/30 transition-all" />
                <p className="text-xs text-gray-400 text-center">e.g. john@okicici</p>
              </div>
              <Button
                onClick={() => {
                  haptics.tap();
                  handleUpiSubmit();
                }}
                className="w-full h-10 px-5 rounded-xl text-sm font-medium shadow-sm transition-all duration-200 bg-gray-900 hover:bg-gray-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white"
              >
                Continue
              </Button>
            </div>
          </div>
        )}

        {/* ── Step: Payment ── */}
        {currentStep === 'payment' && (
          <div className="space-y-8">
            <div className="text-left">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-1">Complete Your Registration</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">Apply coupon and pay via UPI to confirm</p>
            </div>

            <div className="grid lg:grid-cols-5 gap-8 lg:gap-12">

              {/* LEFT: Event Summary (Stay above flow on mobile) */}
              <div className="lg:col-span-2 order-1 lg:order-1">
                <div className="lg:sticky lg:top-24 space-y-6">
                  <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-6">
                    <div className="space-y-5">
                      <div>
                        <p className="text-xs uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-1">You&apos;re registering for</p>
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 leading-snug">{eventTitle}</h2>
                      </div>
                      {hostName && (
                        <div className="flex items-center gap-3 text-sm text-gray-500 dark:text-gray-400">
                          <Users className="h-4 w-4 shrink-0" />
                          <span>Hosted by {hostName}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between pt-4 border-t border-gray-200/60 dark:border-gray-700/60">
                        <span className="text-base font-medium text-gray-900 dark:text-gray-100">Total</span>
                        <div className="text-right">
                          {appliedCoupon && (
                            <p className="text-xs text-gray-400 line-through">₹{ticketPrice.toLocaleString()}</p>
                          )}
                          <span className="text-xl font-bold text-gray-900 dark:text-gray-100">₹{finalPrice.toLocaleString()}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Coupon Section */}
                  {renderCouponSection()}
                </div>
              </div>

              {/* RIGHT: Payment Flow */}
              <div className="lg:col-span-3 order-2 lg:order-2 space-y-6">


                {finalPrice > 0 ? (
                  <>
                    {/* Step 1: Scan & Pay */}
                    <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-6 space-y-5">
                      <div>
                        <div className="flex items-center gap-2 mb-0.5">
                          <div className="flex items-center justify-center w-6 h-6 rounded-full bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 text-xs font-medium">1</div>
                          <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">Scan &amp; Pay</h3>
                        </div>
                        <p className="text-sm text-gray-500 dark:text-gray-400 ml-8">Pay ₹{finalPrice.toLocaleString()} by scanning the QR code or using the UPI ID</p>
                      </div>

                      {/* QR */}
                      <div className="flex flex-col items-center">
                        <div className="bg-white p-4 rounded-xl border border-gray-200/50 shadow-sm">
                          {activeUpiId && upiUrl ? <QRCodeSVG value={upiUrl} size={160} /> : (
                            <div className="w-40 h-40 bg-gray-50 flex items-center justify-center rounded-lg">
                              <QrCode className="w-12 h-12 text-gray-300" />
                            </div>
                          )}
                        </div>
                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-3">Scan with any UPI app</p>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-px bg-gray-200/60 dark:bg-gray-700/60" />
                        <span className="text-xs text-gray-400 uppercase tracking-wider">or</span>
                        <div className="flex-1 h-px bg-gray-200/60 dark:bg-gray-700/60" />
                      </div>

                      {/* UPI ID copy */}
                      <div className="space-y-1.5">
                        <label className="text-xs uppercase tracking-widest text-gray-400 dark:text-gray-500">UPI ID</label>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-gray-50/50 dark:bg-gray-800/40 backdrop-blur-sm border border-gray-200/50 dark:border-gray-700/50 rounded-lg px-4 py-3 font-mono text-sm text-gray-900 dark:text-gray-100 truncate min-w-0">{activeUpiId || 'Loading...'}</div>
                          <button onClick={copyUPIId} disabled={!activeUpiId} className="flex items-center justify-center h-11 w-11 shrink-0 border border-gray-200/50 dark:border-gray-700/50 bg-white/80 dark:bg-gray-800/60 backdrop-blur-sm rounded-lg text-gray-500 dark:text-gray-400 hover:bg-gray-100/80 dark:hover:bg-gray-700/60 transition-colors disabled:opacity-40">
                            {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>

                    </div>

                    {/* Step 2: Upload Screenshot */}
                    <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 p-6">
                      <ScreenshotUpload
                        onFileSelect={handleFileSelect}
                        selectedFile={screenshotFile}
                        onClear={handleClearFile}
                        preview={screenshotPreview}
                        isValidating={isValidating}
                        validationResult={validationResult}
                        transactionCheckResult={transactionCheckResult}
                      />
                    </div>
                  </>
                ) : (
                  <div className="bg-green-50/50 dark:bg-green-900/10 border border-green-200/50 dark:border-green-800/50 backdrop-blur-md rounded-xl shadow-lg p-8 text-center space-y-4">
                    <div className="w-16 h-16 bg-green-100 dark:bg-green-900/40 rounded-full flex items-center justify-center mx-auto mb-2 border border-green-200 dark:border-green-800/60">
                      <Check className="w-8 h-8 text-green-600 dark:text-green-400" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-green-900 dark:text-green-100">100% Discount Applied!</h3>
                      <p className="text-sm text-green-700 dark:text-green-300 mt-1">You can complete your registration for free.</p>
                    </div>
                  </div>
                )}

                {/* Submit */}
                <div className="space-y-3">
                  <Button
                    onClick={() => {
                      haptics.heavy();
                      handleVerificationSubmit();
                    }}
                    disabled={isUploading || isValidating || (finalPrice > 0 && (!screenshotFile || transactionCheckResult?.transactionExists))}
                    className="w-full h-10 px-5 rounded-xl text-sm font-medium shadow-sm transition-all duration-200 bg-gray-900 hover:bg-gray-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white disabled:opacity-50 disabled:grayscale-[0.5]"
                  >
                    {finalPrice > 0 ? 'Verify Payment & Register' : 'Complete Registration'}
                  </Button>
                  <p className="text-xs text-gray-400 dark:text-gray-500 text-center">
                    Your registration will be confirmed after the host verifies your payment.{' '}
                    By registering you agree to our{' '}
                    <a href="/terms" className="underline underline-offset-2 text-gray-600 dark:text-gray-300">Terms</a> and{' '}
                    <a href="/privacy" className="underline underline-offset-2 text-gray-600 dark:text-gray-300">Privacy Policy</a>.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
      <GrandRewardEffect 
        active={showGrandAnimation} 
        amount={appliedCoupon ? (appliedCoupon.type === 'rs' ? `₹${appliedCoupon.discount}` : `${appliedCoupon.discount}%`) : ''} 
      />
    </motion.div>
  );
};

export default UPIPaymentModal;

const LightDust = ({ index }: { index: number }) => {
  const startX = (Math.random() - 0.5) * 700;
  const startY = (Math.random() - 0.5) * 700;
  
  return (
    <motion.div
      initial={{ x: startX, y: startY, scale: 0.6, opacity: 0 }}
      animate={{ 
        y: startY - 80,
        scale: [0.6, 1.1, 0.6],
        opacity: [0, 0.25, 0]
      }}
      transition={{ 
        duration: 3.2 + Math.random() * 1.8,
        repeat: Infinity,
        ease: "easeInOut",
        delay: index * 0.15 
      }}
      className="absolute w-[3px] h-[3px] bg-green-400/70 rounded-full blur-[1px] pointer-events-none"
    />
  );
};

const ConfettiStreak = ({ index }: { index: number }) => {
  const angle = (index / 12) * Math.PI * 2;
  const distance = 240 + Math.random() * 140;
  const x = Math.cos(angle) * distance;
  const y = Math.sin(angle) * distance;
  const hue = 110 + (index * 14) % 70;

  return (
    <motion.div
      initial={{ x: 0, y: 0, opacity: 0, scale: 0.4, rotate: Math.random() * 120 }}
      animate={{ x, y, opacity: [0, 1, 0], scale: [0.6, 1.1, 0.4], rotate: 360 }}
      transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1], delay: 0.08 + index * 0.02 }}
      className="absolute left-1/2 top-1/2 pointer-events-none"
      style={{ width: 16, height: 4, background: `linear-gradient(90deg, hsl(${hue} 85% 60%), transparent)` }}
    />
  );
};

const SparkBurst = () => (
  <>
    {[...Array(12)].map((_, i) => (
      <ConfettiStreak key={i} index={i} />
    ))}
  </>
);

const GrandRewardEffect = ({ active, amount }: { active: boolean; amount: string }) => (
  <AnimatePresence>
    {active && (
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[200] pointer-events-none overflow-hidden flex items-center justify-center p-6"
      >
        {/* Soft Ambient Backdrop */}
        <motion.div
          initial={{ opacity: 0, scale: 1 }}
          animate={{ opacity: 0.5, scale: 1.12 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="absolute inset-0 bg-gradient-to-t from-green-500/25 via-green-500/10 to-transparent dark:from-green-500/35 dark:via-green-500/15"
        />
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.55 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6 }}
          className="absolute inset-0 bg-black/10 dark:bg-black/45 backdrop-blur-[8px]" 
        />
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.25 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6 }}
          className="absolute inset-0 bg-black/5 dark:bg-black/40 backdrop-blur-[4px]" 
        />
        
        {/* Elegant Light Dust */}
        <div className="absolute inset-0 flex items-center justify-center">
          {[...Array(18)].map((_, i) => (
            <LightDust key={i} index={i} />
          ))}
        </div>

        {/* The Hero Card (Elegant Glassmorphism) */}
        <div className="relative">
          {/* Subtle Outer Glow */}
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1.35, opacity: 0.8 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0 bg-green-500/20 blur-[100px] rounded-full"
          />

          {/* Rotating Halo */}
          <motion.div
            initial={{ rotate: 0, opacity: 0 }}
            animate={{ rotate: 360, opacity: 0.35 }}
            transition={{ duration: 1.4, ease: "easeInOut" }}
            className="absolute inset-0 rounded-full border border-green-400/20"
          />

          <motion.div
            initial={{ scale: 0.94, y: 24, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="relative bg-white/80 dark:bg-gray-900/80 backdrop-blur-2xl px-12 py-10 rounded-[2rem] shadow-[0_20px_50px_rgba(0,0,0,0.1)] dark:shadow-[0_20px_80px_rgba(0,0,0,0.4)] border border-white/20 dark:border-green-500/20 flex flex-col items-center gap-6"
          >
            {/* Subtle sheen */}
            <motion.div
              initial={{ x: '-60%', opacity: 0 }}
              animate={{ x: '60%', opacity: [0, 0.35, 0] }}
              transition={{ duration: 0.9, ease: "easeInOut", delay: 0.2 }}
              className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/40 to-transparent dark:via-white/10 pointer-events-none"
            />

            {/* The Icon (Floating & Glowing) */}
            <motion.div 
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.15, type: "spring", damping: 16, stiffness: 180 }}
              className="relative w-24 h-24 bg-gradient-to-br from-green-50 to-green-100 dark:from-green-900/40 dark:to-green-900/60 rounded-full flex items-center justify-center border border-white dark:border-gray-800 shadow-inner"
            >
              <motion.div
                initial={{ rotate: -12 }}
                animate={{ rotate: [ -12, 8, 0 ] }}
                transition={{ duration: 0.6, ease: "easeOut" }}
              >
                <Ticket className="w-10 h-10 text-green-600 dark:text-green-400" />
              </motion.div>
              <motion.div
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.5, duration: 0.35 }}
                className="absolute -top-1 -right-1 w-8 h-8 bg-green-500 rounded-full flex items-center justify-center text-white shadow-lg border-2 border-white dark:border-gray-900"
              >
                <Check className="w-5 h-5" />
              </motion.div>
            </motion.div>

            {/* Typography (Sophisticated & Minimal) */}
            <div className="text-center space-y-6">
              <motion.h2 
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1, scale: [0.98, 1] }}
                transition={{ delay: 0.35, duration: 0.45, ease: "easeOut" }}
                className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight leading-none"
              >
                {amount} OFF Applied
              </motion.h2>
              <motion.div 
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.45, duration: 0.4 }}
                className="flex items-center gap-3 justify-center"
              >
                <div className="h-px w-6 bg-green-500/30" />
                <span className="text-[13px] font-medium text-green-600 dark:text-green-400 uppercase tracking-[0.2em] py-1 px-3 bg-green-50/50 dark:bg-green-900/20 rounded-full">
                  Coupon Applied
                </span>
                <div className="h-px w-6 bg-green-500/30" />
              </motion.div>
            </div>
            
            {/* Elegant Ring Expansion */}
            <motion.div
              initial={{ scale: 0, opacity: 1 }}
              animate={{ scale: 3.3, opacity: 0 }}
              transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0 rounded-[2rem] border border-green-500/25 pointer-events-none"
            />
          </motion.div>
        </div>

        {/* Celebration Burst */}
        <SparkBurst />
      </motion.div>
    )}
  </AnimatePresence>
);
