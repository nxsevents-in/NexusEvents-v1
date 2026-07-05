import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/components/ui/use-toast";
import { ArrowLeft, RefreshCw, Mail, Lock, Eye, EyeOff, User, Key } from "lucide-react";
import { Loader } from "@/components/ui/loader";
import { getAuthRedirectUrl, logAuthConfig } from "@/utils/authConfig";
import { useHaptics } from "@/hooks/useHaptics";
import { AnnouncementBar } from "@/components/AnnouncementBar";
import { useAnnouncementBar } from "@/hooks/useAnnouncementBar";


const Auth = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [nameValidationErrors, setNameValidationErrors] = useState<{ firstName?: string; lastName?: string }>({});

  // New states for authentication modes (removed magic-link)
  const [authMode, setAuthMode] = useState<"password" | "forgot-password" | "reset-password">("password");
  const [showPassword, setShowPassword] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isCheckingDisposable, setIsCheckingDisposable] = useState(false);
  const [isDisposableEmail, setIsDisposableEmail] = useState<boolean | null>(null);
  const [disposableError, setDisposableError] = useState<string | null>(null);
  const [showPasswordRequirements, setShowPasswordRequirements] = useState(false);

  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const haptics = useHaptics();
  const { config } = useAnnouncementBar();

  useEffect(() => {
    // Log configuration on component mount
    logAuthConfig();

    // Handle email verification callback - only for regular email verification, not OTP
    const handleEmailVerification = async () => {
      const accessToken = searchParams.get('access_token');
      const refreshToken = searchParams.get('refresh_token');
      const error = searchParams.get('error');
      const errorDescription = searchParams.get('error_description');
      const type = searchParams.get('type');
      const token = searchParams.get('token');

      // Only handle regular email verification, not OTP flows
      if (type === 'email' && accessToken && refreshToken) {

        setIsVerifying(true);
        try {

          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (error) {
            throw error;
          }

          haptics.success();
          toast({
            title: "Email Verified!",
            description: "Your email has been verified successfully.",
            variant: "success",
          });

          // Check if there's a redirect URL in the search params
          const redirectTo = searchParams.get('redirectTo');
          if (redirectTo) {
            navigate(redirectTo);
          } else {
            // Redirect to explore page after successful verification
            navigate("/explore");
          }
        } catch (error: any) {
          setVerificationError(error.message || 'Verification failed');
          haptics.error();
          toast({
            title: "Verification Failed",
            description: error.message || "Failed to verify your email. Please try again.",
            variant: "destructive",
          });
        } finally {
          setIsVerifying(false);
        }
      } else if (error) {
        setVerificationError(errorDescription || error);
        haptics.error();
        toast({
          title: "Verification Failed",
          description: errorDescription || error,
          variant: "destructive",
        });
      }
    };

    handleEmailVerification();
  }, [navigate, toast]);



  // Temporarily disable auth state change handler to debug OAuth issues
  // useEffect(() => {
  //   const { data: { subscription } } = supabase.auth.onAuthStateChange(
  //     (event, session) => {
  //       // Don't redirect during password reset flows or OAuth callback
  //       const isPasswordReset = window.location.pathname === '/reset-password' || 
  //                              window.location.search.includes('type=recovery') ||
  //                              window.location.search.includes('reset-password');

  //       const isOAuthCallback = window.location.pathname === '/oauth-callback';

  //       if (isPasswordReset || isOAuthCallback) {
  //         return;
  //       }

  //       if (session && event === 'SIGNED_IN') {
  //         // Add a small delay to prevent conflicts with other auth handlers
  //         setTimeout(() => {
  //           const redirectTo = searchParams.get('redirectTo');
  //           if (redirectTo) {
  //             navigate(redirectTo);
  //           } else {
  //             navigate("/explore");
  //           }
  //         }, 100);
  //       }
  //     }
  //   );

  //   return () => subscription.unsubscribe();
  // }, [navigate]);


  const fetchWithTimeout = async (url: string, options: RequestInit = {}, timeoutMs = 4000) => {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      return response;
    } finally {
      clearTimeout(id);
    }
  };

  const handleForgotPassword = async () => {
    haptics.tap();
    if (!email) {
      toast({
        title: "Email Required",
        description: "Please enter your email address to reset your password.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {

      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {

        // Supabase doesn't reveal if email exists for security reasons
        // So we'll show a generic success message regardless
      }

      // Always show success message for security
      setResetEmailSent(true);
      haptics.success();
      toast({
        title: "Reset Link Sent",
        description: "If an account exists with this email, you'll receive a password reset link shortly.",
        variant: "success",
      });

    } catch (error: any) {
      // Still show success for security
      setResetEmailSent(true);
      haptics.success();
      toast({
        title: "Reset Link Sent",
        description: "If an account exists with this email, you'll receive a password reset link shortly.",
        variant: "success",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const checkDisposableEmail = async (value: string) => {
    const trimmed = value.trim();
    setDisposableError(null);
    setIsDisposableEmail(null);
    if (!trimmed) return;
    try {
      setIsCheckingDisposable(true);
      const res = await fetchWithTimeout(`https://disposable.debounce.io/?email=${encodeURIComponent(trimmed)}`);
      if (res.ok) {
        const j: { disposable?: string } = await res.json();
        const upstream = String(j.disposable || '').toLowerCase();
        const disposable = upstream === 'true';
        setIsDisposableEmail(disposable);
        if (disposable) {
          setDisposableError('Disposable emails are not allowed');
        }
      } else {
        // Fail-open on HTTP errors: do not block signup
        setIsDisposableEmail(null);
        setDisposableError(null);
      }
    } catch (e) {
      // Fail-open on exceptions: do not block signup
      setIsDisposableEmail(null);
      setDisposableError(null);
    } finally {
      setIsCheckingDisposable(false);
    }
  };

  const handleResetPassword = async () => {
    haptics.tap();
    if (!otpCode || !newPassword || !confirmPassword) {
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

    // Validate password using the same rules as signup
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
      // First, verify the OTP to authenticate the user
      const { data, error } = await supabase.auth.verifyOtp({
        email,
        token: otpCode,
        type: 'email'
      });

      if (error) {
        throw error;
      }

      // If OTP verification successful, update the password
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (updateError) throw updateError;

      haptics.success();
      toast({
        title: "Password Updated",
        description: "Your password has been successfully updated.",
      });

      // Reset form and go back to sign in
      setOtpCode("");
      setNewPassword("");
      setConfirmPassword("");
      setOtpSent(false);
      setAuthMode("password");
      setIsSignUp(false);

      // Clear the URL parameters
      navigate("/auth", { replace: true });
    } catch (error: any) {
      haptics.error();
      toast({
        title: "Error",
        description: error.message || "Failed to update password. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    haptics.tap();
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/oauth-callback` + (searchParams.get('redirectTo') ? `?redirectTo=${encodeURIComponent(searchParams.get('redirectTo')!)}` : ''),
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          }
        }
      });

      if (error) throw error;

      // The user will be redirected to Google's OAuth page
      // No need to show success message as they'll be redirected
    } catch (error: any) {
      haptics.error();
      toast({
        title: "Error",
        description: error.message || "Failed to sign in with Google. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!email) {
      toast({
        title: "Error",
        description: "Please enter your email address first.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: {
          emailRedirectTo: getAuthRedirectUrl() + (searchParams.get('redirectTo') ? `?redirectTo=${encodeURIComponent(searchParams.get('redirectTo')!)}` : '')
        }
      });

      if (error) throw error;

      haptics.success();
      toast({
        title: "Verification Email Sent",
        description: "A new verification link has been sent to your email.",
      });
      setVerificationError(null);
    } catch (error: any) {
      haptics.error();
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };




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

  const handleAuth = async () => {
    haptics.medium();
    if (!email || !password) return;

    // For sign-up, validate required fields
    if (isSignUp) {
      // Validate password with user-friendly messages
      const passwordValidation = validatePassword(password);
      if (!passwordValidation.isValid) {
        toast({
          title: "Password Requirements",
          description: passwordValidation.message,
          variant: "destructive",
        });
        return;
      }
      // Clear previous validation errors
      setNameValidationErrors({});

      // Stronger validation for first name and last name
      const trimmedFirstName = firstName.trim();
      const trimmedLastName = lastName.trim();

      const errors: { firstName?: string; lastName?: string } = {};

      if (!trimmedFirstName || trimmedFirstName.length < 1) {
        errors.firstName = "First name is required and cannot be empty";
      }

      if (!trimmedLastName || trimmedLastName.length < 1) {
        errors.lastName = "Last name is required and cannot be empty";
      }

      if (Object.keys(errors).length > 0) {
        setNameValidationErrors(errors);
        toast({
          title: "Missing Information",
          description: "Please fill in all required fields correctly.",
          variant: "destructive",
        });
        return;
      }

      // Check for disposable/temporary email addresses (simple direct call)
      try {
        const response = await fetch(`https://disposable.debounce.io/?email=${encodeURIComponent(email)}`);
        if (response.ok) {
          const result: { disposable?: string } = await response.json();
          if (String(result.disposable).toLowerCase() === 'true') {
            toast({
              title: "Disposable Email Detected",
              description: "Please use a permanent email address to sign up.",
              variant: "destructive",
            });
            return;
          }
          setIsDisposableEmail(false);
        } else {
          setIsDisposableEmail(null);
        }
      } catch (err) {
        // Fail-open: do not block signup if the checker is unavailable
        setIsDisposableEmail(null);
      }

    }

    setIsLoading(true);
    setVerificationError(null); // Clear any previous errors

    try {

      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: getAuthRedirectUrl() + (searchParams.get('redirectTo') ? `?redirectTo=${encodeURIComponent(searchParams.get('redirectTo')!)}` : ''),
            data: {
              first_name: firstName.trim(),
              last_name: lastName.trim(),
              full_name: `${firstName.trim()} ${lastName.trim()}`.trim()
            }
          }
        });

        if (error) {
          throw error;
        }

        haptics.success();
        toast({
          title: "Check your email",
          description: "We've sent you a verification link. Please check your inbox and click the link to verify your account.",
        });
      } else {

        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) {
          throw error;
        }

        // Redirect after successful sign-in
        if (data.session) {
          const redirectTo = searchParams.get('redirectTo');
          if (redirectTo) {
            navigate(redirectTo);
          } else {
            navigate("/explore");
          }
        }

      }
    } catch (error: any) {

      // Only set verification error for actual verification issues, not login failures
      if (error.message && (
        error.message.includes('Email not confirmed') ||
        error.message.includes('Email not verified') ||
        error.message.includes('verification') ||
        error.message.includes('confirm')
      )) {
        setVerificationError(error.message);
      } else {
        // For login failures, just show toast and don't set verification error
        setVerificationError(null);
      }

      haptics.error();
      toast({
        title: "Authentication Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Show loading state while verifying email
  if (isVerifying) {
    return (
      <>
        <AnnouncementBar config={config} page="auth" />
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
        <div className="flex items-center justify-center p-4 relative z-10">
          <div className="w-full max-w-sm">
            <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-md rounded-2xl shadow-[var(--shadow-elegant)] p-6 text-center">
              <Loader size="lg" className="mx-auto mb-4 text-gray-900 dark:text-gray-100" />
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">Verifying Email</h2>
              <p className="text-sm text-gray-600 dark:text-gray-400">Please wait while we verify your email address...</p>
            </div>
          </div>
        </div>
        </div>
      </>
    );
  }

  // Show verification error state
  if (verificationError) {
    return (
      <>
        <AnnouncementBar config={config} page="auth" />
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
        <div className="flex items-center justify-center p-4 relative z-10">
          <div className="w-full max-w-sm">
            <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-md rounded-2xl shadow-[var(--shadow-elegant)] p-6 text-center">
              <div className="w-12 h-12 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <RefreshCw className="w-6 h-6 text-red-600 dark:text-red-400" />
              </div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">Verification Failed</h2>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">{verificationError}</p>

              <div className="space-y-3">
                <Button
                  onClick={handleResendVerification}
                  disabled={isLoading}
                  className="w-full bg-black hover:bg-gray-800 dark:bg-gray-700 dark:hover:bg-gray-600 text-white shadow-none ring-0 outline-none"
                  style={{
                    boxShadow: 'none',
                    outline: 'none',
                    border: 'none',
                    filter: 'none',
                    textShadow: 'none'
                  }}
                >
                  {isLoading ? "Sending..." : "Resend Verification Email"}
                </Button>

                <Button
                  onClick={() => {
                    haptics.tap();
                    setVerificationError(null);
                    navigate("/auth");
                  }}
                  variant="outline"
                  className="w-full border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 shadow-none ring-0 outline-none"
                  style={{
                    boxShadow: 'none',
                    outline: 'none',
                    filter: 'none',
                    textShadow: 'none'
                  }}
                >
                  Back to Sign In
                </Button>
              </div>
            </div>
          </div>
        </div>
        </div>
      </>
    );
  }

  return (
    <>
      <AnnouncementBar config={config} page="auth" />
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

      <div className="flex items-center justify-center min-h-screen p-4 relative z-10">
        {/* Back Button - return to redirectTo (e.g. event page) when present, otherwise landing */}
        <button
          onClick={() => {
            haptics.tap();
            const redirectTo = searchParams.get('redirectTo');
            navigate(redirectTo && redirectTo.startsWith('/') ? redirectTo : '/');
          }}
          className="absolute top-6 left-6 flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors z-20"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="text-sm">Back</span>
        </button>

        <div className="w-full max-w-sm">
          <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-md rounded-2xl shadow-[var(--shadow-elegant)] p-6">


            {/* Reset Email Sent State */}
            {resetEmailSent && (
              <div className="mb-4 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg text-center">
                <Mail className="w-8 h-8 text-green-600 dark:text-green-400 mx-auto mb-2" />
                <h3 className="text-sm font-medium text-green-800 dark:text-green-200 mb-1">Reset Email Sent</h3>
                <p className="text-xs text-green-600 dark:text-green-300 mb-3">Check your email for password reset instructions</p>
                <Button
                  onClick={() => {
                    haptics.tap();
                    setResetEmailSent(false);
                  }}
                  variant="outline"
                  size="sm"
                  className="w-full text-green-700 dark:text-green-300 border-green-300 dark:border-green-600 hover:bg-green-50 dark:hover:bg-green-900/30 shadow-none ring-0 outline-none"
                  style={{
                    boxShadow: 'none',
                    outline: 'none',
                    filter: 'none',
                    textShadow: 'none'
                  }}
                >
                  Back to Sign In
                </Button>
              </div>
            )}

            {/* Header */}
            <div className="text-center mb-6">
              <div className="w-12 h-12 bg-gray-100 dark:bg-gray-700 rounded-xl flex items-center justify-center mx-auto mb-4 relative">
                <img
                  src="/assets/images/branding/transparent.png"
                  alt="Nexus Events Logo"
                  className="h-8 w-8 transition-all duration-300 dark:invert"
                  style={{
                    filter: 'brightness(0) saturate(0) contrast(1000%) !important',
                    WebkitFilter: 'brightness(0) saturate(0) contrast(1000%) !important'
                  }}
                />
              </div>
              <h1 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-2">
                {authMode === "forgot-password"
                  ? "Forgot Password"
                  : isSignUp
                    ? "Create Account"
                    : "Sign In"
                }
              </h1>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {authMode === "forgot-password"
                  ? "Enter your email to receive a password reset link"
                  : isSignUp
                    ? "Create your account"
                    : "Sign in to your account"
                }
              </p>
            </div>

            {/* Email input - show for all modes except reset-password */}
            {authMode !== "reset-password" && (
              <div className="mb-4">
                <div className="relative">
                  <Input
                    type="email"
                    placeholder="you@email.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (isSignUp) {
                        setIsDisposableEmail(null);
                        setDisposableError(null);
                      }
                    }}
                    onBlur={() => {
                      if (isSignUp && email.trim()) {
                        checkDisposableEmail(email);
                      }
                    }}
                    className={`h-10 bg-white dark:bg-gray-700 border text-gray-900 dark:text-gray-100 text-sm placeholder:text-gray-400 dark:placeholder:text-gray-400 pr-10 ${isSignUp && isDisposableEmail === true
                      ? 'border-red-300 dark:border-red-600'
                      : 'border-gray-200 dark:border-gray-600'
                      }`}
                  />
                  {isSignUp && (
                    <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                      {isCheckingDisposable ? (
                        <Loader size="sm" className="text-gray-400 dark:text-gray-500" />
                      ) : isDisposableEmail === true ? (
                        <div className="w-4 h-4 bg-red-500 rounded-full flex items-center justify-center" title={disposableError || 'Disposable emails are not allowed'}>
                          <div className="w-2 h-2 bg-white rounded-full"></div>
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
                {isSignUp && (
                  <div className="mt-1">
                    {isCheckingDisposable && (
                      <p className="text-xs text-gray-500 dark:text-gray-400">Checking email…</p>
                    )}
                    {!isCheckingDisposable && isDisposableEmail === true && (
                      <p className="text-xs text-red-600 dark:text-red-400">{disposableError || 'Disposable emails are not allowed'}</p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Sign-up specific fields */}
            {isSignUp && authMode === "password" && (
              <>
                <div className="mb-4">
                  <Input
                    type="text"
                    placeholder="First Name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className={`h-10 bg-white dark:bg-gray-700 border ${isSignUp && nameValidationErrors.firstName
                      ? 'border-red-500 dark:border-red-400'
                      : 'border-gray-200 dark:border-gray-600'
                      } text-gray-900 dark:text-gray-100 text-sm placeholder:text-gray-400 dark:placeholder:text-gray-400`}
                  />
                  {nameValidationErrors.firstName && (
                    <p className="text-red-500 dark:text-red-400 text-xs mt-1">{nameValidationErrors.firstName}</p>
                  )}
                </div>
                <div className="mb-4">
                  <Input
                    type="text"
                    placeholder="Last Name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className={`h-10 bg-white dark:bg-gray-700 border ${isSignUp && nameValidationErrors.lastName
                      ? 'border-red-500 dark:border-red-400'
                      : 'border-gray-200 dark:border-gray-600'
                      } text-gray-900 dark:text-gray-100 text-sm placeholder:text-gray-400 dark:placeholder:text-gray-400`}
                  />
                  {nameValidationErrors.lastName && (
                    <p className="text-red-500 dark:text-red-400 text-xs mt-1">{nameValidationErrors.lastName}</p>
                  )}
                </div>
              </>
            )}

            {/* Password input - only show for password mode */}
            {authMode === "password" && (
              <div className="mb-2 relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  placeholder="Password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (isSignUp && e.target.value.length > 0) {
                      setShowPasswordRequirements(true);
                    } else if (e.target.value.length === 0) {
                      setShowPasswordRequirements(false);
                    }
                  }}
                  onFocus={() => {
                    if (isSignUp && password.length > 0) {
                      setShowPasswordRequirements(true);
                    }
                  }}
                  className="h-10 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-900 dark:text-gray-100 text-sm placeholder:text-gray-400 dark:placeholder:text-gray-400 pr-10"
                />
                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setShowPassword(!showPassword);
                  }}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            )}

            {/* Password Requirements - only show for signup */}
            {isSignUp && authMode === "password" && showPasswordRequirements && (
              <div className="mb-4 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">Password Requirements:</p>
                <div className="space-y-1">
                  {(() => {
                    const requirements = getPasswordRequirements(password);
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

            {/* Back to Sign In - show for forgot-password mode */}
            {authMode === "forgot-password" && (
              <div className="mb-2 text-center">
                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setAuthMode("password");
                  }}
                  className="text-xs text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
                >
                  Back to Sign In
                </button>
              </div>
            )}


            {/* Forgot Password Link - only show for password mode */}
            {authMode === "password" && !isSignUp && !resetEmailSent && (
              <div className="mb-2 text-center">
                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setAuthMode("forgot-password");
                  }}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300"
                >
                  Forgot your password?
                </button>
              </div>
            )}

            {/* Sign up toggle - only show for password mode */}
            {authMode === "password" && !resetEmailSent && (
              <div className="mb-3 text-center">
                <button
                  type="button"
                  onClick={() => {
                    haptics.selection();
                    setIsSignUp(!isSignUp);
                  }}
                  className="text-xs text-gray-800 dark:text-gray-200 hover:text-gray-900 dark:hover:text-gray-100 font-medium"
                >
                  {isSignUp ? "Already have an account? Sign in" : "Don't have an account? Sign up"}
                </button>
              </div>
            )}

            {/* Reset Password Form */}
            {authMode === "reset-password" && (
              <div className="space-y-4">
                <div className="relative">
                  <Input
                    type="text"
                    placeholder="Enter Verification Code"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className="h-10 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-900 dark:text-gray-100 text-sm placeholder:text-gray-400 dark:placeholder:text-gray-400 pl-10"
                  />
                  <div className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500">
                    <Key className="w-4 h-4" />
                  </div>
                </div>

                <div className="relative">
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
                    className="h-10 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-900 dark:text-gray-100 text-sm placeholder:text-gray-400 dark:placeholder:text-gray-400 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setShowNewPassword(!showNewPassword);
                    }}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {/* Password Requirements for Reset Flow */}
                {showPasswordRequirements && (
                  <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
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

                <div className="relative">
                  <Input
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Confirm New Password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="h-10 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-900 dark:text-gray-100 text-sm placeholder:text-gray-400 dark:placeholder:text-gray-400 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setShowConfirmPassword(!showConfirmPassword);
                    }}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <Button
                  onClick={handleResetPassword}
                  disabled={isLoading || !newPassword || !confirmPassword || !otpCode}
                  className="w-full h-11 bg-gray-900 hover:bg-gray-800 dark:bg-gray-100 dark:hover:bg-gray-200 text-white dark:text-gray-900 font-medium rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? <Loader className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Reset Password
                </Button>
              </div>
            )}

            {/* Back to Sign In - show for reset-password mode */}
            {authMode === "reset-password" && (
              <div className="mt-4 text-center">
                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setAuthMode("password");
                    setNewPassword("");
                    setConfirmPassword("");
                    setOtpCode("");
                    setOtpSent(false);
                    setShowPasswordRequirements(false);
                  }}
                  className="text-xs text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
                >
                  Back to Sign In
                </button>
                <div className="mt-2">
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    disabled={isLoading}
                    className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300"
                  >
                    {isLoading ? "Sending..." : "Resend Verification Code"}
                  </button>
                </div>
              </div>
            )}

            {/* Continue button (hidden for reset-password mode as it has its own button) */}
            {authMode !== "reset-password" && (
              <div className="mb-4">
                <Button
                  onClick={
                    authMode === "password"
                      ? handleAuth
                      : authMode === "forgot-password"
                        ? handleForgotPassword
                        : handleAuth
                  }
                  disabled={
                    isLoading ||
                    (authMode === "password" && (!email || !password)) ||
                    (authMode === "forgot-password" && !email) ||
                    // Block when disposable email detected
                    (isSignUp && authMode === "password" && isDisposableEmail === true) ||
                    (isSignUp && authMode === "password" && (
                      !firstName.trim() ||
                      !lastName.trim() ||
                      firstName.trim().length < 1 ||
                      lastName.trim().length < 1
                    ))
                  }
                  className="w-full h-11 bg-gray-700 hover:bg-gray-600 dark:bg-gray-500 dark:hover:bg-gray-400 border-2 border-gray-600 dark:border-gray-400 text-white text-sm font-medium rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading
                    ? "Loading..."
                    : authMode === "password"
                      ? (isSignUp ? "Sign Up" : "Sign In")
                      : authMode === "forgot-password"
                        ? "Send Reset Link"
                        : "Continue"
                  }
                </Button>
              </div>
            )}

            {/* Divider */}
            {authMode === "password" && !resetEmailSent && !isSignUp && (
              <div className="my-4 flex items-center">
                <div className="flex-1 border-t border-gray-300 dark:border-gray-600"></div>
                <span className="px-4 text-xs text-gray-500 dark:text-gray-400">or</span>
                <div className="flex-1 border-t border-gray-300 dark:border-gray-600"></div>
              </div>
            )}

            {/* Google Sign In Button */}
            {authMode === "password" && !resetEmailSent && (
              <>
                <Button
                  onClick={handleGoogleSignIn}
                  disabled={isLoading}
                  variant="outline"
                  className="w-full h-11 bg-white dark:bg-gray-800 border-2 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 font-medium rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                  Continue with Google
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
      </div>
    </>
  );
};

export default Auth;