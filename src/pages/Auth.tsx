import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/components/ui/use-toast";
import {
  ArrowLeft,
  RefreshCw,
  Mail,
  Lock,
  Eye,
  EyeOff,
  User,
  Key,
} from "lucide-react";
import { Loader } from "@/components/ui/loader";
import { getAuthRedirectUrl, logAuthConfig } from "@/utils/authConfig";
import { useHaptics } from "@/hooks/useHaptics";
import { AnnouncementBar } from "@/components/AnnouncementBar";
import { useAnnouncementBar } from "@/hooks/useAnnouncementBar";

const authCarouselImages = [
  "/assets/images/auth/1.jpeg",
  "/assets/images/auth/2.jpeg",
  "/assets/images/auth/3.jpeg",
  "/assets/images/auth/4.jpeg",
  "/assets/images/auth/5.jpeg",
];

const authButtonMotion =
  "transition-[border-color,background-color,color,transform,opacity] duration-150 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] active:scale-[0.98]";

const authLinkMotion =
  "transition-colors duration-150 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)]";

const BrandPanel = () => {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setCurrent((prev) => (prev + 1) % authCarouselImages.length);
    }, 4500);
    return () => clearInterval(id);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.8, ease: [0.23, 1, 0.32, 1], delay: 0.25 }}
      className="relative hidden overflow-hidden lg:block"
      style={{
        WebkitMaskImage: "linear-gradient(to right, transparent 0%, black 35%)",
        maskImage: "linear-gradient(to right, transparent 0%, black 35%)",
      }}
    >
      {/* Carousel images — crossfade */}
      {authCarouselImages.map((src, i) => (
        <img
          key={src}
          src={src}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-[1200ms] ease-in-out ${
            i === current ? "opacity-100" : "opacity-0"
          }`}
        />
      ))}

      {/* Film grain overlay */}
      <div className="nexus-auth-grain absolute inset-0" aria-hidden="true" />

      {/* Bottom scrim for logo legibility */}
      <div
        className="absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.7)_0%,rgba(0,0,0,0.18)_32%,transparent_56%)]"
        aria-hidden="true"
      />

      {/* Logo — bottom-right */}
      <div className="absolute bottom-8 right-8 z-10 flex items-center gap-2.5">
        <img
          src="/assets/images/branding/logo.svg"
          alt="Nexus Events"
          className="h-[22px] w-[22px] brightness-0 invert"
          draggable={false}
        />
        <span className="font-sans font-extrabold text-[20px] tracking-[0.08em] text-white leading-none">
          NEXUS
        </span>
      </div>
    </motion.div>
  );
};

const inputFieldClass = (hasError?: boolean) =>
  `h-11 w-full rounded-[12px] border bg-white/[0.08] text-sm text-white placeholder:text-white/35 backdrop-blur-[12px] shadow-sm ${authLinkMotion} ${
    hasError ? "border-[var(--color-alarm-red)]/50" : "border-white/14"
  }`;

const Auth = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationError, setVerificationError] = useState<string | null>(
    null,
  );
  const [nameValidationErrors, setNameValidationErrors] = useState<{
    firstName?: string;
    lastName?: string;
  }>({});

  // New states for authentication modes (removed magic-link)
  const [authMode, setAuthMode] = useState<
    "password" | "forgot-password" | "reset-password"
  >("password");
  const [showPassword, setShowPassword] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isCheckingDisposable, setIsCheckingDisposable] = useState(false);
  const [isDisposableEmail, setIsDisposableEmail] = useState<boolean | null>(
    null,
  );
  const [disposableError, setDisposableError] = useState<string | null>(null);
  const [showPasswordRequirements, setShowPasswordRequirements] =
    useState(false);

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
      const accessToken = searchParams.get("access_token");
      const refreshToken = searchParams.get("refresh_token");
      const error = searchParams.get("error");
      const errorDescription = searchParams.get("error_description");
      const type = searchParams.get("type");
      const token = searchParams.get("token");

      // Only handle regular email verification, not OTP flows
      if (type === "email" && accessToken && refreshToken) {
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
          const redirectTo = searchParams.get("redirectTo");
          if (redirectTo) {
            navigate(redirectTo);
          } else {
            // Redirect to explore page after successful verification
            navigate("/explore");
          }
        } catch (error: any) {
          setVerificationError(error.message || "Verification failed");
          haptics.error();
          toast({
            title: "Verification Failed",
            description:
              error.message || "Failed to verify your email. Please try again.",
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

  const fetchWithTimeout = async (
    url: string,
    options: RequestInit = {},
    timeoutMs = 4000,
  ) => {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });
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
        description:
          "If an account exists with this email, you'll receive a password reset link shortly.",
        variant: "success",
      });
    } catch (error: any) {
      // Still show success for security
      setResetEmailSent(true);
      haptics.success();
      toast({
        title: "Reset Link Sent",
        description:
          "If an account exists with this email, you'll receive a password reset link shortly.",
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
      const res = await fetchWithTimeout(
        `https://disposable.debounce.io/?email=${encodeURIComponent(trimmed)}`,
      );
      if (res.ok) {
        const j: { disposable?: string } = await res.json();
        const upstream = String(j.disposable || "").toLowerCase();
        const disposable = upstream === "true";
        setIsDisposableEmail(disposable);
        if (disposable) {
          setDisposableError("Disposable emails are not allowed");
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
        type: "email",
      });

      if (error) {
        throw error;
      }

      // If OTP verification successful, update the password
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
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
        description:
          error.message || "Failed to update password. Please try again.",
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
        provider: "google",
        options: {
          redirectTo:
            `${window.location.origin}/oauth-callback` +
            (searchParams.get("redirectTo")
              ? `?redirectTo=${encodeURIComponent(searchParams.get("redirectTo")!)}`
              : ""),
          queryParams: {
            access_type: "offline",
            prompt: "consent",
          },
        },
      });

      if (error) throw error;

      // The user will be redirected to Google's OAuth page
      // No need to show success message as they'll be redirected
    } catch (error: any) {
      haptics.error();
      toast({
        title: "Error",
        description:
          error.message || "Failed to sign in with Google. Please try again.",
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
        type: "signup",
        email,
        options: {
          emailRedirectTo:
            getAuthRedirectUrl() +
            (searchParams.get("redirectTo")
              ? `?redirectTo=${encodeURIComponent(searchParams.get("redirectTo")!)}`
              : ""),
        },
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
      special: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(password),
    };
  };

  // Custom password validation with user-friendly messages
  const validatePassword = (
    password: string,
  ): { isValid: boolean; message?: string } => {
    if (password.length < 8) {
      return {
        isValid: false,
        message: "Password must be at least 8 characters long",
      };
    }

    if (!/[a-z]/.test(password)) {
      return {
        isValid: false,
        message: "Password must contain at least one lowercase letter",
      };
    }

    if (!/[A-Z]/.test(password)) {
      return {
        isValid: false,
        message: "Password must contain at least one uppercase letter",
      };
    }

    if (!/[0-9]/.test(password)) {
      return {
        isValid: false,
        message: "Password must contain at least one number",
      };
    }

    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(password)) {
      return {
        isValid: false,
        message:
          "Password must contain at least one special character (!@#$%^&* etc.)",
      };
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
        const response = await fetch(
          `https://disposable.debounce.io/?email=${encodeURIComponent(email)}`,
        );
        if (response.ok) {
          const result: { disposable?: string } = await response.json();
          if (String(result.disposable).toLowerCase() === "true") {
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
            emailRedirectTo:
              getAuthRedirectUrl() +
              (searchParams.get("redirectTo")
                ? `?redirectTo=${encodeURIComponent(searchParams.get("redirectTo")!)}`
                : ""),
            data: {
              first_name: firstName.trim(),
              last_name: lastName.trim(),
              full_name: `${firstName.trim()} ${lastName.trim()}`.trim(),
            },
          },
        });

        if (error) {
          throw error;
        }

        haptics.success();
        toast({
          title: "Check your email",
          description:
            "We've sent you a verification link. Please check your inbox and click the link to verify your account.",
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
          const redirectTo = searchParams.get("redirectTo");
          if (redirectTo) {
            navigate(redirectTo);
          } else {
            navigate("/explore");
          }
        }
      }
    } catch (error: any) {
      // Only set verification error for actual verification issues, not login failures
      if (
        error.message &&
        (error.message.includes("Email not confirmed") ||
          error.message.includes("Email not verified") ||
          error.message.includes("verification") ||
          error.message.includes("confirm"))
      ) {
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
        <div className="dark min-h-screen w-full ambient-bg lg:grid lg:grid-cols-2">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
            className="flex min-h-screen flex-col items-center justify-center px-6 py-16"
          >
            <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center">
              <Loader size="lg" className="mx-auto mb-4 text-white" />
              <h2 className="mb-2 text-lg font-semibold text-white">
                Verifying Email
              </h2>
              <p className="text-sm text-[var(--color-ash-gray)]">
                Please wait while we verify your email address...
              </p>
            </div>
          </motion.div>
          <BrandPanel />
        </div>
      </>
    );
  }

  // Show verification error state
  if (verificationError) {
    return (
      <>
        <AnnouncementBar config={config} page="auth" />
        <div className="dark min-h-screen w-full ambient-bg lg:grid lg:grid-cols-2">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
            className="flex min-h-screen flex-col items-center justify-center px-6 py-16"
          >
            <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--color-alarm-red)]/30 bg-[var(--color-alarm-red)]/10">
                <RefreshCw className="h-6 w-6 text-[var(--color-alarm-red)]" />
              </div>
              <h2 className="mb-2 text-lg font-semibold text-white">
                Verification Failed
              </h2>
              <p className="mb-6 text-sm text-[var(--color-ash-gray)]">
                {verificationError}
              </p>

              <div className="space-y-3">
                <Button
                  variant="liquidGlass"
                  onClick={handleResendVerification}
                  disabled={isLoading}
                  className={`${authButtonMotion} h-11 w-full disabled:opacity-40`}
                >
                  {isLoading ? "Sending..." : "Resend Verification Email"}
                </Button>

                <Button
                  variant="liquidGlassSecondary"
                  onClick={() => {
                    haptics.tap();
                    setVerificationError(null);
                    navigate("/auth");
                  }}
                  className={`${authButtonMotion} h-11 w-full`}
                >
                  Back to Sign In
                </Button>
              </div>
            </div>
          </motion.div>
          <BrandPanel />
        </div>
      </>
    );
  }

  return (
    <>
      <AnnouncementBar config={config} page="auth" />
      <div className="dark min-h-screen w-full ambient-bg lg:grid lg:grid-cols-2">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
          className="relative flex min-h-screen flex-col justify-between px-6 py-12 sm:px-10 lg:px-14 xl:px-20"
        >
          {/* Back Button - return to redirectTo (e.g. event page) when present, otherwise landing */}
          <button
            onClick={() => {
              haptics.tap();
              const redirectTo = searchParams.get("redirectTo");
              navigate(
                redirectTo && redirectTo.startsWith("/") ? redirectTo : "/",
              );
            }}
            className={`${authLinkMotion} absolute left-6 top-6 z-20 flex items-center gap-2 text-sm text-[var(--color-ash-gray)] hover:text-white sm:left-8 sm:top-8`}
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>

          <div className="mx-auto w-full max-w-sm my-auto">

            {/* Reset Email Sent State */}
            {resetEmailSent && (
              <div className="mb-6 rounded-md border border-[var(--color-pulse-green)]/25 bg-[var(--color-pulse-green)]/[0.06] p-4 text-center">
                <Mail className="mx-auto mb-2 h-7 w-7 text-[var(--color-pulse-green)]" />
                <h3 className="mb-1 text-sm font-medium text-white">
                  Reset email sent
                </h3>
                <p className="mb-3 text-xs text-[var(--color-ash-gray)]">
                  Check your email for password reset instructions
                </p>
                <Button
                  variant="liquidGlassSecondary"
                  onClick={() => {
                    haptics.tap();
                    setResetEmailSent(false);
                  }}
                  size="sm"
                  className={`${authButtonMotion} w-full`}
                >
                  Back to Sign In
                </Button>
              </div>
            )}

            {/* Header */}
            <div className="mb-8 text-center">
              <h1 className="font-gilroy text-2xl font-bold text-white sm:text-[1.75rem]">
                {authMode === "forgot-password"
                  ? "Forgot Password"
                  : isSignUp
                    ? "Create Account"
                    : "Sign In"}
              </h1>
              <p className="mt-1 text-sm text-[var(--color-ash-gray)]">
                {authMode === "forgot-password"
                  ? "Enter your email to receive a password reset link"
                  : isSignUp
                    ? "Create your account"
                    : "Sign in to your account"}
              </p>
            </div>

            {/* Email input - show for all modes except reset-password */}
            {authMode !== "reset-password" && (
              <div className="mb-4">
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-ash-gray)] z-10" />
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
                    className={`${inputFieldClass(isSignUp && isDisposableEmail === true)} pl-10 pr-10`}
                  />
                  {isSignUp && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 transform">
                      {isCheckingDisposable ? (
                        <Loader
                          size="sm"
                          className="text-[var(--color-ash-gray)]"
                        />
                      ) : isDisposableEmail === true ? (
                        <div
                          className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--color-alarm-red)]"
                          title={
                            disposableError ||
                            "Disposable emails are not allowed"
                          }
                        >
                          <div className="h-1.5 w-1.5 rounded-full bg-black"></div>
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
                {isSignUp && (
                  <div className="mt-1">
                    {isCheckingDisposable && (
                      <p className="text-xs text-[var(--color-ash-gray)]">
                        Checking email…
                      </p>
                    )}
                    {!isCheckingDisposable && isDisposableEmail === true && (
                      <p className="text-xs text-[var(--color-alarm-red)]">
                        {disposableError || "Disposable emails are not allowed"}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Sign-up specific fields */}
            {isSignUp && authMode === "password" && (
              <div className="mb-4 grid grid-cols-2 gap-3">
                <div>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-ash-gray)] z-10" />
                    <Input
                      type="text"
                      placeholder="First name"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className={`${inputFieldClass(Boolean(nameValidationErrors.firstName))} pl-10 pr-3`}
                    />
                  </div>
                  {nameValidationErrors.firstName && (
                    <p className="mt-1 text-xs text-[var(--color-alarm-red)]">
                      {nameValidationErrors.firstName}
                    </p>
                  )}
                </div>
                <div>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-ash-gray)] z-10" />
                    <Input
                      type="text"
                      placeholder="Last name"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className={`${inputFieldClass(Boolean(nameValidationErrors.lastName))} pl-10 pr-3`}
                    />
                  </div>
                  {nameValidationErrors.lastName && (
                    <p className="mt-1 text-xs text-[var(--color-alarm-red)]">
                      {nameValidationErrors.lastName}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Password input - only show for password mode */}
            {authMode === "password" && (
              <div className="mb-2 relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-ash-gray)] z-10" />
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
                  className={`${inputFieldClass()} pl-10 pr-10`}
                />
                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setShowPassword(!showPassword);
                  }}
                  className={`${authLinkMotion} absolute right-3 top-1/2 -translate-y-1/2 transform text-[var(--color-ash-gray)] hover:text-white z-10`}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            )}

            {/* Password Requirements - only show for signup */}
            {isSignUp &&
              authMode === "password" &&
              showPasswordRequirements && (
                <div className="mb-4 rounded-md border border-white/10 bg-white/[0.02] p-3">
                  <p className="mb-2 text-xs font-medium text-[var(--color-bone-white)]">
                    Password requirements
                  </p>
                  <div className="space-y-1.5">
                    {(() => {
                      const requirements = getPasswordRequirements(password);
                      return [
                        {
                          key: "length",
                          text: "At least 8 characters",
                          met: requirements.length,
                        },
                        {
                          key: "lowercase",
                          text: "One lowercase letter (a-z)",
                          met: requirements.lowercase,
                        },
                        {
                          key: "uppercase",
                          text: "One uppercase letter (A-Z)",
                          met: requirements.uppercase,
                        },
                        {
                          key: "number",
                          text: "One number (0-9)",
                          met: requirements.number,
                        },
                        {
                          key: "special",
                          text: "One special character (!@#$%^&*)",
                          met: requirements.special,
                        },
                      ].map((req) => (
                        <div
                          key={req.key}
                          className="flex items-center gap-2 text-xs"
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${req.met ? "bg-[var(--color-pulse-green)]" : "bg-white/20"}`}
                          ></span>
                          <span
                            className={
                              req.met
                                ? "text-[var(--color-pulse-green)]"
                                : "text-[var(--color-ash-gray)]"
                            }
                          >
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
                  className={`${authLinkMotion} text-xs text-[var(--color-ash-gray)] hover:text-white`}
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
                  className={`${authLinkMotion} text-xs text-[var(--color-sky-blue)] hover:text-[var(--color-iris-violet-glow)]`}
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
                  className={`${authLinkMotion} text-xs text-[var(--color-ash-gray)] hover:text-white`}
                >
                  {isSignUp ? (
                    <>
                      Already have an account?{" "}
                      <span className="font-semibold text-white">Sign in</span>
                    </>
                  ) : (
                    <>
                      Don't have an account?{" "}
                      <span className="font-semibold text-white">Sign up</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Reset Password Form */}
            {authMode === "reset-password" && (
              <div className="space-y-4">
                <div className="relative">
                  <Key className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-ash-gray)] z-10" />
                  <Input
                    type="text"
                    placeholder="Enter Verification Code"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className={`${inputFieldClass()} pl-10 pr-3`}
                  />
                </div>

                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-ash-gray)] z-10" />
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
                    className={`${inputFieldClass()} pl-10 pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setShowNewPassword(!showNewPassword);
                    }}
                    className={`${authLinkMotion} absolute right-3 top-1/2 -translate-y-1/2 transform text-[var(--color-ash-gray)] hover:text-white z-10`}
                  >
                    {showNewPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Password Requirements for Reset Flow */}
                {showPasswordRequirements && (
                  <div className="rounded-md border border-white/10 bg-white/[0.02] p-3">
                    <p className="mb-2 text-xs font-medium text-[var(--color-bone-white)]">
                      Password requirements
                    </p>
                    <div className="space-y-1.5">
                      {(() => {
                        const requirements =
                          getPasswordRequirements(newPassword);
                        return [
                          {
                            key: "length",
                            text: "At least 8 characters",
                            met: requirements.length,
                          },
                          {
                            key: "lowercase",
                            text: "One lowercase letter (a-z)",
                            met: requirements.lowercase,
                          },
                          {
                            key: "uppercase",
                            text: "One uppercase letter (A-Z)",
                            met: requirements.uppercase,
                          },
                          {
                            key: "number",
                            text: "One number (0-9)",
                            met: requirements.number,
                          },
                          {
                            key: "special",
                            text: "One special character (!@#$%^&*)",
                            met: requirements.special,
                          },
                        ].map((req) => (
                          <div
                            key={req.key}
                            className="flex items-center gap-2 text-xs"
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${req.met ? "bg-[var(--color-pulse-green)]" : "bg-white/20"}`}
                            ></span>
                            <span
                              className={
                                req.met
                                  ? "text-[var(--color-pulse-green)]"
                                  : "text-[var(--color-ash-gray)]"
                              }
                            >
                              {req.text}
                            </span>
                          </div>
                        ));
                      })()}
                    </div>
                  </div>
                )}

                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-ash-gray)] z-10" />
                  <Input
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Confirm New Password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className={`${inputFieldClass()} pl-10 pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setShowConfirmPassword(!showConfirmPassword);
                    }}
                    className={`${authLinkMotion} absolute right-3 top-1/2 -translate-y-1/2 transform text-[var(--color-ash-gray)] hover:text-white z-10`}
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>

                <Button
                  variant="liquidGlass"
                  onClick={handleResetPassword}
                  disabled={
                    isLoading || !newPassword || !confirmPassword || !otpCode
                  }
                  className={`${authButtonMotion} h-11 w-full disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  {isLoading ? (
                    <Loader className="mr-2 h-4 w-4 animate-spin" />
                  ) : null}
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
                  className={`${authLinkMotion} text-xs text-[var(--color-ash-gray)] hover:text-white`}
                >
                  Back to Sign In
                </button>
                <div className="mt-2">
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    disabled={isLoading}
                    className={`${authLinkMotion} text-xs text-[var(--color-sky-blue)] hover:text-[var(--color-iris-violet-glow)]`}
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
                  variant="liquidGlass"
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
                    (isSignUp &&
                      authMode === "password" &&
                      isDisposableEmail === true) ||
                    (isSignUp &&
                      authMode === "password" &&
                      (!firstName.trim() ||
                        !lastName.trim() ||
                        firstName.trim().length < 1 ||
                        lastName.trim().length < 1))
                  }
                  className={`${authButtonMotion} h-11 w-full disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  {isLoading
                    ? "Loading..."
                    : authMode === "password"
                      ? isSignUp
                        ? "Sign Up"
                        : "Sign In"
                      : authMode === "forgot-password"
                        ? "Send Reset Link"
                        : "Continue"}
                </Button>
              </div>
            )}

            {/* Divider */}
            {authMode === "password" && !resetEmailSent && !isSignUp && (
              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-white/10"></div>
                <span className="text-xs text-[var(--color-ash-gray)]">or</span>
                <div className="h-px flex-1 bg-white/10"></div>
              </div>
            )}

            {/* Google Sign In Button */}
            {authMode === "password" && !resetEmailSent && (
              <>
                <Button
                  onClick={handleGoogleSignIn}
                  disabled={isLoading}
                  variant="liquidGlassSecondary"
                  className={`${authButtonMotion} h-11 w-full disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  Continue with Google
                </Button>
              </>
            )}
          </div>

          {/* Terms and Privacy Policy Links */}
          <div className="text-center text-[11px] text-[var(--color-ash-gray)] leading-relaxed select-none mt-auto pt-6">
            By continuing, you agree to our{" "}
            <a
              href="/terms"
              target="_blank"
              rel="noreferrer"
              className="text-white hover:underline transition-colors font-medium"
            >
              Terms
            </a>{" "}
            and{" "}
            <a
              href="/privacy"
              target="_blank"
              rel="noreferrer"
              className="text-white hover:underline transition-colors font-medium"
            >
              Privacy
            </a>
            .
          </div>
        </motion.div>
        <BrandPanel />
      </div>
    </>
  );
};

export default Auth;
