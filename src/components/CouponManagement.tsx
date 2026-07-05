import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/use-toast';
import { Trash2, RefreshCw, MoreVertical, Edit2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useHaptics } from '@/hooks/useHaptics';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { useMediaQuery } from "@/hooks/use-media-query";
import { supabase } from '@/integrations/supabase/client';
import { useEffect } from 'react';

interface Coupon {
  id: string;
  code: string;
  discountType: 'rs' | 'percent';
  discountValue: number;
  visibility: 'public' | 'private';
  isActive: boolean;
  maxUses: number | null;
  currentUses: number;
  createdAt: string;
}

interface CouponManagementProps {
  eventId: string;
  ticketPrice?: number;
}

function CouponTicket({ coupon, onDelete, onEdit, onToggleActive }: { coupon: Coupon; onDelete: () => void; onEdit: () => void; onToggleActive: () => void }) {
  const displayValue = coupon.discountType === 'rs'
    ? `₹${coupon.discountValue}`
    : `${coupon.discountValue}%`;

  return (
    <div className={`relative w-full min-w-[320px] max-w-[380px] group transition-opacity duration-300 ${!coupon.isActive ? 'grayscale opacity-75' : ''}`}>
      {/* Main card — natural height, no fixed aspect ratio */}
      <div
        className="relative rounded-2xl overflow-hidden shadow-md"
        style={{ 
          background: coupon.isActive 
            ? 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 55%, #d97706 100%)' 
            : 'linear-gradient(135deg, #9ca3af 0%, #6b7280 55%, #4b5563 100%)' 
        }}
      >
        {/* Graphics Layer 1: Dot pattern (more visible) */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.12] pointer-events-none" preserveAspectRatio="none">
          <defs>
            <pattern id={`dots-${coupon.id}`} x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse">
              <circle cx="10" cy="10" r="1.5" fill="white" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#dots-${coupon.id})`} />
        </svg>

        {/* Graphics Layer 2: Watermark circles (shifted to bottom-right) */}
        <svg className="absolute -bottom-8 -right-8 w-32 h-32 opacity-[0.15] pointer-events-none" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="48" fill="none" stroke="white" strokeWidth="1.5" />
          <circle cx="50" cy="50" r="36" fill="none" stroke="white" strokeWidth="1.5" />
          <circle cx="50" cy="50" r="24" fill="none" stroke="white" strokeWidth="1.5" />
        </svg>

        {/* Graphics Layer 3: Circular Text Stamp */}
        <div className="absolute top-3 left-3 w-14 h-14 pointer-events-none select-none -rotate-12 opacity-[0.25]">
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <defs>
              <path id="circlePath" d="M 50, 50 m -35, 0 a 35,35 0 1,1 70,0 a 35,35 0 1,1 -70,0" />
            </defs>
            <circle cx="50" cy="50" r="45" fill="none" stroke="white" strokeWidth="1.2" opacity="0.4" />
            <circle cx="50" cy="50" r="28" fill="none" stroke="white" strokeWidth="1" opacity="0.3" />
            <circle cx="50" cy="50" r="2" fill="white" opacity="0.5" />
            <text className="text-[11px] font-black uppercase fill-white tracking-[0.1em]">
              <textPath xlinkHref="#circlePath" startOffset="0%">
                NEXUS EVENTS — NEXUS EVENTS —
              </textPath>
            </text>
          </svg>
        </div>

        {/* Graphics Layer 4: Vertical dashed lines near right side */}
        <div className="absolute right-12 top-0 bottom-0 w-[1px] border-r border-dashed border-white/20 pointer-events-none" />
        <div className="absolute right-14 top-0 bottom-0 w-[1px] border-r border-dashed border-white/10 pointer-events-none" />

        {/* Content */}
        <div className="relative flex flex-col gap-2.5 p-3.5 pb-4" style={{ fontFamily: "var(--font-display)" }}>
          {/* Top row */}
          <div className="flex items-start justify-end">
            <div className="text-right leading-none pr-1">
              <span className="text-amber-50 font-black tracking-tight drop-shadow" style={{ fontSize: '38px', lineHeight: 1 }}>
                {displayValue}
              </span>
              <p className="text-amber-200/70 text-[9px] font-semibold tracking-widest uppercase mt-0.5">off</p>
            </div>
          </div>

          {/* Visibility */}
          <div className="pl-1">
            <span className="text-[9px] font-bold uppercase tracking-widest text-amber-200/80 border border-amber-200/25 rounded px-2 py-0.5">
              {coupon.visibility}
            </span>
          </div>

          {/* Dashed divider + code */}
          <div className="px-1">
            <div className="border-t border-dashed border-amber-300/40 mb-2.5" />
            <div className="bg-white/95 dark:bg-amber-950/80 rounded-xl px-3.5 py-2 flex items-center justify-between shadow-sm">
              <p className="font-mono text-amber-900 dark:text-amber-100 font-bold tracking-[0.12em] text-sm">
                {coupon.code}
              </p>
              <p className="text-amber-800/70 dark:text-amber-200/70 text-[10px] font-extrabold tracking-tight">
                {coupon.maxUses === null ? 'NO LIMIT' : `${coupon.currentUses} / ${coupon.maxUses}`}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Ticket notches — moved down to align near the dashed line area */}
      <div className="absolute left-0 top-[78%] -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-gray-100 dark:bg-gray-900 z-10" />
      <div className="absolute right-0 top-[78%] -translate-y-1/2 translate-x-1/2 w-4 h-4 rounded-full bg-gray-100 dark:bg-gray-900 z-10" />

      {/* Actions (Edit/Delete) */}
      <div className="absolute top-2 right-2 z-20">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="w-6 h-6 rounded-full bg-black/20 hover:bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all duration-150 border-none shadow-none text-white">
              <MoreVertical className="w-3.5 h-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40 rounded-xl">
            <DropdownMenuItem onClick={onToggleActive} className="gap-2 cursor-pointer rounded-lg m-1">
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{coupon.isActive ? 'Deactivate' : 'Activate'}</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onEdit} className="gap-2 cursor-pointer rounded-lg m-1">
              <Edit2 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onDelete} className="gap-2 cursor-pointer text-destructive focus:text-destructive rounded-lg m-1">
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

