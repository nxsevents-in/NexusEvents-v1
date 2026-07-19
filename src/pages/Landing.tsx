import { lazy, Suspense, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  QrCode,
  ShieldCheck,
  TicketCheck,
  Smartphone,
} from "lucide-react";
import { AnnouncementBar } from "@/components/AnnouncementBar";
import LandingFooter from "@/components/LandingFooter";
import QRCodeComponent from "@/components/QRCode";
import { useAnnouncementBar } from "@/hooks/useAnnouncementBar";
import { useHaptics } from "@/hooks/useHaptics";

const ledgerRows = [
  {
    attendee: "Aarav Mehta",
    state: "Checked in",
    detail: "QR scan verified at 7:42 PM",
    tone: "success",
  },
  {
    attendee: "Nisha Rao",
    state: "Payment verified",
    detail: "UPI confirmation reviewed by host",
    tone: "info",
  },
  {
    attendee: "Dev Shah",
    state: "Ticket issued",
    detail: "Access link delivered to attendee",
    tone: "violet",
  },
];

const proofColumns = [
  { label: "Paid", value: "1,284", icon: CreditCard },
  { label: "Tickets issued", value: "1,271", icon: TicketCheck },
  { label: "Checked in", value: "918", icon: QrCode },
];

const trustPoints = [];

const operatingFlow = [
  {
    title: "Publish",
    body: "Capacity, visibility, ticket rules, and required attendee fields are set before launch.",
    icon: CalendarCheck,
    tagline: "Configure rules & launch",
  },
  {
    title: "Verify",
    body: "Payment review, ticket issuance, and host approvals live with the registration.",
    icon: BadgeCheck,
    tagline: "Approve attendee check-ins",
  },
  {
    title: "Admit",
    body: "QR validation keeps the door fast while preserving the record behind each decision.",
    icon: QrCode,
    tagline: "Fast QR code validation",
  },
  {
    title: "Reconcile",
    body: "Attendance, certificate eligibility, feedback, and revenue close out in one view.",
    icon: BarChart3,
    tagline: "Review stats & closing",
  },
];

const buttonMotion =
  "transition-[border-color,background-color,color,transform,opacity] duration-150 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] active:scale-[0.98]";

const GradientSectionBackground = lazy(
  () => import("@/components/ShaderGradientSectionBackground"),
);
const HeroWordScribble = lazy(() => import("@/components/HeroWordScribble"));

const GradientSectionFallback = () => (
  <div
    className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-black"
    aria-hidden="true"
  >
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_10%_24%,rgba(255,80,5,0.42),transparent_44%),radial-gradient(ellipse_at_72%_12%,rgba(219,186,149,0.22),transparent_42%),radial-gradient(ellipse_at_92%_72%,rgba(208,188,225,0.2),transparent_46%)]" />
    <div className="absolute inset-0 bg-black/72" />
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(255,80,5,0.24),transparent_36%),linear-gradient(180deg,rgba(0,0,0,0.36)_0%,rgba(0,0,0,0.88)_84%)]" />
  </div>
);

const ShaderBackground = ({ drift, theme = "orange" }: { drift: "left" | "right"; theme?: "orange" | "blue" }) => (
  <Suspense fallback={<GradientSectionFallback />}>
    <GradientSectionBackground drift={drift} theme={theme} />
  </Suspense>
);



