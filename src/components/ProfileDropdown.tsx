import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  BadgeCheck, 
  MessageSquare, 
  CreditCard, 
  Settings2, 
  Info, 
  LogOut, 
  Plus, 
  Zap,
  CheckCircle2,
  Calendar,
  Settings,
  User,
  ShieldCheck,
  HelpCircle
} from "lucide-react";
import { ProfileImage } from "./ProfileImage";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useHaptics } from "@/hooks/useHaptics";

interface ProfileDropdownProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  profileData: {
    full_name: string;
    avatar_url: string;
    is_admin?: boolean;
    is_pro?: boolean; // Added for the PRO badge
  } | null;
}

export const ProfileDropdown: React.FC<ProfileDropdownProps> = ({
  isOpen,
  onClose,
  user,
  profileData,
}) => {
  const navigate = useNavigate();
  const haptics = useHaptics();

  const handleSignOut = async () => {
    haptics.warning();
    await supabase.auth.signOut();
    navigate("/");
    onClose();
  };

  const menuItems = [
    { 
      id: 'profile',
      label: "Profile", 
      icon: <BadgeCheck className="w-5 h-5" />, 
      onClick: () => navigate("/settings"),
      active: true 
    },
    { 
      id: 'community',
      label: "Community", 
      icon: <MessageSquare className="w-5 h-5" />, 
      onClick: () => navigate("/community"),
      rightElement: (
        <div className="w-[18px] h-[18px] rounded-full bg-[#F1F1F1] dark:bg-white/10 flex items-center justify-center border border-gray-200 dark:border-white/10">
          <Plus className="w-3 h-3 text-[#A1A1AA]" />
        </div>
      )
    },
    { 
      id: 'subscription',
      label: "Subscription", 
      icon: <CreditCard className="w-5 h-5" />, 
      onClick: () => navigate("/subscription"),
      rightElement: (
        <div className="px-1.5 py-0.5 rounded-md bg-[#96F2A4] dark:bg-[#22C55E]/40 flex items-center space-x-0.5 shadow-sm">
          <Zap className="w-2.5 h-2.5 text-[#1B5E20] dark:text-[#96F2A4] fill-current" />
          <span className="text-[10px] font-black text-[#1B5E20] dark:text-[#96F2A4] leading-none tracking-tight">PRO</span>
        </div>
      )
    },
    { 
      id: 'settings',
      label: "Settings", 
      icon: <Settings2 className="w-5 h-5" />, 
      onClick: () => navigate("/settings") 
    },
  ];

  const bottomItems = [
    { 
      id: 'help',
      label: "Help center", 
      icon: <Info className="w-5 h-5" />, 
      onClick: () => navigate("/help") 
    },
    { 
      id: 'signout',
      label: "Sign out", 
      icon: <LogOut className="w-5 h-5" />, 
      onClick: handleSignOut 
    },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop for closing */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9998]"
            onClick={onClose}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -10 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            className="absolute right-0 mt-2 w-[260px] bg-white dark:bg-[#1A1A1A] rounded-[26px] shadow-[0px_20px_40px_rgba(0,0,0,0.08)] dark:shadow-[0px_20px_40px_rgba(0,0,0,0.4)] border border-gray-100 dark:border-white/10 overflow-hidden z-[9999] origin-top-right backdrop-blur-xl"
          >
            {/* User Info Header Container - Balanced Width & Proper Radii */}
            <div className="p-1.5 pb-0">
              <div className="p-3.5 flex items-center justify-between bg-transparent rounded-[22px] border border-gray-100/60 dark:border-white/5">
                <div className="flex flex-col min-w-0 pr-4">
                  <span className="text-[15.5px] font-bold text-gray-900 dark:text-white leading-tight truncate">
                    {profileData?.full_name || "Swastik Patil"}
                  </span>
                  <span className="text-[12px] text-gray-400 dark:text-gray-500 font-medium truncate mt-1 tracking-tight">
                    {user?.email || "swastikpatil000@gmail.com"}
                  </span>
                </div>
                
                <div className="flex-shrink-0 relative p-[1px] rounded-full bg-gray-100 dark:bg-white/10 shadow-sm">
                  <div className="rounded-full overflow-hidden bg-white dark:bg-[#1A1A1A] p-[1.5px]">
                    <ProfileImage
                      avatarUrl={profileData?.avatar_url}
                      fullName={profileData?.full_name}
                      email={user?.email}
                      size="lg"
                      className="rounded-full w-[40px] h-[40px] object-cover"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Menu Items Section */}
            <div className="p-1.5 space-y-0.5">
              {menuItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    haptics.tap();
                    item.onClick();
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-[14px] transition-all duration-200 group ${
                    item.active 
                      ? "bg-[#F4F4F5] dark:bg-white/10 text-gray-900 dark:text-white" 
                      : "hover:bg-gray-50 dark:hover:bg-white/5 text-[#52525B] dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                  }`}
                >
                  <div className="flex items-center space-x-3 text-inherit">
                    <span className={`${item.active ? 'text-black dark:text-white' : 'text-gray-400 dark:text-gray-500'} group-hover:text-black dark:group-hover:text-white transition-colors`}>
                      {React.cloneElement(item.icon as React.ReactElement, { size: 18, strokeWidth: 2.2 })}
                    </span>
                    <span className="text-[14.5px] font-semibold tracking-tight">
                      {item.label}
                    </span>
                  </div>
                  {item.id === 'admin' && (
                    <div className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-900/30 border border-amber-100 dark:border-amber-900/50">
                      <span className="text-[10px] font-black text-amber-600 dark:text-amber-400 leading-none">HOST</span>
                    </div>
                  )}
                  {(item as any).rightElement}
                </button>
              ))}
            </div>

            <div className="h-[1px] bg-gray-50 dark:bg-white/5 mx-5 my-1" />

            {/* Bottom Section */}
            <div className="p-1.5 space-y-0.5">
              {bottomItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    haptics.tap();
                    item.onClick();
                    onClose();
                  }}
                  className="w-full flex items-center px-3 py-2 rounded-[14px] transition-all duration-200 group hover:bg-gray-50 dark:hover:bg-white/5 text-[#52525B] dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                >
                  <span className="text-gray-400 dark:text-gray-500 group-hover:text-black dark:group-hover:text-white transition-colors mr-3">
                    {React.cloneElement(item.icon as React.ReactElement, { size: 18, strokeWidth: 2.2 })}
                  </span>
                  <span className="text-[14.5px] font-semibold tracking-tight">
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
