import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/components/ui/use-toast";
import { Loader } from "@/components/ui/loader";
import { useHaptics } from "@/hooks/useHaptics";
import {
  User,
  Phone,
  ArrowRight,
  ArrowLeft,
  Check,
  Music,
  Palette,
  Briefcase,
  GraduationCap,
  Baby,
  Utensils,
  Gamepad2,
  Sparkles,
  Users,
  Trophy,
  Cpu,
  Plane,
} from "lucide-react";
import { saveUserInterests } from "@/utils/userInterests";
import {
  getOnboardingState,
  recordConsents,
  markOnboarded,
  MIN_INTERESTS,
  type ConsentType,
  type OnboardingStep,
} from "@/utils/onboarding";
import {
  connectSpotify,
  disconnectSpotify,
  syncSpotify,
} from "@/utils/spotify";

const STEPS: Exclude<OnboardingStep, "done">[] = [
  "name",
  "phone",
  "interests",
  "consent",
];

const CATEGORIES = [
  { name: "Arts and Culture", icon: Palette },
  { name: "Business", icon: Briefcase },
  { name: "Education", icon: GraduationCap },
  { name: "Entertainment", icon: Music },
  { name: "Family and Kids", icon: Baby },
  { name: "Food and Drink", icon: Utensils },
  { name: "Hobbies and Interest", icon: Gamepad2 },
  { name: "Lifestyle and Fashion", icon: Sparkles },
  { name: "Social Gatherings", icon: Users },
  { name: "Sports and Recreation", icon: Trophy },
  { name: "Technology", icon: Cpu },
  { name: "Travel", icon: Plane },
];

const inputFieldClass =
  "h-11 w-full rounded-[12px] border border-white/14 bg-white/[0.08] text-sm text-white placeholder:text-white/35 backdrop-blur-[12px] shadow-sm";

// Permissive E.164-ish check: optional +, leading non-zero, 8–15 digits total.
const isValidPhone = (raw: string) => /^\+?[1-9]\d{7,14}$/.test(raw.replace(/[\s()-]/g, ""));

