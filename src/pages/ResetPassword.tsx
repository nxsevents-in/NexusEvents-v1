import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/components/ui/use-toast";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { Loader } from "@/components/ui/loader";

const ResetPassword = () => {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showPasswordRequirements, setShowPasswordRequirements] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isReady, setIsReady] = useState(false);

  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    setIsReady(true);
  }, []);

  // Check individual password requirements
  const getPasswordRequirements = (password: string) => {
    return {
      length: password.length >= 8,
      lowercase: /[a-z]/.test(password),
      uppercase: /[A-Z]/.test(password),
      number: /[0-9]/.test(password),
      special: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(password)
    };
  };

  // Custom password validation with user-friendly messages
  const validatePassword = (password: string): { isValid: boolean; message?: string } => {
    if (password.length < 8) {
      return { isValid: false, message: "Password must be at least 8 characters long" };
    }

    if (!/[a-z]/.test(password)) {
      return { isValid: false, message: "Password must contain at least one lowercase letter" };
    }

    if (!/[A-Z]/.test(password)) {
      return { isValid: false, message: "Password must contain at least one uppercase letter" };
    }

    if (!/[0-9]/.test(password)) {
      return { isValid: false, message: "Password must contain at least one number" };
    }

    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(password)) {
      return { isValid: false, message: "Password must contain at least one special character (!@#$%^&* etc.)" };
    }

    return { isValid: true };
  };

  const handleUpdatePassword = async () => {
    if (!newPassword || !confirmPassword) {
      toast({
        title: "Error",
        description: "Please fill in all fields.",
        variant: "destructive",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      toast({
        title: "Error",
        description: "Passwords do not match. Please try again.",
        variant: "destructive",
      });
      return;
    }

    // Validate password
    const passwordValidation = validatePassword(newPassword);
    if (!passwordValidation.isValid) {
      toast({
        title: "Password Requirements",
        description: passwordValidation.message,
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      // Simply update the password - Supabase handles the session from the reset link
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (error) {
        throw error;
      }

      toast({
        title: "Password Updated",
        description: "Your password has been successfully updated. You can now sign in with your new password.",
      });

      // Redirect to sign in after a short delay
      setTimeout(() => {
        navigate("/auth");
      }, 2000);

    } catch (error: any) {
      console.error('Password update error:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to update password. Please try requesting a new reset link.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (!isReady) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-100 via-pink-100 to-blue-100 dark:from-gray-900 dark:via-purple-900/20 dark:to-blue-900/20 flex items-center justify-center p-4">
        <div className="w-full max-w-sm">
          <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-md rounded-2xl shadow-[var(--shadow-elegant)] p-6 text-center">
            <Loader size="lg" className="mx-auto mb-4 text-gray-900 dark:text-gray-100" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">Loading</h2>
            <p className="text-sm text-gray-600 dark:text-gray-400">Please wait...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-100 via-pink-100 to-blue-100 dark:from-gray-900 dark:via-purple-900/20 dark:to-blue-900/20 flex items-center justify-center p-4 relative">
      {/* Back Button */}
      <button
        onClick={() => navigate("/auth")}
        className="absolute top-6 left-6 flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        <span className="text-sm">Back</span>
      </button>

      <div className="w-full max-w-sm">
        <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-md rounded-2xl shadow-[var(--shadow-elegant)] p-6">
          {/* Header */}
          <div className="text-center mb-6">
            <div className="w-12 h-12 bg-gray-100 dark:bg-gray-700 rounded-xl flex items-center justify-center mx-auto mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 200 200" className="h-5 w-5 transition-all duration-300 filter grayscale opacity-70 hover:filter-none hover:opacity-100">
                <g clipPath="url(#cs_clip_1_star-13_reset)">
                  <mask id="cs_mask_1_star-13_reset" style={{ maskType: 'alpha' }} width="200" height="200" x="0" y="0" maskUnits="userSpaceOnUse">
                    <path fill="#fff" d="M2.178 12.427C.158 5.905-.85 2.644.897.897 2.644-.85 5.905.159 12.427 2.177l50.984 15.781a24.58 24.58 0 0116.213 16.213L100 100 34.17 79.624a24.58 24.58 0 01-16.213-16.213L2.178 12.427z"></path>
                    <path fill="#fff" d="M100.002 100l65.826 20.375a24.578 24.578 0 0116.213 16.213l15.781 50.984c2.019 6.522 3.028 9.783 1.281 11.53-1.748 1.748-5.009.738-11.53-1.28l-50.984-15.781a24.58 24.58 0 01-16.213-16.213l-20.375-65.827-20.375 65.828a24.582 24.582 0 01-16.213 16.213l-50.984 15.78c-6.522 2.019-9.783 3.028-11.53 1.281-1.748-1.747-.739-5.008 1.28-11.53l15.78-50.984a24.58 24.58 0 0116.214-16.213L100 100l20.376-65.828a24.58 24.58 0 0116.213-16.213l50.984-15.78c6.522-2.02 9.783-3.029 11.53-1.281 1.747 1.747.738 5.008-1.281 11.53l-15.78 50.984a24.582 24.582 0 01-16.213 16.213L100.002 100z"></path>
                  </mask>
                  <g mask="url(#cs_mask_1_star-13_reset)">
                    <path fill="#fff" d="M200 0H0v200h200V0z"></path>
                    <path fill="#FFF500" fillOpacity="0.44" d="M200 0H0v200h200V0z"></path>
                    <g filter="url(#filter0_f_748_4314_reset)">
                      <ellipse cx="100" cy="10.5" fill="#FF00D6" rx="88" ry="49.5"></ellipse>
                      <ellipse cx="57.5" cy="160" fill="#07FFE1" rx="64.5" ry="45"></ellipse>
                      <path fill="#06F" d="M211 131H93v120h118V131z"></path>
                    </g>
                  </g>
                </g>
                <defs>
                  <filter id="filter0_f_748_4314_reset" width="378" height="450" x="-87" y="-119" colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse">
                    <feFlood floodOpacity="0" result="BackgroundImageFix"></feFlood>
                    <feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape"></feBlend>
                    <feGaussianBlur result="effect1_foregroundBlur_748_4314_reset" stdDeviation="40"></feGaussianBlur>
                  </filter>
                  <clipPath id="cs_clip_1_star-13_reset">
                    <path fill="#fff" d="M0 0H200V200H0z"></path>
                  </clipPath>
                </defs>
                <g style={{ mixBlendMode: 'overlay' }} mask="url(#cs_mask_1_star-13_reset)">
                  <path fill="gray" stroke="transparent" d="M200 0H0v200h200V0z" filter="url(#cs_noise_1_star-13_reset)"></path>
                </g>
                <defs>
                  <filter id="cs_noise_1_star-13_reset" width="100%" height="100%" x="0%" y="0%" filterUnits="objectBoundingBox">
                    <feTurbulence baseFrequency="0.6" numOctaves="5" result="out1" seed="4"></feTurbulence>
                    <feComposite in="out1" in2="SourceGraphic" operator="in" result="out2"></feComposite>
                    <feBlend in="SourceGraphic" in2="out2" mode="overlay" result="out3"></feBlend>
                  </filter>
                </defs>
              </svg>
            </div>
            <h1 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-2">
              Reset Your Password
            </h1>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Enter your new password below
            </p>
          </div>

          {/* New Password input */}
          <div className="mb-4 relative">
            <Input
              type={showNewPassword ? "text" : "password"}
              placeholder="New Password"
            value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (e.target.value.length > 0) {
                  setShowPasswordRequirements(true);
                } else {
                  setShowPasswordRequirements(false);
                }
              }}
              onFocus={() => {
                if (newPassword.length > 0) {
                  setShowPasswordRequirements(true);
                }
              }}
              className="h-10 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-900 dark:text-gray-100 text-sm placeholder:text-gray-400 dark:placeholder:text-gray-400 pr-10 focus:border-gray-400 dark:focus:border-gray-500 focus:ring-1 focus:ring-gray-400 dark:focus:ring-gray-500"
            />
            <button
              type="button"
              onClick={() => setShowNewPassword(!showNewPassword)}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300"
            >
              {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>



          {/* Confirm Password input */}
          <div className="mb-6 relative">
            <Input
              type={showConfirmPassword ? "text" : "password"}
              placeholder="Confirm New Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="h-10 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-900 dark:text-gray-100 text-sm placeholder:text-gray-400 dark:placeholder:text-gray-400 pr-10 focus:border-gray-400 dark:focus:border-gray-500 focus:ring-1 focus:ring-gray-400 dark:focus:ring-gray-500"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300"
            >
              {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {/* Update Password button */}
          {/* Password Requirements Checklist */}
          {showPasswordRequirements && (
            <div className="mb-4 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
              <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">Password Requirements:</p>
              <div className="space-y-1">
                {(() => {
                  const requirements = getPasswordRequirements(newPassword);
                  return [
                    { key: 'length', text: 'At least 8 characters', met: requirements.length },
                    { key: 'lowercase', text: 'One lowercase letter (a-z)', met: requirements.lowercase },
                    { key: 'uppercase', text: 'One uppercase letter (A-Z)', met: requirements.uppercase },
                    { key: 'number', text: 'One number (0-9)', met: requirements.number },
                    { key: 'special', text: 'One special character (!@#$%^&*)', met: requirements.special }
                  ].map((req) => (
                    <div key={req.key} className="flex items-center gap-2 text-xs">
                      <div className={`w-2 h-2 rounded-full ${req.met ? 'bg-green-500' : 'bg-gray-300 dark:bg-gray-600'}`}></div>
                      <span className={req.met ? 'text-green-600 dark:text-green-400' : 'text-gray-500 dark:text-gray-400'}>
                        {req.text}
                      </span>
                    </div>
                  ));
                })()}
              </div>
            </div>
          )}

          <div className="bg-gray-100 rounded-lg p-0.5">
            <Button
              onClick={handleUpdatePassword}
              disabled={isLoading || !newPassword || !confirmPassword}
              className="w-full h-10 bg-black hover:bg-gray-800 dark:bg-gray-700 dark:hover:bg-gray-600 text-white text-sm font-medium rounded-md shadow-none ring-0 outline-none"
              style={{
                boxShadow: 'none',
                outline: 'none',
                border: 'none',
                filter: 'none',
                textShadow: 'none'
              }}
            >
              {isLoading ? "Updating..." : "Update Password"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ResetPassword; 