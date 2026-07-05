import { lazy, Suspense } from "react";
import { useNavigate } from "react-router-dom";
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
} from "lucide-react";
import { AnnouncementBar } from "@/components/AnnouncementBar";
import LandingFooter from "@/components/LandingFooter";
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
  },
  {
    title: "Verify",
    body: "Payment review, ticket issuance, and host approvals live with the registration.",
    icon: BadgeCheck,
  },
  {
    title: "Admit",
    body: "QR validation keeps the door fast while preserving the record behind each decision.",
    icon: QrCode,
  },
  {
    title: "Reconcile",
    body: "Attendance, certificate eligibility, feedback, and revenue close out in one view.",
    icon: BarChart3,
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

const ShaderBackground = ({ drift }: { drift: "left" | "right" }) => (
  <Suspense fallback={<GradientSectionFallback />}>
    <GradientSectionBackground drift={drift} />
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
    <main className="min-h-screen bg-background text-foreground">
      <AnnouncementBar config={config} page="landing" />

      <section className="relative isolate min-h-[100svh] overflow-hidden border-b border-border bg-background">
        <img
          src="/assets/images/landing/discover-events-hero.png"
          alt=""
          aria-hidden="true"
          className="absolute inset-y-0 right-0 -z-20 h-full w-full object-cover object-[64%_center] opacity-70 sm:w-[72%]"
          style={{
            WebkitMaskImage:
              "linear-gradient(to left, black 0%, black 58%, transparent 100%)",
            maskImage:
              "linear-gradient(to left, black 0%, black 58%, transparent 100%)",
          }}
        />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(0,0,0,1)_0%,rgba(0,0,0,0.96)_36%,rgba(0,0,0,0.40)_74%,rgba(0,0,0,0.70)_100%)]" />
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
                variant="outline"
                size="lg"
                className={`${buttonMotion} h-11 rounded-md border-white/30 bg-transparent px-5 text-sm font-semibold text-white hover:border-white/70 hover:bg-white/[0.04] hover:text-white`}
              >
                Explore events
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button
                onClick={goToHosting}
                variant="ghost"
                size="lg"
                className={`${buttonMotion} h-11 rounded-md px-4 text-sm font-semibold text-[var(--color-bone-white)] hover:bg-white/[0.04] hover:text-white`}
              >
                Start hosting
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="relative isolate overflow-hidden border-b border-border bg-black px-5 pb-24 pt-16 sm:px-6 lg:px-8 lg:pb-32 lg:pt-20">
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

            <div className="nexus-glass-content divide-y divide-white/10">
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

            <div className="nexus-glass-content grid gap-px border-t border-white/10 bg-white/10 sm:grid-cols-3">
              {proofColumns.map((item) => (
                <div key={item.label} className="nexus-glass-cell p-5">
                  <item.icon
                    className="h-5 w-5 text-[var(--color-ash-gray)]"
                    aria-hidden="true"
                  />
                  <p className="mt-5 text-2xl font-semibold text-white">
                    {item.value}
                  </p>
                  <p className="mt-1 text-sm text-[var(--color-ash-gray)]">
                    {item.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="relative isolate min-h-[100svh] overflow-hidden border-b border-border">
        <img
          src="/assets/images/landing/check-in-operations.png"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-[36%_center]"
          decoding="async"
        />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(0,0,0,0.22)_0%,rgba(0,0,0,0.42)_42%,rgba(0,0,0,0.88)_67%,rgba(0,0,0,0.98)_100%)]" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-[linear-gradient(0deg,var(--background)_0%,transparent_100%)]" />

        <div className="mx-auto flex min-h-[100svh] max-w-[1200px] items-end px-5 py-16 sm:px-6 lg:items-center lg:justify-end lg:px-8 lg:py-24">
          <div className="max-w-[42rem]">
            <h2 className="font-gilroy text-4xl font-extrabold leading-[1.04] text-white sm:text-5xl">
              Let discovery feel emotional. Keep entry operational.
            </h2>
            <p className="mt-6 max-w-[62ch] text-base leading-7 text-[var(--color-bone-white)] sm:text-lg sm:leading-8">
              Attendees should feel confident before they arrive.
            </p>

            <div className="mt-10 divide-y divide-white/15 border-y border-white/15">
              {trustPoints.map((point) => (
                <div
                  key={point.title}
                  className="grid gap-3 py-5 sm:grid-cols-[28px_1fr]"
                >
                  <CheckCircle2
                    className="mt-1 h-5 w-5 text-[var(--color-iris-violet)]"
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="text-base font-semibold text-white">
                      {point.title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-[var(--color-bone-white)]/80">
                      {point.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="relative isolate overflow-hidden border-b border-border bg-black px-5 py-24 sm:px-6 lg:px-8 lg:py-32">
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

          <div className="nexus-glass-panel mt-16 grid gap-px rounded-2xl lg:grid-cols-4">
            {operatingFlow.map((item, index) => (
              <article
                key={item.title}
                className="nexus-glass-content nexus-glass-cell min-h-[260px] p-6"
              >
                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm text-[var(--color-ash-gray)]">
                    Step {index + 1}
                  </span>
                  <item.icon
                    className="h-5 w-5 text-[var(--color-ash-gray)]"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="mt-16 text-2xl font-semibold text-white">
                  {item.title}
                </h3>
                <p className="mt-4 text-sm leading-6 text-[var(--color-ash-gray)]">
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