const Onboarding = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const haptics = useHaptics();

  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [stepIndex, setStepIndex] = useState(0);
  const [saving, setSaving] = useState(false);

  // Step data
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [spotifyConnected, setSpotifyConnected] = useState(false);
  const [spotifyBusy, setSpotifyBusy] = useState(false);
  const [consents, setConsents] = useState<Record<ConsentType, boolean>>({
    terms: false,
    privacy: false,
    marketing: false,
    data_processing: false,
  });

  const redirectTo = (location.state as { from?: { pathname?: string } })?.from
    ?.pathname;
  const finishTarget =
    redirectTo && redirectTo.startsWith("/") && redirectTo !== "/onboarding"
      ? redirectTo
      : "/explore";

  // Load session + existing data, resume at the derived step.
  useEffect(() => {
    const init = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) {
        navigate("/auth", { replace: true });
        return;
      }
      setUserId(user.id);

      const state = await getOnboardingState(user.id);
      if (state.isOnboarded) {
        navigate(finishTarget, { replace: true });
        return;
      }

      // Prefill name from profile, falling back to OAuth metadata (Google).
      const { data: profile } = await (supabase as any)
        .from("profiles")
        .select("full_name, phone, spotify_connected_at")
        .eq("id", user.id)
        .maybeSingle();
      setSpotifyConnected(Boolean(profile?.spotify_connected_at));

      const meta = user.user_metadata ?? {};
      const profileName = profile?.full_name ?? "";
      const seededFull =
        (profileName && profileName !== user.email ? profileName : "") ||
        (meta.full_name as string) ||
        (meta.name as string) ||
        "";
      const first =
        (meta.given_name as string) || seededFull.split(" ")[0] || "";
      const last =
        (meta.family_name as string) ||
        seededFull.split(" ").slice(1).join(" ") ||
        "";
      setFirstName(first);
      setLastName(last);
      const existingPhone = profile?.phone ?? "";
      if (existingPhone) setPhone(existingPhone);

      // Load any interests already chosen.
      const { data: existing } = await (supabase as any)
        .from("user_interests")
        .select("interest_value")
        .eq("user_id", user.id)
        .eq("interest_type", "preference");
      if (existing) setInterests(existing.map((r: any) => r.interest_value));

      const idx = STEPS.indexOf(state.nextStep as (typeof STEPS)[number]);
      setStepIndex(idx >= 0 ? idx : 0);
      setLoading(false);
    };
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const step = STEPS[stepIndex];
  const progress = useMemo(
    () => ((stepIndex + 1) / STEPS.length) * 100,
    [stepIndex],
  );

  const goNext = () => setStepIndex((i) => Math.min(i + 1, STEPS.length - 1));
  const goBack = () => setStepIndex((i) => Math.max(i - 1, 0));

  // ── Step submit handlers ──────────────────────────────────────────────────
  const submitName = async () => {
    if (!userId) return;
    const full = `${firstName.trim()} ${lastName.trim()}`.trim();
    if (!firstName.trim() || !lastName.trim()) {
      toast({ title: "Please enter your first and last name.", variant: "destructive" });
      return;
    }
    setSaving(true);
    const { error } = await (supabase as any)
      .from("profiles")
      .update({ full_name: full })
      .eq("id", userId);
    setSaving(false);
    if (error) {
      haptics.error();
      toast({ title: "Couldn't save your name", description: error.message, variant: "destructive" });
      return;
    }
    haptics.success();
    goNext();
  };

  const submitPhone = async () => {
    if (!userId) return;
    const normalized = phone.replace(/[\s()-]/g, "");
    if (!isValidPhone(normalized)) {
      toast({ title: "Enter a valid phone number", description: "Include your country code, e.g. +919876543210.", variant: "destructive" });
      return;
    }
    setSaving(true);
    const { error } = await (supabase as any)
      .from("profiles")
      .update({ phone: normalized })
      .eq("id", userId);
    setSaving(false);
    if (error) {
      haptics.error();
      toast({ title: "Couldn't save your phone", description: error.message, variant: "destructive" });
      return;
    }
    haptics.success();
    goNext();
  };

  const submitInterests = async () => {
    if (!userId) return;
    if (interests.length < MIN_INTERESTS) {
      toast({ title: `Pick at least ${MIN_INTERESTS} interests`, description: "This helps us recommend the right events.", variant: "destructive" });
      return;
    }
    setSaving(true);
    const { success, error } = await saveUserInterests(userId, interests);
    setSaving(false);
    if (!success) {
      haptics.error();
      toast({ title: "Couldn't save interests", description: error || "Please try again.", variant: "destructive" });
      return;
    }
    haptics.success();
    goNext();
  };

  const submitConsent = async () => {
    if (!userId) return;
    if (!consents.terms || !consents.privacy) {
      toast({ title: "Please accept the required terms", description: "Terms and Privacy Policy are required to continue.", variant: "destructive" });
      return;
    }
    setSaving(true);
    const res = await recordConsents(consents);
    if (!res.ok) {
      setSaving(false);
      haptics.error();
      toast({ title: "Couldn't record your consent", description: res.error || "Please try again.", variant: "destructive" });
      return;
    }
    // Deferred data use: only now do we act on the Spotify connection made in
    // step 3. Granted -> fetch & store listening signal; declined -> discard the
    // token so nothing is processed. Best-effort: a fetch hiccup shouldn't trap
    // the user at the wall (tokens persist; it can be re-synced from settings).
    if (spotifyConnected) {
      if (consents.data_processing) {
        await syncSpotify();
      } else {
        await disconnectSpotify();
        setSpotifyConnected(false);
      }
    }

    const done = await markOnboarded(userId);
    setSaving(false);
    if (!done.ok) {
      haptics.error();
      toast({ title: "Almost there", description: done.error || "Couldn't finish onboarding. Please try again.", variant: "destructive" });
      return;
    }
    haptics.success();
    toast({ title: "Welcome to Nexus!", variant: "success" });
    navigate(finishTarget, { replace: true });
  };

  const toggleInterest = (name: string) => {
    haptics.selection();
    setInterests((prev) =>
      prev.includes(name) ? prev.filter((c) => c !== name) : [...prev, name],
    );
  };

  const handleSpotifyConnect = async () => {
    haptics.tap();
    setSpotifyBusy(true);
    const { error } = await connectSpotify();
    // On success the browser redirects to Spotify; we only land here on failure.
    if (error) {
      setSpotifyBusy(false);
      haptics.error();
      toast({ title: "Couldn't connect Spotify", description: error, variant: "destructive" });
    }
  };

  const handleSpotifyDisconnect = async () => {
    haptics.tap();
    const res = await disconnectSpotify();
    if (res.ok) {
      setSpotifyConnected(false);
      toast({ title: "Spotify disconnected" });
    } else {
      haptics.error();
      toast({ title: "Couldn't disconnect", description: res.error, variant: "destructive" });
    }
  };

  if (loading) {
    return (
      <div className="dark min-h-screen w-full ambient-bg flex items-center justify-center">
        <Loader size="lg" className="text-white" />
      </div>
    );
  }

  return (
    <div className="dark min-h-screen w-full ambient-bg">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
        className="mx-auto flex min-h-screen w-full max-w-xl flex-col px-6 py-16"
      >
        {/* Progress */}
        <div className="mb-8">
          <div className="mb-2 flex items-center justify-between text-xs text-[var(--color-ash-gray)]">
            <span>
              Step {stepIndex + 1} of {STEPS.length}
            </span>
            {stepIndex > 0 && (
              <button
                onClick={() => {
                  haptics.tap();
                  goBack();
                }}
                className="flex items-center gap-1 hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
            )}
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
            <motion.div
              className="h-full bg-white"
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
            />
          </div>
        </div>

        {/* ── Name ── */}
        {step === "name" && (
          <div className="my-auto">
            <h1 className="font-gilroy text-2xl font-bold text-white">What's your name?</h1>
            <p className="mt-1 mb-6 text-sm text-[var(--color-ash-gray)]">
              This is how you'll appear on tickets and to hosts.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-ash-gray)]" />
                <Input
                  placeholder="First name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className={`${inputFieldClass} pl-10`}
                />
              </div>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-ash-gray)]" />
                <Input
                  placeholder="Last name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className={`${inputFieldClass} pl-10`}
                />
              </div>
            </div>
            <Button
              variant="liquidGlass"
              onClick={submitName}
              disabled={saving || !firstName.trim() || !lastName.trim()}
              className="mt-6 h-11 w-full disabled:opacity-40"
            >
              {saving ? <Loader size="sm" className="text-white" /> : <>Continue <ArrowRight className="ml-2 h-4 w-4" /></>}
            </Button>
          </div>
        )}

        {/* ── Phone ── */}
        {step === "phone" && (
          <div className="my-auto">
            <h1 className="font-gilroy text-2xl font-bold text-white">Your phone number</h1>
            <p className="mt-1 mb-6 text-sm text-[var(--color-ash-gray)]">
              Used for important event updates. Include your country code.
            </p>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-ash-gray)]" />
              <Input
                type="tel"
                placeholder="+91 98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={`${inputFieldClass} pl-10`}
              />
            </div>
            <Button
              variant="liquidGlass"
              onClick={submitPhone}
              disabled={saving || !phone.trim()}
              className="mt-6 h-11 w-full disabled:opacity-40"
            >
              {saving ? <Loader size="sm" className="text-white" /> : <>Continue <ArrowRight className="ml-2 h-4 w-4" /></>}
            </Button>
          </div>
        )}

        {/* ── Interests + Spotify ── */}
        {step === "interests" && (
          <div className="my-auto">
            <h1 className="font-gilroy text-2xl font-bold text-white">What are you into?</h1>
            <p className="mt-1 mb-6 text-sm text-[var(--color-ash-gray)]">
              Pick at least {MIN_INTERESTS} — we'll tailor events to you.
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {CATEGORIES.map((c) => {
                const selected = interests.includes(c.name);
                const Icon = c.icon;
                return (
                  <button
                    key={c.name}
                    onClick={() => toggleInterest(c.name)}
                    className={`rounded-xl border p-3 text-center transition-all duration-150 active:scale-[0.98] ${
                      selected
                        ? "border-white/60 bg-white/[0.14] text-white"
                        : "border-white/12 bg-white/[0.05] text-[var(--color-ash-gray)] hover:border-white/25"
                    }`}
                  >
                    <div className="mx-auto mb-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/10">
                      {selected ? <Check className="h-4 w-4 text-white" /> : <Icon className="h-4 w-4" />}
                    </div>
                    <span className="text-xs font-medium">{c.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Spotify — optional. Connects here; listening data is fetched only
                after the data-processing consent on the next screen. */}
            {spotifyConnected ? (
              <div className="mt-4 flex w-full items-center justify-between rounded-xl border border-[var(--color-pulse-green)]/30 bg-[var(--color-pulse-green)]/[0.06] p-3 text-sm text-white">
                <span className="flex items-center gap-2">
                  <Music className="h-4 w-4 text-[var(--color-pulse-green)]" /> Spotify connected
                </span>
                <button
                  onClick={handleSpotifyDisconnect}
                  className="text-xs text-[var(--color-ash-gray)] hover:text-white"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <button
                onClick={handleSpotifyConnect}
                disabled={spotifyBusy}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.05] p-3 text-sm text-[var(--color-ash-gray)] hover:border-white/25 disabled:opacity-50"
              >
                <Music className="h-4 w-4" />
                {spotifyBusy ? "Opening Spotify…" : "Connect Spotify"}
                <span className="ml-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px]">Optional</span>
              </button>
            )}
            <p className="mt-2 text-center text-[11px] text-[var(--color-ash-gray)]">
              We only use your Spotify data if you allow it on the next screen.
            </p>

            <Button
              variant="liquidGlass"
              onClick={submitInterests}
              disabled={saving || interests.length < MIN_INTERESTS}
              className="mt-6 h-11 w-full disabled:opacity-40"
            >
              {saving ? (
                <Loader size="sm" className="text-white" />
              ) : (
                <>
                  Continue ({interests.length}/{MIN_INTERESTS})
                  <ArrowRight className="ml-2 h-4 w-4" />
                </>
              )}
            </Button>
          </div>
        )}

        {/* ── Consent ── */}
        {step === "consent" && (
          <div className="my-auto">
            <h1 className="font-gilroy text-2xl font-bold text-white">A few agreements</h1>
            <p className="mt-1 mb-6 text-sm text-[var(--color-ash-gray)]">
              Please review and accept to start using Nexus.
            </p>
            <div className="space-y-3">
              <ConsentRow
                checked={consents.terms}
                onChange={(v) => setConsents((c) => ({ ...c, terms: v }))}
                required
              >
                I agree to the{" "}
                <a href="/terms" target="_blank" rel="noreferrer" className="text-white underline">
                  Terms &amp; Conditions
                </a>
                .
              </ConsentRow>
              <ConsentRow
                checked={consents.privacy}
                onChange={(v) => setConsents((c) => ({ ...c, privacy: v }))}
                required
              >
                I have read the{" "}
                <a href="/privacy" target="_blank" rel="noreferrer" className="text-white underline">
                  Privacy Policy
                </a>
                .
              </ConsentRow>
              <ConsentRow
                checked={consents.data_processing}
                onChange={(v) => setConsents((c) => ({ ...c, data_processing: v }))}
              >
                Use my interests and connected data (e.g. Spotify) to personalize
                recommendations and improve Nexus.
              </ConsentRow>
              <ConsentRow
                checked={consents.marketing}
                onChange={(v) => setConsents((c) => ({ ...c, marketing: v }))}
              >
                Send me occasional promotional emails about events and features.
              </ConsentRow>
            </div>

            <Button
              variant="liquidGlass"
              onClick={submitConsent}
              disabled={saving || !consents.terms || !consents.privacy}
              className="mt-6 h-11 w-full disabled:opacity-40"
            >
              {saving ? <Loader size="sm" className="text-white" /> : "Accept & continue"}
            </Button>
            <p className="mt-3 text-center text-[11px] text-[var(--color-ash-gray)]">
              Terms &amp; Privacy are required. You can change optional choices later in settings.
            </p>
          </div>
        )}
      </motion.div>
    </div>
  );
};

const ConsentRow = ({
  checked,
  onChange,
  required,
  children,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  required?: boolean;
  children: React.ReactNode;
}) => (
  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/12 bg-white/[0.05] p-3.5">
    <Checkbox
      checked={checked}
      onCheckedChange={(v) => onChange(v === true)}
      className="mt-0.5 border-white/30 data-[state=checked]:bg-white data-[state=checked]:text-black"
    />
    <span className="text-sm leading-relaxed text-[var(--color-bone-white)]">
      {children}
      {required && <span className="ml-1 text-[var(--color-alarm-red)]">*</span>}
    </span>
  </label>
);

export default Onboarding;