const Landing = () => {
  const navigate = useNavigate();
  const { config } = useAnnouncementBar();
  const haptics = useHaptics();

  const goToExplore = () => {
    haptics.success();
    navigate("/explore");
  };

  const goToHosting = () => {
    haptics.success();
    navigate("/auth");
  };

  return (
    <main className="dark min-h-screen bg-background text-foreground text-white">
      <AnnouncementBar config={config} page="landing" />

      <section className="relative isolate min-h-[100svh] overflow-hidden border-b border-border bg-background">
        <img
          src="/assets/images/landing/discover-events-hero.png"
          alt=""
          aria-hidden="true"
          className="hero-image-responsive"
          draggable={false}
        />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(0,0,0,0.1)_0%,rgba(0,0,0,0.8)_60%,rgba(0,0,0,1)_100%)] sm:bg-[linear-gradient(90deg,rgba(0,0,0,1)_0%,rgba(0,0,0,0.96)_36%,rgba(0,0,0,0.40)_74%,rgba(0,0,0,0.70)_100%)]" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-[linear-gradient(0deg,var(--background)_0%,transparent_100%)]" />

        <div className="flex min-h-[100svh] items-end px-5 pb-14 pt-24 sm:px-8 sm:pb-16 lg:px-[clamp(2rem,8vw,9rem)] lg:pb-[8vh]">
          <div className="max-w-[44rem]">
            <img
              src="/assets/images/branding/logo.svg"
              alt="Nexus Events logo"
              className="mb-5 h-10 w-10 sm:h-12 sm:w-12"
              draggable={false}
            />
            <h1 className="max-w-[13ch] font-domaine text-[2.35rem] font-medium leading-[0.98] text-white sm:text-[3.75rem] lg:text-[4.35rem] xl:text-[4.75rem]">
              Discover{" "}
              <span className="relative isolate inline-block">
                <Suspense fallback={null}>
                  <HeroWordScribble />
                </Suspense>
                <span className="relative mix-blend-difference text-white">
                  events
                </span>
              </span>{" "}
              like never before.
            </h1>

            <p className="mt-5 max-w-[62ch] text-sm leading-6 text-[var(--color-bone-white)] sm:text-base sm:leading-7">
              Find the rooms, workshops, and nights worth showing up for.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button
                onClick={goToExplore}
                variant="liquidGlassSecondary"
                size="lg"
                className={`${buttonMotion} px-5 text-sm font-semibold !text-white`}
              >
                Explore events
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button
                onClick={goToHosting}
                variant="liquidGlass"
                size="lg"
                className={`${buttonMotion} px-4 text-sm font-semibold !text-white`}
              >
                Start hosting
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="relative isolate overflow-hidden border-b border-border bg-black px-5 pb-12 pt-10 sm:px-6 sm:pb-24 sm:pt-16 lg:px-8 lg:pb-32 lg:pt-20">
        <ShaderBackground drift="right" />
        <div className="relative z-10 mx-auto grid max-w-[1200px] gap-14 lg:grid-cols-[0.82fr_1.18fr] lg:items-start">
          <div className="max-w-xl">
            <p className="text-sm font-medium text-[var(--color-ash-gray)]">
              What hosts see
            </p>
            <h2 className="mt-5 font-gilroy text-4xl font-extrabold leading-[1.04] text-white sm:text-5xl">
              Every registration has a visible state.
            </h2>
            <p className="mt-6 text-base leading-7 text-[var(--color-ash-gray)] sm:text-lg sm:leading-8">
              A trustworthy event platform does not hide the operational layer.
            </p>
          </div>

          <div className="nexus-glass-panel rounded-2xl">
            <div className="nexus-glass-content flex items-center justify-between gap-4 border-b border-white/[0.12] px-5 py-4">
              <div>
                <p className="text-sm font-medium text-white">
                  Registration ledger
                </p>
                <p className="mt-1 text-sm text-[var(--color-ash-gray)]">
                  Live room state
                </p>
              </div>
              <div className="flex items-center gap-2 rounded-md border border-white/[0.16] bg-black/[0.24] px-3 py-1.5 text-sm text-[var(--color-bone-white)]">
                <span className="h-2 w-2 rounded-full bg-[var(--success)]" />
                Verified
              </div>
            </div>

            <div className="nexus-glass-content divide-y divide-white/10 hidden sm:block">
              {ledgerRows.map((row) => (
                <div
                  key={row.attendee}
                  className="grid gap-4 px-5 py-5 sm:grid-cols-[minmax(0,1fr)_150px_220px] sm:items-center"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-white/[0.12] bg-black/[0.18] text-sm font-semibold text-white">
                      {row.attendee.slice(0, 1)}
                    </div>
                    <div>
                      <p className="font-medium text-white">{row.attendee}</p>
                      <p className="mt-1 text-sm text-[var(--color-ash-gray)] sm:hidden">
                        {row.detail}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-sm font-medium text-[var(--color-bone-white)]">
                    <span
                      className={[
                        "h-2 w-2 rounded-full",
                        row.tone === "success" ? "bg-[var(--success)]" : "",
                        row.tone === "info" ? "bg-[var(--info)]" : "",
                        row.tone === "violet"
                          ? "bg-[var(--color-iris-violet)]"
                          : "",
                      ].join(" ")}
                    />
                    {row.state}
                  </div>

                  <p className="hidden text-sm leading-6 text-[var(--color-ash-gray)] sm:block">
                    {row.detail}
                  </p>
                </div>
              ))}
            </div>

            <div className="nexus-glass-content grid gap-px border-t border-white/10 bg-white/10 grid-cols-3">
              {proofColumns.map((item) => (
                <div key={item.label} className="nexus-glass-cell p-3 sm:p-5">
                  <item.icon
                    className="h-4 w-4 sm:h-5 sm:w-5 text-[var(--color-ash-gray)]"
                    aria-hidden="true"
                  />
                  <p className="mt-3 sm:mt-5 text-lg sm:text-2xl font-semibold text-white">
                    {item.value}
                  </p>
                  <p className="mt-1 text-[10px] sm:text-sm text-[var(--color-ash-gray)] leading-tight">
                    {item.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="relative isolate overflow-hidden border-b border-border bg-black px-5 py-12 sm:px-6 sm:py-24 lg:px-8 lg:py-32">
        <ShaderBackground drift="left" theme="blue" />
        
        <div className="relative z-10 mx-auto max-w-[1200px] grid gap-12 lg:grid-cols-2 items-center">
          {/* Left Column */}
          <div className="max-w-[42rem]">
            <h2 className="font-gilroy text-4xl font-extrabold leading-[1.04] text-white sm:text-5xl">
              Let discovery feel emotional. <br />Keep entry operational.
            </h2>
            <p className="mt-6 max-w-[62ch] text-base leading-7 text-[var(--color-bone-white)]/80 sm:text-lg sm:leading-8">
              Attendees should feel confident before they arrive.
            </p>

            <div className="mt-6 h-px w-full bg-[linear-gradient(to_right,rgba(255,255,255,0.15)_60%,transparent_40%)] bg-[length:8px_1px] bg-repeat-x" />

            <div className="pt-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-ash-gray)] mb-4">
                Passes integrated with
              </p>
              <div className="flex flex-wrap items-center gap-3">
                {/* Apple Wallet Badge */}
                <a href="#" className="inline-block transition-transform hover:scale-[1.02] active:scale-[0.98]">
                  <img
                    src="/assets/icons/wallet/apple-wallet.svg"
                    alt="Add to Apple Wallet"
                    className="h-[44px] w-auto select-none pointer-events-none"
                    draggable={false}
                  />
                </a>

                {/* Google Wallet Badge */}
                <a href="#" className="inline-block transition-transform hover:scale-[1.02] active:scale-[0.98]">
                  <img
                    src="/assets/icons/wallet/google-wallet.svg"
                    alt="Add to Google Wallet"
                    className="h-[44px] w-auto select-none pointer-events-none"
                    draggable={false}
                  />
                </a>

                {/* Samsung Wallet Badge */}
                <a href="#" className="inline-block transition-transform hover:scale-[1.02] active:scale-[0.98]">
                  <img
                    src="/assets/icons/wallet/samsung-wallet.png"
                    alt="Samsung Wallet"
                    className="h-[47px] w-auto select-none pointer-events-none"
                    draggable={false}
                  />
                </a>
              </div>
            </div>
          </div>

          {/* Right Column */}
          <div className="flex justify-center lg:justify-end">
            <div className="nexus-glass-panel theme-blue relative w-full max-w-[395px] rounded-2xl flex flex-col select-none">
              {/* Wave Lines Background Pattern */}
              <div className="absolute inset-0 opacity-[0.08] text-white pointer-events-none z-0">
                <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                  <path d="M0 50 Q25 25 50 50 T100 50" stroke="currentColor" strokeWidth="1.2" fill="none"/>
                  <path d="M0 60 Q25 35 50 60 T100 60" stroke="currentColor" strokeWidth="1.2" fill="none"/>
                  <path d="M0 40 Q25 15 50 40 T100 40" stroke="currentColor" strokeWidth="1.2" fill="none"/>
                </svg>
              </div>

              <div className="nexus-glass-content relative z-10 flex-1 flex flex-col">
                {/* Top Detail Section */}
                <div className="p-7 pt-12 pb-6 sm:p-8 sm:pt-14 sm:pb-8 flex flex-col text-left relative">
                  <h4 className="text-[28px] font-semibold text-white tracking-tight leading-none mb-6">Design Arena</h4>
                  
                  <div className="grid grid-cols-2 gap-x-6 gap-y-4 sm:gap-x-8 sm:gap-y-5">
                    <div>
                      <span className="text-[9.5px] font-semibold text-white/40 uppercase tracking-wider">Location</span>
                      <p className="text-[15px] font-medium text-white leading-snug mt-1">KC College of Engineering</p>
                    </div>
                    <div>
                      <span className="text-[9.5px] font-semibold text-white/40 uppercase tracking-wider">Date</span>
                      <p className="text-[15px] font-medium text-white leading-snug mt-1">25 Mar 2026</p>
                    </div>
                    <div>
                      <span className="text-[9.5px] font-semibold text-white/40 uppercase tracking-wider">Time</span>
                      <p className="text-[15px] font-medium text-white leading-snug mt-1">10:30 AM</p>
                    </div>
                    <div>
                      <span className="text-[9.5px] font-semibold text-white/40 uppercase tracking-wider">Attendee</span>
                      <p className="text-[15px] font-medium text-white leading-snug mt-1 uppercase truncate font-sans">SARVESH JAISWAL</p>
                    </div>
                    <div>
                      <span className="text-[9.5px] font-semibold text-white/40 uppercase tracking-wider">Ticket Type</span>
                      <p className="text-[15px] font-medium text-white leading-snug mt-1">Free Admission</p>
                    </div>
                    <div>
                      <span className="text-[9.5px] font-semibold text-white/40 uppercase tracking-wider">Price</span>
                      <p className="text-[15px] font-medium text-white leading-snug mt-1">Free</p>
                    </div>
                  </div>
                </div>

                {/* Perforated separator */}
                <div className="border-t border-dashed border-white/10 relative my-1 mx-4" />

                {/* Bottom QR Section */}
                <div className="p-7 pb-12 pt-6 sm:p-8 sm:pb-14 sm:pt-8 flex items-center justify-between relative">
                  <div className="text-left">
                    <span className="text-[9.5px] font-semibold text-white/40 uppercase tracking-wider">Ticket ID</span>
                    <p className="text-sm font-semibold text-white mt-0.5">DES2026-SSA00</p>
                    <div className="text-[11px] text-white/50 mt-3.5">
                      By <span className="text-[#3b82f6] font-bold">Nexus Events</span>
                    </div>
                  </div>
                  
                  <div className="shrink-0 relative">
                    <QRCodeComponent value="DES2026-SSA00" size={80} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="relative isolate overflow-hidden border-b border-border bg-black px-5 py-12 sm:px-6 sm:py-24 lg:px-8 lg:py-32">
        <ShaderBackground drift="left" />
        <div className="relative z-10 mx-auto max-w-[1200px]">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[var(--color-ash-gray)]">
              Host operating loop
            </p>
            <h2 className="mt-5 font-gilroy text-4xl font-extrabold leading-[1.04] text-white sm:text-5xl">
              From publish to proof, one quiet rhythm.
            </h2>
          </div>

          <div className="nexus-glass-panel mt-8 sm:mt-16 grid gap-px rounded-2xl grid-cols-2 lg:grid-cols-4">
            {operatingFlow.map((item, index) => (
              <article
                key={item.title}
                className="nexus-glass-content nexus-glass-cell min-h-[140px] sm:min-h-[260px] p-4 sm:p-6"
              >
                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs sm:text-sm text-[var(--color-ash-gray)]">
                    Step {index + 1}
                  </span>
                  <item.icon
                    className="h-4 w-4 sm:h-5 sm:w-5 text-[var(--color-ash-gray)]"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="mt-8 sm:mt-16 text-lg sm:text-2xl font-semibold text-white">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs text-[var(--color-ash-gray)] opacity-80 sm:hidden leading-snug">
                  {item.tagline}
                </p>
                <p className="mt-2 sm:mt-4 text-xs sm:text-sm leading-5 sm:leading-6 text-[var(--color-ash-gray)] hidden sm:block">
                  {item.body}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <LandingFooter />
    </main>
  );
};

export default Landing;