export function CouponManagement({ eventId, ticketPrice }: CouponManagementProps) {
  const { toast } = useToast();
  const haptics = useHaptics();
  const isDesktop = useMediaQuery("(min-width: 768px)");

  const [coupons, setCoupons] = useState<Coupon[]>([]);

  useEffect(() => {
    const fetchCoupons = async () => {
      const { data, error } = await supabase
        .from('coupons')
        .select('*')
        .eq('event_id', eventId)
        .order('created_at', { ascending: false });
      
      if (!error && data) {
        setCoupons(data.map(c => ({
          id: c.id,
          code: c.code,
          discountType: c.discount_type,
          discountValue: c.discount_value,
          visibility: c.visibility,
          isActive: c.is_active,
          maxUses: c.max_uses,
          currentUses: c.current_uses,
          createdAt: c.created_at
        })));
      }
    };
    
    if (eventId) {
      fetchCoupons();
    }
  }, [eventId]);

  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'rs' | 'percent'>('rs');
  const [discountValue, setDiscountValue] = useState<string>('');
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [hasLimit, setHasLimit] = useState(false);
  const [limit, setLimit] = useState<string>('');

  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);

  const generateCode = () => {
    haptics.tap();
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 8; i++) result += chars.charAt(Math.floor(Math.random() * chars.length));
    setCode(result);
  };

  const handleCreate = async () => {
    if (!code.trim()) {
      toast({ title: 'Validation Error', description: 'Coupon code is required.', variant: 'destructive' });
      haptics.error(); return;
    }
    const value = parseFloat(discountValue);
    if (isNaN(value) || value <= 0) {
      toast({ title: 'Validation Error', description: 'Please enter a valid discount amount.', variant: 'destructive' });
      haptics.error(); return;
    }
    if (discountType === 'percent' && value > 100) {
      toast({ title: 'Validation Error', description: 'Percentage discount cannot exceed 100%.', variant: 'destructive' });
      haptics.error(); return;
    }
    if (discountType === 'rs' && ticketPrice !== undefined && value > ticketPrice) {
      toast({ title: 'Validation Error', description: `Fixed discount cannot exceed the ticket price of ₹${ticketPrice}.`, variant: 'destructive' });
      haptics.error(); return;
    }
    let maxUses = null;
    if (hasLimit) {
      const limitVal = parseInt(limit);
      if (isNaN(limitVal) || limitVal <= 0) {
        toast({ title: 'Validation Error', description: 'Please enter a valid usage limit.', variant: 'destructive' });
        haptics.error(); return;
      }
      maxUses = limitVal;
    }
    if (coupons.some(c => c.code.toLowerCase() === code.toLowerCase())) {
      toast({ title: 'Duplicate Code', description: 'This coupon code already exists.', variant: 'destructive' });
      haptics.error(); return;
    }

    const newCouponData = {
      event_id: eventId,
      code: code.toUpperCase(),
      discount_type: discountType,
      discount_value: value,
      visibility,
      is_active: true,
      max_uses: maxUses
    };

    const { data, error } = await supabase
      .from('coupons')
      .insert([newCouponData])
      .select()
      .single();

    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      haptics.error();
      return;
    }

    const newCoupon: Coupon = {
      id: data.id,
      code: data.code,
      discountType: data.discount_type,
      discountValue: data.discount_value,
      visibility: data.visibility,
      isActive: data.is_active,
      maxUses: data.max_uses,
      currentUses: data.current_uses,
      createdAt: data.created_at
    };
    
    setCoupons(prev => [newCoupon, ...prev]);
    setCode(''); setDiscountValue(''); setHasLimit(false); setLimit('');
    setVisibility('public'); setDiscountType('rs');
    haptics.success();
    toast({ title: 'Coupon Created', description: `Coupon ${newCoupon.code} has been successfully created.` });
  };

  const handleUpdate = async () => {
    if (!editingCoupon) return;
    const value = parseFloat(discountValue);
    if (isNaN(value) || value <= 0) {
      toast({ title: 'Validation Error', description: 'Please enter a valid discount amount.', variant: 'destructive' });
      haptics.error(); return;
    }
    if (discountType === 'percent' && value > 100) {
      toast({ title: 'Validation Error', description: 'Percentage discount cannot exceed 100%.', variant: 'destructive' });
      haptics.error(); return;
    }
    if (discountType === 'rs' && ticketPrice !== undefined && value > ticketPrice) {
      toast({ title: 'Validation Error', description: `Fixed discount cannot exceed the ticket price of ₹${ticketPrice}.`, variant: 'destructive' });
      haptics.error(); return;
    }
    
    let maxUses = null;
    if (hasLimit) {
      const limitVal = parseInt(limit);
      if (isNaN(limitVal) || limitVal <= 0) {
        toast({ title: 'Validation Error', description: 'Please enter a valid usage limit.', variant: 'destructive' });
        haptics.error(); return;
      }
      maxUses = limitVal;
    }

    const updateData = {
      code: code.toUpperCase(),
      discount_type: discountType,
      discount_value: value,
      visibility,
      is_active: editingCoupon.isActive,
      max_uses: maxUses
    };

    const { error } = await supabase
      .from('coupons')
      .update(updateData)
      .eq('id', editingCoupon.id);

    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      haptics.error();
      return;
    }

    setCoupons(prev => prev.map(c => 
      c.id === editingCoupon.id 
        ? { ...c, code: code.toUpperCase(), discountType, discountValue: value, visibility, maxUses }
        : c
    ));
    setEditingCoupon(null);
    haptics.success();
    toast({ title: 'Coupon Updated', description: 'The coupon has been updated successfully.' });
  };

  const startEditing = (coupon: Coupon) => {
    setEditingCoupon(coupon);
    setCode(coupon.code);
    setDiscountType(coupon.discountType);
    setDiscountValue(coupon.discountValue.toString());
    setVisibility(coupon.visibility);
    setHasLimit(coupon.maxUses !== null);
    setLimit(coupon.maxUses?.toString() || '');
  };

  const handleDelete = async (id: string, code: string) => {
    const { error } = await supabase
      .from('coupons')
      .delete()
      .eq('id', id);

    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      haptics.error();
      return;
    }

    haptics.medium();
    setCoupons(prev => prev.filter(c => c.id !== id));
    toast({ title: 'Coupon Deleted', description: `Coupon ${code} has been removed.` });
  };

  const handleToggleActive = async (coupon: Coupon) => {
    const { error } = await supabase
      .from('coupons')
      .update({ is_active: !coupon.isActive })
      .eq('id', coupon.id);

    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      haptics.error();
      return;
    }

    setCoupons(prev => prev.map(c => 
      c.id === coupon.id ? { ...c, isActive: !c.isActive } : c
    ));
    haptics.success();
    toast({ 
      title: coupon.isActive ? 'Coupon Deactivated' : 'Coupon Activated', 
      description: `Coupon ${coupon.code} is now ${coupon.isActive ? 'inactive' : 'active'}.` 
    });
  };

  return (
    <div className="space-y-6">
      {/* Create Coupon Form */}
      <div className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Coupon Code Card */}
          <div className="space-y-1.5 p-2.5 bg-gray-50/80 dark:bg-gray-800/40 rounded-xl border border-gray-200/80 dark:border-gray-700/80 shadow-sm/5">
            <label className="text-xs font-medium text-gray-700 dark:text-gray-300 ml-1">Coupon Code <span className="text-destructive">*</span></label>
            <div className="flex gap-2">
              <Input
                placeholder="E.G. EARLYBIRD"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="font-mono uppercase h-10 bg-white/60 dark:bg-gray-900/60 border-gray-200 dark:border-gray-700 rounded-lg focus:ring-blue-500 text-sm"
              />
              <Button type="button" variant="outline" onClick={generateCode} className="h-10 w-10 shrink-0 rounded-lg border-gray-200 dark:border-gray-700 bg-white/60 dark:bg-gray-900/60 hover:bg-white dark:hover:bg-gray-800" title="Generate Code">
                <RefreshCw className="w-4 h-4" />
              </Button>
            </div>
            <p className="text-[10px] text-gray-400 dark:text-gray-500 ml-1">Unique identifier for this discount</p>
          </div>

          {/* Discount Value Card */}
          <div className="space-y-1.5 p-2.5 bg-gray-50/80 dark:bg-gray-800/40 rounded-xl border border-gray-200/80 dark:border-gray-700/80 shadow-sm/5">
            <div className="flex items-center justify-between px-1">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Discount Value <span className="text-destructive">*</span></label>
              <div className="flex bg-gray-200/40 dark:bg-gray-900/60 rounded-lg p-0.5 h-6 border border-gray-200/30 dark:border-gray-700/30 relative overflow-hidden">
                {['rs', 'percent'].map((type) => (
                  <button
                    key={type}
                    onClick={() => { haptics.selection(); setDiscountType(type as any); }}
                    className={`px-2 flex items-center justify-center text-[10px] font-bold rounded-md transition-all duration-200 relative z-10 ${
                      discountType === type ? 'text-blue-700 dark:text-blue-400' : 'text-gray-500'
                    }`}
                  >
                    {type === 'rs' ? '₹' : '%'}
                    {discountType === type && (
                      <motion.div layoutId="typeToggle" className="absolute inset-0 bg-white dark:bg-gray-800 rounded-md shadow-sm -z-10" />
                    )}
                  </button>
                ))}
              </div>
            </div>
            <Input
              type="number"
              placeholder={discountType === 'rs' ? 'Amount (₹)' : 'Percentage (%)'}
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              className="h-10 bg-white/60 dark:bg-gray-900/60 border-gray-200 dark:border-gray-700 rounded-lg focus:ring-blue-500 text-sm"
            />
            <p className="text-[10px] text-gray-400 dark:text-gray-500 ml-1">
              {discountType === 'percent' ? 'Maximum 100%' : ticketPrice ? `Maximum ₹${ticketPrice}` : 'Fixed amount'}
            </p>
          </div>

          {/* Visibility Card */}
          <div className="space-y-1.5 p-2.5 bg-gray-50/80 dark:bg-gray-800/40 rounded-xl border border-gray-200/80 dark:border-gray-700/80 shadow-sm/5">
            <label className="text-xs font-medium text-gray-700 dark:text-gray-300 ml-1">Visibility</label>
            <div className="flex bg-gray-200/40 dark:bg-gray-900/60 rounded-xl p-1 h-10 border border-gray-200/30 dark:border-gray-700/30 relative">
              {['public', 'private'].map((v) => (
                <button
                  key={v}
                  onClick={() => { haptics.selection(); setVisibility(v as any); }}
                  className={`flex-1 flex items-center justify-center text-xs font-bold rounded-lg transition-all duration-200 relative z-10 ${
                    visibility === v ? 'text-blue-700 dark:text-blue-400' : 'text-gray-500'
                  }`}
                >
                  {v === 'public' ? 'PUBLIC' : 'PRIVATE'}
                  {visibility === v && (
                    <motion.div layoutId="visToggle" className="absolute inset-0 bg-white dark:bg-gray-800 rounded-lg shadow-sm -z-10" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Usage Limit Card */}
          <div className="space-y-1.5 p-2.5 bg-gray-50/80 dark:bg-gray-800/40 rounded-xl border border-gray-200/80 dark:border-gray-700/80 shadow-sm/5">
            <div className="flex items-center justify-between px-1 h-5">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Usage Limit</label>
              <Switch checked={hasLimit} onCheckedChange={(checked) => { haptics.toggle(); setHasLimit(checked); }} className="scale-75 origin-right" />
            </div>
            <AnimatePresence mode="wait">
              {hasLimit ? (
                <motion.div
                  key="limit-input"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  className="mt-1"
                >
                  <Input
                    type="number"
                    placeholder="Max total uses"
                    value={limit}
                    onChange={(e) => setLimit(e.target.value)}
                    className="h-10 bg-white/60 dark:bg-gray-900/60 border-gray-200 dark:border-gray-700 rounded-lg focus:ring-blue-500 text-sm"
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="limit-placeholder"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="h-10 flex items-center px-1"
                >
                  <span className="text-[10px] text-gray-400 italic">No usage limit applied (infinite)</span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <Button
            onClick={handleCreate}
            variant="outline"
            className="flex items-center gap-2 w-full sm:w-auto h-10 px-8 rounded-xl bg-blue-50/50 dark:bg-blue-900/20 border border-blue-200/60 dark:border-blue-800/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100/50 dark:hover:bg-blue-900/30 hover:text-blue-800 dark:hover:text-blue-100 shadow-sm transition-all duration-200 font-medium text-sm"
          >
            Create Coupon
          </Button>
        </div>
      </div>

      {/* Coupon Tickets Horizontal Scroll */}
      {coupons.length > 0 && (
        <div className="space-y-4 pt-6 border-t border-border/50">
          <h4 className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] px-1">Active Coupons</h4>
          
          <div className="relative">
            {/* Scroll Container */}
            <div className="flex gap-6 overflow-x-auto pb-6 scrollbar-hide snap-x snap-mandatory px-1">
              <AnimatePresence mode="popLayout">
                {coupons.map((coupon) => (
                  <motion.div
                    key={coupon.id}
                    initial={{ opacity: 0, x: 20, scale: 0.95 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.92, x: -20 }}
                    transition={{ type: "spring", stiffness: 300, damping: 25 }}
                    className="shrink-0 snap-start"
                  >
                    <CouponTicket 
                      coupon={coupon} 
                      onDelete={() => handleDelete(coupon.id, coupon.code)} 
                      onEdit={() => startEditing(coupon)}
                      onToggleActive={() => handleToggleActive(coupon)}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>

          <style dangerouslySetInnerHTML={{ __html: `
            .scrollbar-hide::-webkit-scrollbar {
              display: none;
            }
            .scrollbar-hide {
              -ms-overflow-style: none;
              scrollbar-width: none;
            }
          `}} />
        </div>
      )}

      {/* Responsive Edit Container */}
      {isDesktop ? (
        <Dialog open={!!editingCoupon} onOpenChange={(open) => !open && setEditingCoupon(null)}>
          <DialogContent className="max-w-xl rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold">Edit Coupon</DialogTitle>
            </DialogHeader>
            <EditFormContent />
          </DialogContent>
        </Dialog>
      ) : (
        <Drawer open={!!editingCoupon} onOpenChange={(open) => !open && setEditingCoupon(null)}>
          <DrawerContent>
            <DrawerHeader className="text-left">
              <DrawerTitle className="text-xl font-bold">Edit Coupon</DrawerTitle>
            </DrawerHeader>
            <div className="px-4 pb-8">
              <EditFormContent />
            </div>
          </DrawerContent>
        </Drawer>
      )}
    </div>
  );

  function EditFormContent() {
    return (
      <div className="space-y-4 pt-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Coupon Code Card */}
          <div className="space-y-1.5 p-2.5 bg-gray-50/80 dark:bg-gray-800/40 rounded-xl border border-gray-200/80 dark:border-gray-700/80 shadow-sm/5">
            <label className="text-xs font-medium text-gray-700 dark:text-gray-300 ml-1">Coupon Code</label>
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="font-mono uppercase h-10 bg-white/60 dark:bg-gray-900/60 border-gray-200 dark:border-gray-700 rounded-lg focus:ring-blue-500 text-sm"
            />
          </div>

          {/* Visibility Card */}
          <div className="space-y-1.5 p-2.5 bg-gray-50/80 dark:bg-gray-800/40 rounded-xl border border-gray-200/80 dark:border-gray-700/80 shadow-sm/5">
            <label className="text-xs font-medium text-gray-700 dark:text-gray-300 ml-1">Visibility</label>
            <div className="flex bg-gray-200/40 dark:bg-gray-900/60 rounded-xl p-1 h-10 border border-gray-200/30 dark:border-gray-700/30 relative">
              {['public', 'private'].map((v) => (
                <button
                  key={v}
                  onClick={() => { haptics.selection(); setVisibility(v as any); }}
                  className={`flex-1 flex items-center justify-center text-xs font-bold rounded-lg transition-all duration-200 relative z-10 ${
                    visibility === v ? 'text-blue-700 dark:text-blue-400' : 'text-gray-500'
                  }`}
                >
                  {v === 'public' ? 'PUBLIC' : 'PRIVATE'}
                  {visibility === v && (
                    <motion.div layoutId="visToggle-edit" className="absolute inset-0 bg-white dark:bg-gray-800 rounded-lg shadow-sm -z-10" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Discount Value Card */}
          <div className="space-y-1.5 p-2.5 bg-gray-50/80 dark:bg-gray-800/40 rounded-xl border border-gray-200/80 dark:border-gray-700/80 shadow-sm/5">
            <div className="flex items-center justify-between px-1">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Discount Value</label>
              <div className="flex bg-gray-200/40 dark:bg-gray-900/60 rounded-lg p-0.5 h-6 border border-gray-200/30 dark:border-gray-700/30 relative overflow-hidden">
                {['rs', 'percent'].map((type) => (
                  <button
                    key={type}
                    onClick={() => { haptics.selection(); setDiscountType(type as any); }}
                    className={`px-2 flex items-center justify-center text-[10px] font-bold rounded-md transition-all duration-200 relative z-10 ${
                      discountType === type ? 'text-blue-700 dark:text-blue-400' : 'text-gray-500'
                    }`}
                  >
                    {type === 'rs' ? '₹' : '%'}
                    {discountType === type && (
                      <motion.div layoutId="typeToggle-edit" className="absolute inset-0 bg-white dark:bg-gray-800 rounded-md shadow-sm -z-10" />
                    )}
                  </button>
                ))}
              </div>
            </div>
            <Input
              type="number"
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              className="h-10 bg-white/60 dark:bg-gray-900/60 border-gray-200 dark:border-gray-700 rounded-lg focus:ring-blue-500 text-sm"
            />
          </div>

          {/* Usage Limit Card */}
          <div className="space-y-1.5 p-2.5 bg-gray-50/80 dark:bg-gray-800/40 rounded-xl border border-gray-200/80 dark:border-gray-700/80 shadow-sm/5">
            <div className="flex items-center justify-between px-1 h-5">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Usage Limit</label>
              <Switch checked={hasLimit} onCheckedChange={(checked) => { haptics.toggle(); setHasLimit(checked); }} className="scale-75 origin-right" />
            </div>
            <AnimatePresence mode="wait">
              {hasLimit ? (
                <motion.div
                  key="limit-input-edit"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  className="mt-1"
                >
                  <Input
                    type="number"
                    value={limit}
                    onChange={(e) => setLimit(e.target.value)}
                    className="h-10 bg-white/60 dark:bg-gray-900/60 border-gray-200 dark:border-gray-700 rounded-lg focus:ring-blue-500 text-sm"
                  />
                </motion.div>
              ) : (
                <div className="h-10 flex items-center px-1">
                  <span className="text-[10px] text-gray-400 italic">No usage limit applied</span>
                </div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="flex gap-3 justify-end pt-2">
          <Button variant="ghost" onClick={() => setEditingCoupon(null)} className="rounded-xl h-10 px-6 font-medium">Cancel</Button>
          <Button onClick={handleUpdate} className="rounded-xl h-10 px-8 bg-blue-600 hover:bg-blue-700 text-white shadow-sm font-medium">Save Changes</Button>
        </div>
      </div>
    );
  }
}

export default CouponManagement;
