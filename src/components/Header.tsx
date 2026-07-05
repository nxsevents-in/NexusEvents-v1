import { useState, useEffect, useRef } from "react";
import { Menu, X, ChevronDown, User, Settings, ExternalLink, Sun, Moon, ArrowUpRight, Calendar, Plus, LogOut, Bell, BellDot, Telescope, HelpCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { User as UserType } from "@supabase/supabase-js";
import { useDarkMode } from "@/hooks/useDarkMode";
import { useHaptics } from "@/hooks/useHaptics";
import { useNotificationsContext } from "@/contexts/NotificationsContext";
import { NotificationPanel } from "./NotificationPanel";
import { ProfileImage } from "@/components/ProfileImage";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Handle click outside profile dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsProfileOpen(false);
      }
    }
    
    if (isProfileOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    } else {
      document.removeEventListener("mousedown", handleClickOutside);
    }
    
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isProfileOpen]);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [user, setUser] = useState<UserType | null>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);

  const [profileData, setProfileData] = useState<{
    full_name: string;
    avatar_url: string;
    is_admin?: boolean;
  } | null>(null);
  const navigate = useNavigate();
  const { isDarkMode, toggleDarkMode } = useDarkMode();
  const { unreadCount } = useNotificationsContext();
  const haptics = useHaptics();
  const location = useLocation();

  // Automatically close all menus when navigating
  useEffect(() => {
    setIsMenuOpen(false);
    setIsProfileOpen(false);
    setIsNotificationOpen(false);
  }, [location.pathname]);

  // Check if we're in development environment
  const isDevelopment = window.location.hostname === 'localhost' || 
                       window.location.hostname === '127.0.0.1' || 
                       window.location.hostname.includes('dev') ||
                       window.location.hostname.includes('staging') ||
                       import.meta.env.DEV;

  // Update theme-color meta tag when dark mode changes
  useEffect(() => {
    const themeColor = isDarkMode ? '#000000' : '#ffffff';
    
    // Update theme-color meta tag
    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', themeColor);
    }
    
    // Update iOS status bar style
    const appleStatusBarStyle = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
    if (appleStatusBarStyle) {
      appleStatusBarStyle.setAttribute('content', isDarkMode ? 'black-translucent' : 'default');
    }
    
    // For iOS Safari, update CSS custom property
    if (navigator.userAgent.includes('iPhone') || navigator.userAgent.includes('iPad')) {
      document.documentElement.style.setProperty('--status-bar-color', themeColor);
      
      // Force iOS status bar update by toggling a class
      document.body.classList.toggle('ios-dark-mode', isDarkMode);
    }
  }, [isDarkMode]);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setUser(session?.user ?? null);
        setIsLoadingAuth(false);
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setIsLoadingAuth(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Load profile data when user changes
  useEffect(() => {
    const loadProfileData = async () => {
      if (user) {
        const { data: profile, error } = await supabase
          .from('profiles')
          .select('full_name, avatar_url')
          .eq('user_id', user.id)
          .single();

        if (profile && !error) {
          // Try to get admin status
          let isAdmin = false;
          
          try {
            const { data: adminData, error: adminError } = await supabase
              .from('profiles')
              .select('is_admin')
              .eq('user_id', user.id)
              .single();

            if (adminData && !adminError) {
              isAdmin = (adminData as any).is_admin || false;
            }
          } catch (error) {
            // If there's an error, assume not admin
            isAdmin = false;
          }

          setProfileData({
            ...profile,
            is_admin: isAdmin
          });
        }
      } else {
        setProfileData(null);
      }
    };

    loadProfileData();
  }, [user]);

  const handleSignOut = async () => {
    haptics.warning();
    await supabase.auth.signOut();
    navigate("/");
    setIsMenuOpen(false);
    setIsProfileOpen(false);
    setIsNotificationOpen(false);
  };

  const handleMenuClose = () => {
    haptics.tap();
    setIsClosing(true);
    setTimeout(() => {
      setIsMenuOpen(false);
      setIsClosing(false);
    }, 300); 
  };

  return (
    <TooltipProvider delayDuration={300}>
      <header
        className="fixed left-0 right-0 bg-white/50 dark:bg-gray-900/50 backdrop-blur-md z-50 border-b border-gray-100/40 dark:border-gray-800/40"
        style={{
          top: 'var(--announcement-offset, 0px)',
          paddingTop: 'env(safe-area-inset-top, 0px)',
        }}
      >
        <div className="container mx-auto px-6">
          <div className="flex items-center justify-between h-12">
            {/* Logo */}
            <div className="flex items-center -ml-2 pr-1">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 200 200" className="h-[18px] w-[18px] transition-all duration-300 opacity-70 hover:opacity-100 cursor-pointer group">
                  <g clipPath="url(#cs_clip_1_star-13)">
                    <mask id="cs_mask_1_star-13" style={{maskType:'alpha'}} width="200" height="200" x="0" y="0" maskUnits="userSpaceOnUse">
                      <path fill="#fff" d="M2.178 12.427C.158 5.905-.85 2.644.897.897 2.644-.85 5.905.159 12.427 2.177l50.984 15.781a24.58 24.58 0 0116.213 16.213L100 100 34.17 79.624a24.58 24.58 0 01-16.213-16.213L2.178 12.427z"></path>
                      <path fill="#fff" d="M100.002 100l65.826 20.375a24.578 24.578 0 0116.213 16.213l15.781 50.984c2.019 6.522 3.028 9.783 1.281 11.53-1.748 1.748-5.009.738-11.53-1.28l-50.984-15.781a24.58 24.58 0 01-16.213-16.213l-20.375-65.827-20.375 65.828a24.582 24.582 0 01-16.213 16.213l-50.984 15.78c-6.522 2.019-9.783 3.028-11.53 1.281-1.748-1.747-.739-5.008 1.28-11.53l15.78-50.984a24.58 24.58 0 0116.214-16.213L100 100l20.376-65.828a24.58 24.58 0 0116.213-16.213l50.984-15.78c6.522-2.02 9.783-3.029 11.53-1.281 1.747 1.747.738 5.008-1.281 11.53l-15.78 50.984a24.582 24.582 0 01-16.213 16.213L100.002 100z"></path>
                    </mask>
                    <g mask="url(#cs_mask_1_star-13)">
                      <path fill="#6B7280" d="M200 0H0v200h200V0z" className="transition-all duration-300 group-hover:fill-black dark:group-hover:fill-white"></path>
                      <path fill="#FFF500" fillOpacity="0.44" d="M200 0H0v200h200V0z" className="opacity-0 group-hover:opacity-0 transition-opacity duration-300"></path>
                      <g filter="url(#filter0_f_748_4314)" className="opacity-0 group-hover:opacity-0 transition-opacity duration-300">
                        <ellipse cx="100" cy="10.5" fill="#FF00D6" rx="88" ry="49.5"></ellipse>
                        <ellipse cx="57.5" cy="160" fill="#07FFE1" rx="64.5" ry="45"></ellipse>
                        <path fill="#06F" d="M211 131H93v120h118V131z"></path>
                      </g>
                    </g>
                  </g>
                  <defs>
                    <filter id="filter0_f_748_4314" width="378" height="450" x="-87" y="-119" colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse">
                      <feFlood floodOpacity="0" result="BackgroundImageFix"></feFlood>
                      <feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape"></feBlend>
                      <feGaussianBlur result="effect1_foregroundBlur_748_4314" stdDeviation="40"></feGaussianBlur>
                    </filter>
                    <clipPath id="cs_clip_1_star-13">
                      <path fill="#fff" d="M0 0H200V200H0z"></path>
                    </clipPath>
                  </defs>
                </svg>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className={`ml-3 px-2 py-0.5 text-[10px] font-medium border rounded-md backdrop-blur-sm transition-all duration-200 cursor-help ${
                    isDevelopment 
                      ? 'text-yellow-800 dark:text-yellow-200 border-yellow-300 dark:border-yellow-600 bg-yellow-100/80 dark:bg-yellow-900/30' 
                      : 'text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-600 bg-gray-50/50 dark:bg-gray-800/50'
                  }`} style={isDevelopment ? {
                    backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 2px, rgba(245, 158, 11, 0.1) 2px, rgba(245, 158, 11, 0.1) 4px)'
                  } : {}}>
                    {isDevelopment ? 'Development' : 'Beta'}
                  </div>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="z-[100] text-[10px] px-2 py-1 rounded-md border-gray-100 dark:border-white/10 font-medium whitespace-nowrap">
                  <div className="font-semibold">{isDevelopment ? 'Development' : 'Beta'}</div>
                  <div className="text-gray-500 dark:text-gray-400">{isDevelopment ? 'Local development server' : 'Work in Progress • May experience bugs'}</div>
                </TooltipContent>
              </Tooltip>
              
              <Tooltip>
                <TooltipTrigger asChild>
                 
                </TooltipTrigger>
                <TooltipContent side="bottom" className="z-[100] text-[10px] px-2 py-0.5 rounded-md border-gray-100 dark:border-white/10 font-medium">
                  {isDarkMode ? "Light Mode" : "Dark Mode"}
                </TooltipContent>
              </Tooltip>
            </div>

            {/* Center Navigation */}
            <nav className="hidden md:flex items-center space-x-6 flex-1 justify-end">
              <Link
                to="/explore"
                onClick={() => haptics.tap()}
                className="text-xs text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 transition-all duration-200 hover:scale-105 flex items-center"
                draggable={false}
              >
                Explore Events
                <ArrowUpRight className="w-3 h-3 ml-1" />
              </Link>
            </nav>

            {/* Desktop Actions */}
            <div className="hidden md:flex items-center space-x-3 ml-4">
              {!isLoadingAuth && (
                user ? (
                  <>
                    <Button 
                      variant="ghost" 
                      onClick={() => {
                        haptics.medium();
                        navigate("/create-event");
                      }}
                      className="text-xs text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 h-8 px-3"
                    >
                      Create Event
                    </Button>
                    
                    {/* Notification Bell */}
                    <div className="relative">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            onClick={() => {
                              haptics.tap();
                              setIsNotificationOpen(!isNotificationOpen);
                            }}
                            className="relative p-1.5 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                            aria-label="Notifications"
                          >
                            {unreadCount > 0 ? (
                              <BellDot className="w-3.5 h-3.5" />
                            ) : (
                              <Bell className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom" className="z-[100] text-[10px] px-2 py-0.5 rounded-md border-gray-100 dark:border-white/10 font-medium">
                          Notifications
                        </TooltipContent>
                      </Tooltip>
                    </div>
                    
                    {/* Profile Dropdown */}
                    <div className="relative" ref={dropdownRef}>
                      <button
                        onClick={() => {
                          haptics.tap();
                          setIsProfileOpen(!isProfileOpen);
                        }}
                        className="flex items-center text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 transition-colors"
                      >
                        <ProfileImage
                          avatarUrl={profileData?.avatar_url}
                          fullName={profileData?.full_name}
                          email={user?.email}
                          size="sm"
                          showBorder={true}
                        />
                      </button>

                      <div className={`absolute right-0 mt-2 w-64 max-w-[calc(100vw-2rem)] bg-white dark:bg-[#1A1E29] rounded-[20px] shadow-lg border-2 border-gray-100 dark:border-white/20 p-1.5 transition-all duration-300 ease-out transform origin-top-right z-[9999] overflow-hidden ${
                        isProfileOpen 
                          ? 'opacity-100 scale-100 translate-y-0' 
                          : 'opacity-0 scale-95 -translate-y-2 pointer-events-none'
                      }`}>
                          {/* User Info Container - Solid Bluish Dark Surface */}
                          <div className="p-3 mb-1.5 bg-gray-50 dark:bg-[#232938] rounded-[16px] border border-gray-100 dark:border-blue-900/60 ">
                            <div className="flex items-center space-x-3">
                              <ProfileImage
                                avatarUrl={profileData?.avatar_url}
                                fullName={profileData?.full_name}
                                email={user?.email}
                                size="lg"
                                showBorder={true}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="font-bold text-[14.5px] text-gray-900 dark:text-white leading-tight truncate">
                                  {profileData?.full_name || user?.email || 'User'}
                                </div>
                                <div className="text-[11.5px] text-gray-500 dark:text-gray-400 font-medium truncate mt-0.5 tracking-tight">{user?.email}</div>
                              </div>
                            </div>
                          </div>

                          {/* Menu Options */}
                          <div className="space-y-0.5">
                            <button 
                              onClick={() => {
                                haptics.tap();
                                navigate("/my-events");
                                setIsProfileOpen(false);
                              }}
                              className="w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10 rounded-[12px] flex items-center space-x-3 transition-colors group"
                            >
                              <Calendar className="h-[18px] w-[18px] text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white transition-colors" />
                              <span className="font-medium tracking-tight text-[14px]">My Events</span>
                            </button>

                            <button 
                              onClick={() => {
                                haptics.tap();
                                navigate("/settings");
                                setIsProfileOpen(false);
                              }}
                              className="w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10 rounded-[12px] flex items-center space-x-3 transition-colors group"
                            >
                              <Settings className="h-[18px] w-[18px] text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white transition-colors" />
                              <span className="font-medium tracking-tight text-[14px]">Settings</span>
                            </button>

                            <button 
                              onClick={() => {
                                haptics.tap();
                                navigate("/help");
                                setIsProfileOpen(false);
                              }}
                              className="w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10 rounded-[12px] flex items-center space-x-3 transition-colors group"
                            >
                              <HelpCircle className="h-[18px] w-[18px] text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white transition-colors" />
                              <span className="font-medium tracking-tight text-[14px]">Help</span>
                            </button>

                            <button 
                              onClick={() => {
                                haptics.tap();
                                navigate("/team");
                                setIsProfileOpen(false);
                              }}
                              className="w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10 rounded-[12px] flex items-center space-x-3 transition-colors group"
                            >
                              <User className="h-[18px] w-[18px] text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white transition-colors" />
                              <span className="font-medium tracking-tight text-[14px]">About Us</span>
                            </button>

                            {profileData?.is_admin && (
                              <button 
                                onClick={() => {
                                  haptics.tap();
                                  navigate("/admin");
                                  setIsProfileOpen(false);
                                }}
                                className="w-full px-3 py-2 text-left text-sm text-amber-600 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-900/30 rounded-[12px] flex items-center space-x-3 transition-colors group"
                              >
                                <ShieldCheck className="h-[18px] w-[18px] text-amber-500/80 group-hover:text-amber-600 transition-colors" />
                                <span className="font-medium tracking-tight text-[14px]">Admin Dashboard</span>
                              </button>
                            )}

                            <div className="h-px bg-gray-100/50 dark:bg-white/5 mx-3 my-1" />

                            <button 
                              onClick={handleSignOut}
                              className="w-full px-3 py-2 text-left text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-[12px] flex items-center space-x-3 transition-colors group"
                            >
                              <LogOut className="h-[18px] w-[18px] text-red-500/80 group-hover:text-red-600 transition-colors" />
                              <span className="font-medium tracking-tight text-[14px]">Sign Out</span>
                            </button>
                          </div>
                        </div>
                    </div>
                  </>
                ) : (
                  <div className="bg-gray-100 dark:bg-gray-800 rounded-xl p-0.5 hover:bg-black dark:hover:bg-white transition-all duration-200 hover:rounded-sm">
                    <Button 
                      variant="ghost" 
                      onClick={() => navigate("/auth")}
                      className="bg-transparent hover:bg-transparent text-gray-700 dark:text-gray-300 hover:text-white dark:hover:text-black text-xs h-6 px-3 rounded-lg transition-colors"
                    >
                      Sign In
                    </Button>
                  </div>
                )
              )}
            </div>



            {/* Mobile Actions */}
            <div className="md:hidden flex items-center space-x-2">
              {/* Notification Bell */}
              {!isLoadingAuth && user && (
                <div className="relative">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        onClick={() => {
                          haptics.tap();
                          setIsNotificationOpen(!isNotificationOpen);
                        }}
                        className="relative p-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                        aria-label="Notifications"
                      >
                        {unreadCount > 0 ? (
                          <BellDot className="w-4 h-4" />
                        ) : (
                          <Bell className="w-4 h-4" />
                        )}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="z-[100] text-[10px] px-2 py-0.5 rounded-md border-gray-100 dark:border-white/10 font-medium">
                      Notifications
                    </TooltipContent>
                  </Tooltip>
                </div>
              )}
              
              {/* Mobile Menu Button */}
              <button
                type="button"
                className="p-2 -mr-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
                aria-label={isMenuOpen ? "Close navigation menu" : "Open navigation menu"}
                onClick={() => {
                  haptics.tap();
                  setIsMenuOpen(!isMenuOpen);
                }}
              >
                {isMenuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Side Drawer */}
      {isMenuOpen && (
        <>
          {/* Backdrop */}
          <div 
            className={`fixed inset-0 bg-black/50 backdrop-blur-sm z-50 md:hidden transition-opacity duration-300 ${
              isClosing ? 'opacity-0' : 'opacity-100'
            }`}
            onClick={handleMenuClose}
          />
          
          {/* Drawer */}
          <div
            className={`fixed left-0 h-full w-80 max-w-[85vw] bg-white dark:bg-gray-900 shadow-2xl z-50 md:hidden transform transition-transform duration-300 ease-out ${
            isClosing ? '-translate-x-full' : 'translate-x-0'
          } ${!isClosing ? 'animate-in slide-in-from-left-full' : ''}`}
            style={{ top: 'var(--announcement-offset, 0px)' }}
          >
            <div className="flex flex-col h-full">
              {/* Header */}
              <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-800">
                <div className="flex items-center space-x-3">
                  <img 
                    src="/assets/images/branding/transparent.png" 
                    alt="Nexus Events" 
                    className="h-7 w-7 transition-all duration-300 opacity-70 hover:opacity-100 dark:invert"
                    draggable={false}
                  />
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className={`px-2 py-0.5 text-[10px] font-medium border rounded-md backdrop-blur-sm transition-all duration-200 cursor-help ${
                        isDevelopment 
                          ? 'text-yellow-800 dark:text-yellow-200 border-yellow-300 dark:border-yellow-600 bg-yellow-100/80 dark:bg-yellow-900/30' 
                          : 'text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50'
                      }`} style={isDevelopment ? {
                        backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 2px, rgba(245, 158, 11, 0.1) 2px, rgba(245, 158, 11, 0.1) 4px)'
                      } : {}}>
                        {isDevelopment ? 'Development' : 'Beta'}
                      </div>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="z-[100] text-[10px] px-2 py-1 rounded-md border-gray-100 dark:border-white/10 font-medium whitespace-nowrap">
                      <div className="font-semibold">{isDevelopment ? 'Development' : 'Beta'}</div>
                      <div className="text-gray-500 dark:text-gray-400">{isDevelopment ? 'Local development server' : 'Work in Progress • May experience bugs'}</div>
                    </TooltipContent>
                  </Tooltip>
                  <span className="text-lg font-semibold text-gray-900 dark:text-gray-100">Menu</span>
                </div>
                <button
                  type="button"
                  onClick={handleMenuClose}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                  aria-label="Close navigation menu"
                >
                  <X size={20} className="text-gray-900 dark:text-gray-100" />
                </button>
              </div>

              {/* User Info */}
              {!isLoadingAuth && user && (
                <div className="p-6 border-b border-gray-100 dark:border-gray-800">
                  <div className="flex items-center space-x-4">
                    <ProfileImage
                      avatarUrl={profileData?.avatar_url}
                      fullName={profileData?.full_name}
                      email={user?.email}
                      size="xl"
                      showBorder={true}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-gray-900 dark:text-gray-100 truncate">
                        {profileData?.full_name || user?.email || 'User'}
                      </div>
                      <div className="text-sm text-gray-500 dark:text-gray-400 truncate">{user?.email}</div>
                    </div>
                  </div>
                </div>
              )}

              {/* Navigation Menu */}
              <nav className="flex-1 p-6 space-y-2">
                <Link
                  to="/explore"
                  onClick={() => {
                    haptics.tap();
                    handleMenuClose();
                  }}
                  className="w-full flex items-center justify-between p-4 text-left text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg transition-colors group"
                  draggable={false}
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-6 h-6 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center">
                      <Telescope className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    </div>
                    <span className="font-medium">Explore Events</span>
                  </div>
                  <ExternalLink className="w-4 h-4 text-gray-400 dark:text-gray-500 group-hover:text-gray-600 dark:group-hover:text-gray-300 transition-colors" />
                </Link>

                {user ? (
                  <>
                    <Link
                      to="/create-event"
                      onClick={() => {
                        haptics.medium();
                        handleMenuClose();
                      }}
                      className="w-full flex items-center space-x-3 p-4 text-left text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg transition-colors"
                      draggable={false}
                    >
                      <div className="w-6 h-6 bg-green-100 dark:bg-green-900 rounded-lg flex items-center justify-center">
                        <Plus className="w-4 h-4 text-green-600 dark:text-green-400" />
                      </div>
                      <span className="font-medium">Create Event</span>
                    </Link>

                    <Link
                      to="/my-events"
                      onClick={handleMenuClose}
                      className="w-full flex items-center space-x-3 p-4 text-left text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg transition-colors"
                      draggable={false}
                    >
                      <div className="w-6 h-6 bg-purple-100 dark:bg-purple-900 rounded-lg flex items-center justify-center">
                        <Calendar className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                      </div>
                      <span className="font-medium">My Events</span>
                    </Link>

                    <button 
                      onClick={() => {
                        navigate("/settings");
                        handleMenuClose();
                      }}
                      className="w-full flex items-center space-x-3 p-4 text-left text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg transition-colors"
                    >
                      <div className="w-6 h-6 bg-gray-100 dark:bg-gray-800 rounded-lg flex items-center justify-center">
                        <Settings className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                      </div>
                      <span className="font-medium">Settings</span>
                    </button>

                    <button 
                      onClick={() => {
                        navigate("/help");
                        handleMenuClose();
                      }}
                      className="w-full flex items-center space-x-3 p-4 text-left text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg transition-colors"
                    >
                      <div className="w-6 h-6 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center">
                        <HelpCircle className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      </div>
                      <span className="font-medium">Help</span>
                    </button>

                    <Link
                      to="/team"
                      onClick={handleMenuClose}
                      className="w-full flex items-center space-x-3 p-4 text-left text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg transition-colors"
                      draggable={false}
                    >
                      <div className="w-6 h-6 bg-purple-100 dark:bg-purple-900 rounded-lg flex items-center justify-center">
                        <User className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                      </div>
                      <span className="font-medium">About Us</span>
                    </Link>

                    {profileData?.is_admin && (
                      <button 
                        onClick={() => {
                          navigate("/admin");
                          handleMenuClose();
                        }}
                        className="w-full flex items-center space-x-3 p-4 text-left text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg transition-colors"
                      >
                        <div className="w-6 h-6 bg-amber-100 dark:bg-amber-900 rounded-lg flex items-center justify-center">
                          <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                        </div>
                        <span className="font-medium">Admin</span>
                      </button>
                    )}

                  </>
                ) : (
                  <button 
                    onClick={() => {
                      navigate("/auth");
                      handleMenuClose();
                    }}
                    className="w-full flex items-center space-x-3 p-4 text-left text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg transition-colors"
                  >
                    <div className="w-6 h-6 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center">
                      <User className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    </div>
                    <span className="font-medium">Sign In</span>
                  </button>
                )}
              </nav>

              {/* Footer */}
              {!isLoadingAuth && user && (
                <div className="p-6 border-t border-gray-100 dark:border-gray-800">
                  <button 
                    onClick={handleSignOut}
                    className="w-full flex items-center space-x-3 p-3 text-left text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/50 rounded-lg transition-colors"
                  >
                    <div className="w-5 h-5 bg-red-100 dark:bg-red-900 rounded-lg flex items-center justify-center">
                      <LogOut className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                    </div>
                    <span className="font-medium text-sm">Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Notification Panel for Mobile */}
      <NotificationPanel 
        isOpen={isNotificationOpen} 
        onClose={() => setIsNotificationOpen(false)} 
      />
    </TooltipProvider>
  );
};