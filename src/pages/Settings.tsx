import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { getStoragePublicUrl } from "@/utils/supabaseUrl";
import { useToast } from "@/components/ui/use-toast";
import { User as UserType } from "@supabase/supabase-js";
import { getUserInterests } from "@/utils/userInterests";
import NotificationSettings from "@/components/NotificationSettings";
import { 
  User, 
  Mail, 
  Phone, 
  MapPin, 
  Link as LinkIcon, 
  Save, 
  Camera, 
  RefreshCw, 
  Instagram, 
  Twitter, 
  Youtube, 
  Linkedin, 
  Globe, 
  X, 
  Shield, 
  Heart, 
  Edit3, 
  Palette, 
  Briefcase, 
  GraduationCap, 
  Music, 
  Baby, 
  Utensils, 
  Gamepad2, 
  Sparkles, 
  Users, 
  Trophy, 
  Cpu, 
  Plane,
  Bell,
  MessageCircle,
  Zap,
  Info,
  RotateCcw,
  CircleOff
} from "lucide-react";
import { useHaptics } from '@/hooks/useHaptics';
import { validateImageForUpload, optimizeImageForUpload } from "@/utils/nsfwDetection";
import { Loader } from "@/components/ui/loader";

const Settings = () => {
  const [user, setUser] = useState<UserType | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isValidatingImage, setIsValidatingImage] = useState(false);
  const [userInterests, setUserInterests] = useState<string[]>([]);
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<'profile' | 'notifications' | 'admin' | 'ai-usage'>(() => {
    const tab = searchParams.get('tab');
    return (tab === 'notifications' || tab === 'admin' || tab === 'ai-usage') ? tab : 'profile';
  });
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const haptics = useHaptics();
  const triggerHapticFeedback = haptics.tap;
  const triggerHapticConfirm = haptics.success;
  const triggerHapticError = haptics.error;
  
  // Interests management state
  const [isLoadingInterests, setIsLoadingInterests] = useState(false);
  
  const [profileData, setProfileData] = useState({
    firstName: "",
    lastName: "",
    fullName: "",
    username: "",
    bio: "",
    profilePicture: null as File | null,
    profilePictureUrl: "",
    socialLinks: {
      instagram: "",
      twitter: "",
      youtube: "",
      linkedin: "",
      website: ""
    },
    aiCredits: 100,
    lastCreditRefresh: ""
  });

  // Load user and profile data
  useEffect(() => {
    const loadUserAndProfile = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          setUser(session.user);
          
          // Load profile data
          const { data: profile, error } = await supabase
            .from('profiles')
            .select('*')
            .eq('user_id', session.user.id)
            .single();

          if (profile && !error) {
            // Split full_name into first and last name for display
            const nameParts = (profile.full_name || "").split(' ');
            const firstName = nameParts[0] || "";
            const lastName = nameParts.slice(1).join(' ') || "";
            
            setProfileData({
              firstName,
              lastName,
              fullName: profile.full_name || "",
              username: profile.username || "",
              bio: profile.bio || "",
              profilePicture: null,
              profilePictureUrl: profile.avatar_url || "",
              socialLinks: {
                instagram: profile.instagram || "",
                twitter: profile.twitter || "",
                youtube: profile.youtube || "",
                linkedin: profile.linkedin || "",
                website: profile.website || ""
              },
              aiCredits: profile.ai_credits ?? 100,
              lastCreditRefresh: profile.last_credit_refresh || ""
            });

          }
          
          // Load user interests
          if (session.user) {
            loadUserInterests(session.user.id);
          }
        } else {
          // No user session found

        }
      } catch (error) {
        console.error('Error loading user data:', error);
        toast({
          title: "Error",
          description: "Failed to load user data. Please try again.",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    };

    loadUserAndProfile();
  }, [toast]);

  // Load user interests
  const loadUserInterests = async (userId: string) => {
    try {
      setIsLoadingInterests(true);
      const interests = await getUserInterests(userId);
      const interestValues = interests
        .filter(interest => interest.interest_type === 'preference')
        .map(interest => interest.interest_value);
      setUserInterests(interestValues);
    } catch (error) {
      console.error('Error loading user interests:', error);
    } finally {
      setIsLoadingInterests(false);
    }
  };

  // Get icon for each category
  const getCategoryIcon = (categoryName: string) => {
    const iconMap: { [key: string]: any } = {
      "Arts and Culture": Palette,
      "Business": Briefcase,
      "Education": GraduationCap,
      "Entertainment": Music,
      "Family and Kids": Baby,
      "Food and Drink": Utensils,
      "Hobbies and Interest": Gamepad2,
      "Lifestyle and Fashion": Sparkles,
      "Social Gatherings": Users,
      "Sports and Recreation": Trophy,
      "Technology": Cpu,
      "Travel": Plane
    };
    return iconMap[categoryName] || Heart;
  };

  // Handle auth state changes
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setUser(session?.user ?? null);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  // Watch for URL parameter changes to update active tab
  useEffect(() => {
    const currentTab = searchParams.get('tab');
    if (currentTab === 'notifications' || currentTab === 'admin' || currentTab === 'ai-usage') {
      setActiveTab(currentTab as 'profile' | 'notifications' | 'admin' | 'ai-usage');
    }
  }, []);

  const handleProfilePictureChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Show loading state for image validation
      setIsValidatingImage(true);
      
      try {
        // Validate image for NSFW content
        const validation = await validateImageForUpload(file);
        
        if (!validation.isValid) {
          toast({
            title: "Image validation failed",
            description: validation.error,
            variant: "destructive",
          });
          triggerHapticError();
          // Clear the input
          e.target.value = '';
          return;
        }
        
        // If NSFW detection was performed, show success message
        if (validation.nsfwResult) {

          if (!validation.nsfwResult.isNSFW) {
            toast({
              title: "Image validated",
              description: 'Image passed content check',
            });
          }
        }
        
        // Optimize image for upload if it's large (preserve quality)
        let optimizedFile = file;
        const fileSizeMB = file.size / 1024 / 1024;
        
        if (fileSizeMB > 2) { // Optimize if larger than 2MB for profile pictures
          try {
            optimizedFile = await optimizeImageForUpload(file, 5); // Max 5MB for profile pictures
            if (optimizedFile !== file) {
              toast({
                title: "Image optimized",
                description: `Profile picture optimized (${fileSizeMB.toFixed(1)}MB → ${(optimizedFile.size / 1024 / 1024).toFixed(1)}MB)`,
              });
            }
          } catch (optimizationError) {
            // Continue with original file if optimization fails
          }
        }
        
        // Set the validated and optimized image
        setProfileData({ ...profileData, profilePicture: optimizedFile });
        
      } catch (error) {
        console.error('Image validation error:', error);
        toast({
          title: "Image validation error",
          description: "Failed to validate image. Please try again.",
          variant: "destructive",
        });
        triggerHapticError();
        // Clear the input
        e.target.value = '';
      } finally {
        setIsValidatingImage(false);
      }
    }
  };

  const handleSaveChanges = async () => {
    if (!user) return;

    if (isValidatingImage) {
      toast({
        title: "Image still validating",
        description: "Please wait for the image scan to finish before saving.",
        variant: "destructive",
      });
      return;
    }
    
    triggerHapticFeedback();
    setIsLoading(true);
    
    try {
      let avatarUrl = profileData.profilePictureUrl;

      // Upload profile picture if changed
      if (profileData.profilePicture) {
        try {
          const fileExt = profileData.profilePicture.name.split('.').pop();
          const fileName = `profile-${user.id}-${Date.now()}.${fileExt}`;
          
          // Try profile-image bucket first
          let uploadResult = await supabase.storage
            .from('profile-image')
            .upload(fileName, profileData.profilePicture);

          let bucketName = 'profile-image'; // Track which bucket we're using

          if (uploadResult.error) {
            // Fallback to event-images bucket
            uploadResult = await supabase.storage
              .from('event-images')
              .upload(fileName, profileData.profilePicture);
            
            bucketName = 'event-images'; // Update bucket name for fallback
          }

          if (uploadResult.error) {
            console.error('Both buckets failed:', uploadResult.error);
            toast({
              title: "Image upload failed",
              description: uploadResult.error.message,
              variant: "destructive",
            });
            triggerHapticError();
            // Continue without image upload
          } else {
            // Get public URL from the bucket that worked
            avatarUrl = getStoragePublicUrl(bucketName, fileName);
          }
        } catch (storageError) {
          console.error('Storage error:', storageError);
          toast({
            title: "Image upload error",
            description: "Failed to upload image. Please try again.",
            variant: "destructive",
          });
          triggerHapticError();
          // Continue without image upload
        }
      }

      // Update profile in database
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: `${profileData.firstName} ${profileData.lastName}`.trim(),
          username: profileData.username,
          bio: profileData.bio,
          avatar_url: avatarUrl,
          instagram: profileData.socialLinks.instagram,
          twitter: profileData.socialLinks.twitter,
          youtube: profileData.socialLinks.youtube,
          linkedin: profileData.socialLinks.linkedin,
          website: profileData.socialLinks.website,
          updated_at: new Date().toISOString()
        })
        .eq('user_id', user.id);

      if (error) throw error;

      toast({
        title: "Profile updated successfully!",
        description: avatarUrl ? "Your profile has been saved with image." : "Your profile has been saved (image upload skipped).",
      });
      triggerHapticConfirm();

      // Update local state with new avatar URL
      setProfileData(prev => ({ 
        ...prev, 
        profilePictureUrl: avatarUrl,
        profilePicture: null // Clear the local file so it shows the uploaded image
      }));

    } catch (error: any) {
      toast({
        title: "Error updating profile",
        description: error.message,
        variant: "destructive",
      });
      triggerHapticError();
    } finally {
      setIsLoading(false);
    }
  };

  const removeSocialLink = (platform: keyof typeof profileData.socialLinks) => {
    setProfileData({
      ...profileData,
      socialLinks: { ...profileData.socialLinks, [platform]: "" }
    });
  };

  if (isLoading) { // Changed from isInitializing to isLoading
    return (
      <div className="min-h-screen w-full bg-white dark:bg-black relative">
        {/* Morning Haze */}
        <div
          className="fixed inset-0 z-0"
          style={{
            backgroundImage: `
              radial-gradient(circle at 50% 100%, rgba(253, 224, 71, 0.4) 0%, transparent 60%),
              radial-gradient(circle at 50% 100%, rgba(251, 191, 36, 0.4) 0%, transparent 70%),
              radial-gradient(circle at 50% 100%, rgba(244, 114, 182, 0.5) 0%, transparent 80%)
            `,
          }}
        />
        {/* Midnight Mist */}
        <div
          className="fixed inset-0 z-0 dark:block hidden"
          style={{
            backgroundImage: `
              radial-gradient(circle at 50% 100%, rgba(70, 85, 110, 0.5) 0%, transparent 60%),
              radial-gradient(circle at 50% 100%, rgba(99, 102, 241, 0.4) 0%, transparent 70%),
              radial-gradient(circle at 50% 100%, rgba(181, 184, 208, 0.3) 0%, transparent 80%)
            `,
          }}
        />
        <div className="flex items-center justify-center relative z-10 min-h-screen">
          <div className="text-center">
            <Loader size="lg" className="mx-auto mb-4 text-gray-900 dark:text-gray-100" />
            <p className="text-lg text-gray-600 dark:text-gray-400">Loading settings...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen w-full bg-white dark:bg-black relative">
        {/* Morning Haze */}
        <div
          className="fixed inset-0 z-0"
          style={{
            backgroundImage: `
              radial-gradient(circle at 50% 100%, rgba(253, 224, 71, 0.4) 0%, transparent 60%),
              radial-gradient(circle at 50% 100%, rgba(251, 191, 36, 0.4) 0%, transparent 70%),
              radial-gradient(circle at 50% 100%, rgba(244, 114, 182, 0.5) 0%, transparent 80%)
            `,
          }}
        />
        {/* Midnight Mist */}
        <div
          className="fixed inset-0 z-0 dark:block hidden"
          style={{
            backgroundImage: `
              radial-gradient(circle at 50% 100%, rgba(70, 85, 110, 0.5) 0%, transparent 60%),
              radial-gradient(circle at 50% 100%, rgba(99, 102, 241, 0.4) 0%, transparent 70%),
              radial-gradient(circle at 50% 100%, rgba(181, 184, 208, 0.3) 0%, transparent 80%)
            `,
          }}
        />
        <div className="flex items-center justify-center relative z-10">
        <div className="text-center">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">Authentication Required</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-4">Please sign in to access your settings.</p>
          <Button onClick={() => navigate("/auth")} className="bg-gray-600 hover:bg-gray-700 dark:bg-gray-700 dark:hover:bg-gray-600 text-white">
            Sign In
          </Button>
          </div>
        </div>
      </div>
    );
  }

  const renderProfileTab = () => (
    <div className="space-y-8">
      {/* Profile Picture Section */}
      <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-md rounded-2xl shadow-[var(--shadow-elegant)] p-6">
        <div className="flex items-start space-x-4">
          <div className="relative">
            <div className="w-20 h-20 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center overflow-hidden">
              {profileData.profilePictureUrl ? (
                <img
                  src={profileData.profilePictureUrl}
                  alt="Profile"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Camera className="w-8 h-8 text-gray-400 dark:text-gray-500" />
              )}
            </div>
            <button
              onClick={() => document.getElementById('profile-picture-input')?.click()}
              className="absolute -bottom-1 -right-1 w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center hover:bg-blue-700 transition-colors"
              aria-label="Change profile picture"
              type="button"
            >
              <Camera className="w-3 h-3 text-white" />
            </button>
            <input
              id="profile-picture-input"
              type="file"
              accept="image/*"
              onChange={handleProfilePictureChange}
              className="hidden"
            />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">Update your photo</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">This will be displayed on your profile and events.</p>
            {isValidatingImage && (
              <div className="flex items-center gap-2 mb-2">
                                    <Loader size="sm" className="text-blue-600" />
              <p className="text-sm text-blue-600 dark:text-blue-400">
                  🔍 Validating image content...
                </p>
              </div>
            )}
            {profileData.profilePicture && !isValidatingImage && (
              <p className="text-sm text-green-600 dark:text-green-400">
                ✅ Image validated - click "Save Changes" to upload
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Your Profile Section */}
      <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-md rounded-2xl shadow-[var(--shadow-elegant)] p-6">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-6">Your Profile</h2>
        <div className="space-y-6">
          {/* Name Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">First Name</label>
              <Input
                value={profileData.firstName}
                onChange={(e) => setProfileData({ ...profileData, firstName: e.target.value })}
                className="w-full bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 focus:border-gray-300 dark:focus:border-gray-500 focus:ring-0 focus:outline-none text-gray-900 dark:text-gray-100"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Last Name</label>
              <Input
                value={profileData.lastName}
                onChange={(e) => setProfileData({ ...profileData, lastName: e.target.value })}
                className="w-full bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 focus:border-gray-300 dark:focus:border-gray-500 focus:ring-0 focus:outline-none text-gray-900 dark:text-gray-100"
              />
            </div>
          </div>
          
          {/* Username Field */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Username</label>
            <div className="flex">
              <div className="flex items-center px-3 bg-gray-100 dark:bg-gray-600 border border-r-0 border-gray-300 dark:border-gray-600 rounded-l-md">
                <span className="text-gray-600 dark:text-gray-300 font-medium">@</span>
              </div>
              <Input
                value={profileData.username}
                onChange={(e) => setProfileData({ ...profileData, username: e.target.value })}
                className="flex-1 bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 focus:border-gray-300 dark:focus:border-gray-500 focus:ring-0 focus:outline-none rounded-l-none text-gray-900 dark:text-gray-100"
                placeholder="username"
              />
            </div>
          </div>
          
          {/* Bio Field */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Bio</label>
            <Textarea
              value={profileData.bio}
              onChange={(e) => setProfileData({ ...profileData, bio: e.target.value })}
              placeholder="Share a little about your background and interests."
              className="min-h-24 bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 focus:border-gray-300 dark:focus:border-gray-500 focus:ring-0 focus:outline-none text-gray-900 dark:text-gray-100 placeholder:text-gray-500 dark:placeholder:text-gray-400"
            />
          </div>
        </div>
      </div>

      {/* Social Links Section */}
      <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-md rounded-2xl shadow-[var(--shadow-elegant)] p-6">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-6">Social Links</h2>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Column */}
          <div className="space-y-4">
            <div className="flex items-center space-x-3">
              <Instagram className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              <span className="text-sm text-gray-600 dark:text-gray-400">instagram.com/</span>
              <Input
                value={profileData.socialLinks.instagram}
                onChange={(e) => setProfileData({
                  ...profileData,
                  socialLinks: { ...profileData.socialLinks, instagram: e.target.value }
                })}
                placeholder="username"
                className="flex-1 bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 focus:border-gray-300 dark:focus:border-gray-500 focus:ring-0 focus:outline-none placeholder:text-gray-500 dark:placeholder:text-gray-400 text-gray-900 dark:text-gray-100"
              />
            </div>
            
            <div className="flex items-center space-x-3">
              <Youtube className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              <span className="text-sm text-gray-600 dark:text-gray-400">youtube.com/@</span>
              <Input
                value={profileData.socialLinks.youtube}
                onChange={(e) => setProfileData({
                  ...profileData,
                  socialLinks: { ...profileData.socialLinks, youtube: e.target.value }
                })}
                placeholder="username"
                className="flex-1 bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 focus:border-gray-300 dark:focus:border-gray-500 focus:ring-0 focus:outline-none placeholder:text-gray-500 dark:placeholder:text-gray-400 text-gray-900 dark:text-gray-100"
              />
            </div>
            
            <div className="flex items-center space-x-3">
              <Linkedin className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              <span className="text-sm text-gray-600 dark:text-gray-400">linkedin.com</span>
              <Input
                value={profileData.socialLinks.linkedin}
                onChange={(e) => setProfileData({
                  ...profileData,
                  socialLinks: { ...profileData.socialLinks, linkedin: e.target.value }
                })}
                placeholder="/in/handle"
                className="flex-1 bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 focus:border-gray-300 dark:focus:border-gray-500 focus:ring-0 focus:outline-none placeholder:text-gray-500 dark:placeholder:text-gray-400 text-gray-900 dark:text-gray-100"
              />
            </div>
          </div>

          {/* Right Column */}
          <div className="space-y-4">
            <div className="flex items-center space-x-3">
              <Twitter className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              <span className="text-sm text-gray-600 dark:text-gray-400">x.com/</span>
              <Input
                value={profileData.socialLinks.twitter}
                onChange={(e) => setProfileData({
                  ...profileData,
                  socialLinks: { ...profileData.socialLinks, twitter: e.target.value }
                })}
                placeholder="username"
                className="flex-1 bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 focus:border-gray-400 dark:focus:border-gray-500 focus:ring-0 focus:outline-none placeholder:text-gray-500 dark:placeholder:text-gray-400 text-gray-900 dark:text-gray-100"
              />
            </div>
            
            <div className="flex items-center space-x-3">
              <Globe className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              <Input
                value={profileData.socialLinks.website}
                onChange={(e) => setProfileData({
                  ...profileData,
                  socialLinks: { ...profileData.socialLinks, website: e.target.value }
                })}
                placeholder="https://example.com"
                className="flex-1 bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 focus:border-gray-300 dark:focus:border-gray-500 focus:ring-0 focus:outline-none placeholder:text-gray-500 dark:placeholder:text-gray-400 text-gray-900 dark:text-gray-100"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Interests Section */}
      <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-md rounded-2xl shadow-[var(--shadow-elegant)] p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Your Interests</h2>
          <Button
            onClick={() => navigate('/interests', { state: { fromSettings: true } })}
            variant="outline"
            size="sm"
            className="flex items-center gap-2 bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-600 border-gray-300 dark:border-gray-600"
          >
            <Edit3 className="w-4 h-4" />
            Edit Interests
          </Button>
        </div>
        
        {isLoadingInterests ? (
          <div className="flex items-center justify-center py-8">
                            <Loader size="md" className="text-gray-900 dark:text-gray-100" />
            <span className="ml-2 text-gray-600 dark:text-gray-400">Loading interests...</span>
          </div>
        ) : userInterests.length > 0 ? (
          <div className="space-y-3">
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
              These are the event categories you're interested in:
            </p>
            <div className="flex flex-wrap gap-2">
              {userInterests.map((interest, index) => {
                const IconComponent = getCategoryIcon(interest);
                return (
                  <span
                    key={index}
                    className="inline-flex items-center gap-2 px-3 py-2 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-sm rounded-full font-medium"
                  >
                    <IconComponent className="w-4 h-4" />
                    {interest}
                  </span>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="text-center py-8">
            <Heart className="w-12 h-12 text-gray-400 dark:text-gray-500 mx-auto mb-3" />
            <p className="text-gray-600 dark:text-gray-400 mb-2">No interests set yet</p>
            <p className="text-sm text-gray-500 dark:text-gray-500">
              Click "Edit Interests" to add your preferred event categories
            </p>
          </div>
        )}
      </div>

      {/* Save Changes Button */}
      <div className="flex justify-start">
        <Button
          onClick={handleSaveChanges}
          disabled={isLoading || isValidatingImage}
          className="bg-gray-800 hover:bg-gray-900 dark:bg-gray-700 dark:hover:bg-gray-600 text-white px-6 py-3 rounded-lg font-medium flex items-center space-x-2 disabled:opacity-50 shadow-none ring-0 outline-none"
          style={{
            boxShadow: 'none',
            outline: 'none',
            border: 'none',
            filter: 'none',
            textShadow: 'none'
          }}
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          <span>{isValidatingImage ? "Validating image..." : isLoading ? "Saving..." : "Save Changes"}</span>
        </Button>
      </div>
    </div>
  );

  const renderAIUsageTab = () => {
    const nextRefreshDate = profileData.lastCreditRefresh 
      ? new Date(new Date(profileData.lastCreditRefresh).getTime() + 7 * 24 * 60 * 60 * 1000)
      : null;

    return (
      <div className="space-y-5 sm:space-y-6">
        {/* Main Consumption Card */}
        <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-md rounded-[28px] sm:rounded-[32px] border border-gray-200/50 dark:border-white/10 p-5 sm:p-8 shadow-[var(--shadow-elegant)]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 sm:gap-6 mb-5 sm:mb-8">
            <div>
              <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">AI Assistant Credits</h2>
              <p className="text-[11px] sm:text-xs text-gray-500 dark:text-gray-400 font-medium">Weekly allocation for event assistance</p>
            </div>
            
            <div className={cn(
              "px-3 sm:px-4 py-1 sm:py-1.5 rounded-full text-[9px] sm:text-[10px] font-black tracking-[0.2em] sm:tracking-widest uppercase border self-start sm:self-auto",
              profileData.aiCredits <= 20 
                ? "bg-red-100/80 dark:bg-red-500/20 border-red-200/80 dark:border-red-400/30 text-red-700 dark:text-red-200"
                : "bg-gray-100/80 dark:bg-white/10 border-gray-300/60 dark:border-white/20 text-gray-700 dark:text-gray-200"
            )}>
              {profileData.aiCredits}% Remaining
            </div>
          </div>
          
          <div className="space-y-3 sm:space-y-4">
            <div className="relative w-full h-2.5 sm:h-3 bg-gray-100 dark:bg-white/5 rounded-full overflow-hidden border border-gray-200/20 dark:border-white/[0.02]">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${profileData.aiCredits}%` }}
                transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
                className={cn(
                  "h-full rounded-full transition-colors duration-500",
                  profileData.aiCredits <= 20 
                    ? "bg-red-500/70" 
                    : "bg-gray-900 dark:bg-white/80"
                )}
              />
            </div>
            
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 text-[12px] sm:text-[13px]">
              <div className="text-gray-500 dark:text-gray-400 font-medium">
                Approximately <span className="text-gray-900 dark:text-white">{Math.floor(profileData.aiCredits / 5)}</span> messages left
              </div>
              <div className="text-gray-400 dark:text-gray-500 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.25em] sm:tracking-widest">
                Resets weekly
              </div>
            </div>
          </div>
        </div>

        {/* Info Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-md rounded-2xl border border-gray-200/50 dark:border-white/10 p-5 sm:p-6 flex items-center gap-3 sm:gap-4 shadow-[var(--shadow-elegant)]">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gray-100 dark:bg-white/5 flex items-center justify-center flex-shrink-0 border border-gray-200/50 dark:border-white/5">
              <RefreshCw className="w-4 h-4 sm:w-5 sm:h-5 text-gray-400 dark:text-gray-500" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-0.5">Next Refresh</p>
              <p className="text-[13px] sm:text-sm font-semibold text-gray-900 dark:text-gray-100">
                {nextRefreshDate ? nextRefreshDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Loading...'}
              </p>
            </div>
          </div>

          <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-md rounded-2xl border border-gray-200/50 dark:border-white/10 p-5 sm:p-6 flex items-center gap-3 sm:gap-4 shadow-[var(--shadow-elegant)]">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gray-100 dark:bg-white/5 flex items-center justify-center flex-shrink-0 border border-gray-200/50 dark:border-white/5">
              <Zap className="w-4 h-4 sm:w-5 sm:h-5 text-gray-400 dark:text-gray-500" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-0.5">Usage Rate</p>
              <p className="text-[13px] sm:text-sm font-semibold text-gray-900 dark:text-gray-100">
                5% per interaction
              </p>
            </div>
          </div>
        </div>

        {/* Detailed Guidelines Section */}
        <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-md rounded-[24px] sm:rounded-[28px] border border-gray-200/50 dark:border-white/10 p-5 sm:p-6 shadow-[var(--shadow-elegant)]">
          <h3 className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] sm:tracking-[0.25em] mb-4 sm:mb-5 px-1">Guidelines</h3>
          
          <div className="space-y-4 sm:space-y-5">
            <div className="flex gap-3 sm:gap-4">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gray-100 dark:bg-white/5 flex items-center justify-center flex-shrink-0 border border-gray-200/50 dark:border-white/5">
                <Info className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gray-400 dark:text-gray-500" />
              </div>
              <div className="pt-0.5">
                <h4 className="text-[13.5px] sm:text-[14px] font-semibold text-gray-900 dark:text-gray-100 mb-1">Scope of Service</h4>
                <p className="text-[12px] sm:text-[12.5px] text-gray-500 dark:text-gray-400 leading-relaxed font-medium">
                  Credits are specifically allocated for interacting with the AI assistant on individual event pages to help with logistics and FAQs.
                </p>
              </div>
            </div>

            <div className="flex gap-3 sm:gap-4">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gray-100 dark:bg-white/5 flex items-center justify-center flex-shrink-0 border border-gray-200/50 dark:border-white/5">
                <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gray-400 dark:text-gray-500" />
              </div>
              <div className="pt-0.5">
                <h4 className="text-[13.5px] sm:text-[14px] font-semibold text-gray-900 dark:text-gray-100 mb-1">Automatic Restoration</h4>
                <p className="text-[12px] sm:text-[12.5px] text-gray-500 dark:text-gray-400 leading-relaxed font-medium">
                  Your full 100% capacity is restored every 7 days automatically. Unused credits do not roll over to the next week.
                </p>
              </div>
            </div>

            <div className="flex gap-3 sm:gap-4">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gray-100 dark:bg-white/5 flex items-center justify-center flex-shrink-0 border border-gray-200/50 dark:border-white/5">
                <CircleOff className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gray-400 dark:text-gray-500" />
              </div>
              <div className="pt-0.5">
                <h4 className="text-[13.5px] sm:text-[14px] font-semibold text-gray-900 dark:text-gray-100 mb-1">Exhaustion Policy</h4>
                <p className="text-[12px] sm:text-[12.5px] text-gray-500 dark:text-gray-400 leading-relaxed font-medium">
                  Once credits are exhausted, the messaging function will be temporarily locked. You can still view all event details manually until the refresh.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };


  return (
    <div className="min-h-screen w-full bg-white dark:bg-black relative">
      {/* Morning Haze */}
      <div
        className="fixed inset-0 z-0 dark:hidden"
        style={{
          backgroundImage: `
            radial-gradient(circle at 50% 100%, rgba(253, 224, 71, 0.4) 0%, transparent 60%),
            radial-gradient(circle at 50% 100%, rgba(251, 191, 36, 0.4) 0%, transparent 70%),
            radial-gradient(circle at 50% 100%, rgba(244, 114, 182, 0.5) 0%, transparent 80%)
          `,
        }}
      />
      {/* Midnight Mist */}
      <div
        className="fixed inset-0 z-0 hidden dark:block"
        style={{
          backgroundImage: `
            radial-gradient(circle at 50% 100%, rgba(70, 85, 110, 0.5) 0%, transparent 60%),
            radial-gradient(circle at 50% 100%, rgba(99, 102, 241, 0.4) 0%, transparent 70%),
            radial-gradient(circle at 50% 100%, rgba(181, 184, 208, 0.3) 0%, transparent 80%)
          `,
        }}
      />
      
      {/* Header is now rendered globally in App.tsx */}

      {/* Main Content */}
      <div className="pt-safe lg:pt-safe-lg pb-6 lg:pb-8 relative z-10">
        <div className="max-w-6xl mx-auto p-6">
          <div className="max-w-4xl mx-auto">
            {/* Page Header */}
            <div className="mb-6">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-1">Settings</h1>
              <p className="text-sm text-gray-600 dark:text-gray-400">Manage your account preferences and settings</p>
            </div>

            {/* Tab Navigation - Clean small tabs like manage events */}
            <div className="border-b border-gray-200 dark:border-gray-700 mb-6">
              <nav className="flex space-x-6 overflow-x-auto">
                <button
                  onClick={() => {
                    haptics.selection();
                    setActiveTab('profile');
                  }}
                  className={`py-2 px-1 font-medium text-sm whitespace-nowrap relative ${
                    activeTab === 'profile'
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                  }`}
                >
                  Profile
                  {activeTab === 'profile' && (
                    <motion.div
                      layoutId="activeSettingsTab"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 dark:bg-blue-400"
                      transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                    />
                  )}
                </button>
                <button
                  onClick={() => {
                    haptics.selection();
                    setActiveTab('notifications');
                  }}
                  className={`py-2 px-1 font-medium text-sm whitespace-nowrap relative ${
                    activeTab === 'notifications'
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                  }`}
                >
                  Notifications
                  {activeTab === 'notifications' && (
                    <motion.div
                      layoutId="activeSettingsTab"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 dark:bg-blue-400"
                      transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                    />
                  )}
                </button>
                <button
                  onClick={() => {
                    haptics.selection();
                    setActiveTab('ai-usage');
                  }}
                  className={`py-2 px-1 font-medium text-sm whitespace-nowrap relative ${
                    activeTab === 'ai-usage'
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                  }`}
                >
                  AI Usage
                  {activeTab === 'ai-usage' && (
                    <motion.div
                      layoutId="activeSettingsTab"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 dark:bg-blue-400"
                      transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                    />
                  )}
                </button>
              </nav>
            </div>

            {/* Tab Content */}
            <div>
              {activeTab === 'profile' && renderProfileTab()}
              {activeTab === 'notifications' && (
                <div>
                  <NotificationSettings user={user} />
                </div>
              )}
              {activeTab === 'ai-usage' && renderAIUsageTab()}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings; 
