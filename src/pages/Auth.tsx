import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/components/ui/use-toast";
import { ArrowLeft, Mail, Lock, Eye, EyeOff, KeyRound } from "lucide-react";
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

const RESEND_COOLDOWN = 30; // seconds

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
      <div className="nexus-auth-grain absolute inset-0" aria-hidden="true" />
      <div
        className="absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.7)_0%,rgba(0,0,0,0.18)_32%,transparent_56%)]"
        aria-hidden="true"
      />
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

type Screen = "email" | "otp" | "password" | "forgot-password";

const Auth = () => {
  const [screen, setScreen] = useState<Screen>("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [resetSent, setResetSent] = useState(false);

  const [isCheckingDisposable, setIsCheckingDisposable] = useState(false);
  const [isDisposableEmail, setIsDisposableEmail] = useState<boolean | null>(null);
  const [disposableError, setDisposableError] = useState<string | null>(null);

  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const haptics = useHaptics();
  const { config } = useAnnouncementBar();
  const resendTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const redirectParam = searchParams.get("redirectTo");
  const afterAuth = () => {
    // The OnboardingGate sends not-yet-onboarded users to /onboarding, so we
    // simply head to the intended destination (or explore).
    navigate(redirectParam && redirectParam.startsWith("/") ? redirectParam : "/explore");
  };

  useEffect(() => {
    logAuthConfig();
    // Surface OAuth errors passed back on the URL.
    const error = searchParams.get("error");
    const errorDescription = searchParams.get("error_description");
    if (error) {
      haptics.error();
      toast({
        title: "Sign-in failed",
        description: errorDescription || error,
        variant: "destructive",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => {
    if (resendTimer.current) clearInterval(resendTimer.current);
  }, []);

  const startResendCooldown = () => {
    setResendIn(RESEND_COOLDOWN);
    if (resendTimer.current) clearInterval(resendTimer.current);
    resendTimer.current = setInterval(() => {
      setResendIn((s) => {
        if (s <= 1 && resendTimer.current) {
          clearInterval(resendTimer.current);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
  };

  const fetchWithTimeout = async (url: string, timeoutMs = 4000) => {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { signal: controller.signal });
    } finally {
      clearTimeout(id);
    }
  };

  // Returns true if the email is safe to use (not disposable). Fails open.
  const isEmailAllowed = async (value: string): Promise<boolean> => {
    const trimmed = value.trim();
    if (!trimmed) return false;
    try {
      setIsCheckingDisposable(true);
      const res = await fetchWithTimeout(
        `https://disposable.debounce.io/?email=${encodeURIComponent(trimmed)}`,
      );
      if (res.ok) {
        const j: { disposable?: string } = await res.json();
        const disposable = String(j.disposable || "").toLowerCase() === "true";
        setIsDisposableEmail(disposable);
        if (disposable) {
          setDisposableError("Disposable emails are not allowed");
          return false;
        }
      }
      return true;
    } catch {
      return true; // fail open
    } finally {
      setIsCheckingDisposable(false);
    }
  };

  // ── OTP ──────────────────────────────────────────────────────────────────
  const sendOtp = async () => {
    haptics.medium();
    if (!email.trim()) {
      toast({ title: "Email required", description: "Enter your email to receive a code.", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    setDisposableError(null);
    setIsDisposableEmail(null);
    try {
      const allowed = await isEmailAllowed(email);
      if (!allowed) {
        toast({ title: "Disposable email detected", description: "Please use a permanent email address.", variant: "destructive" });
        return;
      }
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { shouldCreateUser: true },
      });
      if (error) throw error;
      haptics.success();
      setScreen("otp");
      startResendCooldown();
      toast({ title: "Code sent", description: `We emailed a 6-digit code to ${email.trim()}.` });
    } catch (error: any) {
      haptics.error();
      toast({ title: "Couldn't send code", description: error.message, variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const verifyOtp = async () => {
    haptics.tap();
    const code = otpCode.trim();
    if (!/^\d{6}$/.test(code)) {
      toast({ title: "Enter the 6-digit code", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: code,
        type: "email",
      });
      if (error) throw error;
      if (data.session) {
        haptics.success();
        afterAuth();
      }
    } catch (error: any) {
      haptics.error();
      toast({ title: "Invalid or expired code", description: error.message, variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  // ── Password (legacy sign-in only) ─────────────────────────────────────────
  const signInWithPassword = async () => {
    haptics.medium();
    if (!email.trim() || !password) return;
    setIsLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      if (data.session) {
        haptics.success();
        afterAuth();
      }
    } catch (error: any) {
      haptics.error();
      toast({ title: "Sign-in failed", description: error.message, variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const sendReset = async () => {
    haptics.tap();
    if (!email.trim()) {
      toast({ title: "Email required", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    try {
      await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
    } catch {
      // Always show success (don't reveal whether the email exists).
    } finally {
      setResetSent(true);
      setIsLoading(false);
      haptics.success();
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
            (redirectParam ? `?redirectTo=${encodeURIComponent(redirectParam)}` : ""),
          queryParams: { access_type: "offline", prompt: "consent" },
        },
      });
      if (error) throw error;
    } catch (error: any) {
      haptics.error();
      toast({ title: "Google sign-in failed", description: error.message, variant: "destructive" });
      setIsLoading(false);
    }
  };

  const goBackToEmail = () => {
    haptics.tap();
    setScreen("email");
    setOtpCode("");
    setPassword("");
    setResetSent(false);
  };

  const headerText = () => {
    switch (screen) {
      case "otp":
        return { title: "Enter your code", sub: `We sent a 6-digit code to ${email.trim()}` };
      case "password":
        return { title: "Sign in", sub: "Enter your password to continue" };
      case "forgot-password":
        return { title: "Forgot password", sub: "We'll email you a reset link" };
      default:
        return { title: "Welcome to Nexus", sub: "Sign in or create your account" };
    }
  };
  const { title, sub } = headerText();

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
          <button
            onClick={() => {
              if (screen !== "email") {
                goBackToEmail();
              } else {
                haptics.tap();
                navigate(redirectParam && redirectParam.startsWith("/") ? redirectParam : "/");
              }
            }}
            className={`${authLinkMotion} absolute left-6 top-6 z-20 flex items-center gap-2 text-sm text-[var(--color-ash-gray)] hover:text-white sm:left-8 sm:top-8`}
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>

          <div className="mx-auto my-auto w-full max-w-sm">
            <div className="mb-8 text-center">
              <h1 className="font-gilroy text-2xl font-bold text-white sm:text-[1.75rem]">{title}</h1>
              <p className="mt-1 text-sm text-[var(--color-ash-gray)]">{sub}</p>
            </div>

            {/* ── Email screen (OTP-first) ── */}
            {screen === "email" && (
              <>
                <div className="mb-4">
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[var(--color-ash-gray)]" />
                    <Input
                      type="email"
                      placeholder="you@email.com"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setIsDisposableEmail(null);
                        setDisposableError(null);
                      }}
                      className={`${inputFieldClass(isDisposableEmail === true)} pl-10 pr-10`}
                    />
                    {isCheckingDisposable && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        <Loader size="sm" className="text-[var(--color-ash-gray)]" />
                      </div>
                    )}
                  </div>
                  {disposableError && (
                    <p className="mt-1 text-xs text-[var(--color-alarm-red)]">{disposableError}</p>
                  )}
                </div>

                <Button
                  variant="liquidGlass"
                  onClick={sendOtp}
                  disabled={isLoading || !email.trim()}
                  className={`${authButtonMotion} h-11 w-full disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  {isLoading ? "Sending..." : "Email me a code"}
                </Button>

                <div className="my-5 flex items-center gap-3">
                  <div className="h-px flex-1 bg-white/10" />
                  <span className="text-xs text-[var(--color-ash-gray)]">or</span>
                  <div className="h-px flex-1 bg-white/10" />
                </div>

                <Button
                  onClick={handleGoogleSignIn}
                  disabled={isLoading}
                  variant="liquidGlassSecondary"
                  className={`${authButtonMotion} h-11 w-full disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  <svg className="mr-3 h-5 w-5" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                  Continue with Google
                </Button>

                <div className="mt-5 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setScreen("password");
                    }}
                    className={`${authLinkMotion} text-xs text-[var(--color-ash-gray)] hover:text-white`}
                  >
                    Sign in with password instead
                  </button>
                </div>
              </>
            )}

            {/* ── OTP screen ── */}
            {screen === "otp" && (
              <>
                <div className="relative mb-4">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[var(--color-ash-gray)]" />
                  <Input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="123456"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                    className={`${inputFieldClass()} pl-10 text-center text-lg tracking-[0.5em]`}
                  />
                </div>
                <Button
                  variant="liquidGlass"
                  onClick={verifyOtp}
                  disabled={isLoading || otpCode.length !== 6}
                  className={`${authButtonMotion} h-11 w-full disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  {isLoading ? "Verifying..." : "Verify & continue"}
                </Button>
                <div className="mt-4 text-center">
                  <button
                    type="button"
                    disabled={resendIn > 0 || isLoading}
                    onClick={sendOtp}
                    className={`${authLinkMotion} text-xs text-[var(--color-sky-blue)] hover:text-[var(--color-iris-violet-glow)] disabled:text-[var(--color-ash-gray)] disabled:opacity-60`}
                  >
                    {resendIn > 0 ? `Resend code in ${resendIn}s` : "Resend code"}
                  </button>
                </div>
              </>
            )}

            {/* ── Password screen (legacy sign-in) ── */}
            {screen === "password" && (
              <>
                <div className="mb-4">
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[var(--color-ash-gray)]" />
                    <Input
                      type="email"
                      placeholder="you@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={`${inputFieldClass()} pl-10`}
                    />
                  </div>
                </div>
                <div className="relative mb-2">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[var(--color-ash-gray)]" />
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={`${inputFieldClass()} pl-10 pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setShowPassword(!showPassword);
                    }}
                    className={`${authLinkMotion} absolute right-3 top-1/2 z-10 -translate-y-1/2 text-[var(--color-ash-gray)] hover:text-white`}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <div className="mb-3 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setResetSent(false);
                      setScreen("forgot-password");
                    }}
                    className={`${authLinkMotion} text-xs text-[var(--color-sky-blue)] hover:text-[var(--color-iris-violet-glow)]`}
                  >
                    Forgot your password?
                  </button>
                </div>
                <Button
                  variant="liquidGlass"
                  onClick={signInWithPassword}
                  disabled={isLoading || !email.trim() || !password}
                  className={`${authButtonMotion} h-11 w-full disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  {isLoading ? "Signing in..." : "Sign in"}
                </Button>
                <div className="mt-5 text-center">
                  <button
                    type="button"
                    onClick={goBackToEmail}
                    className={`${authLinkMotion} text-xs text-[var(--color-ash-gray)] hover:text-white`}
                  >
                    Use a one-time code instead
                  </button>
                </div>
              </>
            )}

            {/* ── Forgot password ── */}
            {screen === "forgot-password" && (
              <>
                {resetSent ? (
                  <div className="rounded-md border border-[var(--color-pulse-green)]/25 bg-[var(--color-pulse-green)]/[0.06] p-4 text-center">
                    <Mail className="mx-auto mb-2 h-7 w-7 text-[var(--color-pulse-green)]" />
                    <p className="mb-3 text-xs text-[var(--color-ash-gray)]">
                      If an account exists for that email, a reset link is on its way.
                    </p>
                    <Button
                      variant="liquidGlassSecondary"
                      size="sm"
                      onClick={() => {
                        haptics.tap();
                        setScreen("password");
                      }}
                      className={`${authButtonMotion} w-full`}
                    >
                      Back to sign in
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="mb-4 relative">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[var(--color-ash-gray)]" />
                      <Input
                        type="email"
                        placeholder="you@email.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className={`${inputFieldClass()} pl-10`}
                      />
                    </div>
                    <Button
                      variant="liquidGlass"
                      onClick={sendReset}
                      disabled={isLoading || !email.trim()}
                      className={`${authButtonMotion} h-11 w-full disabled:cursor-not-allowed disabled:opacity-40`}
                    >
                      {isLoading ? "Sending..." : "Send reset link"}
                    </Button>
                    <div className="mt-4 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          haptics.tap();
                          setScreen("password");
                        }}
                        className={`${authLinkMotion} text-xs text-[var(--color-ash-gray)] hover:text-white`}
                      >
                        Back to sign in
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </div>

          <div className="mt-auto select-none pt-6 text-center text-[11px] leading-relaxed text-[var(--color-ash-gray)]">
            By continuing, you agree to our{" "}
            <a href="/terms" target="_blank" rel="noreferrer" className="font-medium text-white transition-colors hover:underline">
              Terms
            </a>{" "}
            and{" "}
            <a href="/privacy" target="_blank" rel="noreferrer" className="font-medium text-white transition-colors hover:underline">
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
