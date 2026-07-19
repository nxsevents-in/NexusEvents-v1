import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { ArrowUp } from "lucide-react";

const ShaderGradientFooterVisual = lazy(() => import("@/components/ShaderGradientFooterVisual"));

const footerLinkMotion =
  "transition-[border-color,background-color,color,transform,opacity] duration-150 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] active:scale-[0.98]";

const footerDateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Kolkata",
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
});

const footerTimeFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

const FooterShaderFallback = () => (
  <div
    className="absolute inset-0 bg-[radial-gradient(ellipse_at_72%_42%,#050505_0%,#050505_32%,transparent_55%),radial-gradient(ellipse_at_30%_76%,#050505_0%,#050505_18%,transparent_38%),linear-gradient(105deg,#eeeeea_0%,#d7d7d2_38%,#080808_39%,#080808_100%)]"
    aria-hidden="true"
  />
);

const LandingFooter = () => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const footerDate = useMemo(() => footerDateFormatter.format(now), [now]);
  const footerTime = useMemo(() => footerTimeFormatter.format(now), [now]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="border-t border-border bg-black text-white">
      <div className="grid min-h-[8.5rem] gap-6 px-5 py-8 text-sm font-medium text-[var(--color-bone-white)] sm:grid-cols-[1fr_1fr_1fr] sm:px-8 lg:px-[clamp(2rem,8vw,9rem)]">
        <div>
          <p>Nexus clock {footerTime}</p>
          <p className="mt-1 text-[var(--color-ash-gray)]">{footerDate} (GMT +05:30)</p>
        </div>

        <button
          type="button"
          onClick={scrollToTop}
          className={`${footerLinkMotion} flex w-fit items-start gap-2 rounded-md text-left text-[var(--color-bone-white)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-black`}
        >
          <span>
            Back to top
            <span className="block text-[var(--color-ash-gray)]">Open the next event room</span>
          </span>
          <ArrowUp className="mt-0.5 h-4 w-4" aria-hidden="true" />
        </button>

        <div className="sm:text-right">
          <p>©2026 Nexus Events</p>
          <div className="mt-1 flex gap-5 text-[var(--color-ash-gray)] sm:justify-end">
            <a className={`${footerLinkMotion} rounded-md hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-black`} href="/privacy">
              Privacy
            </a>
            <a className={`${footerLinkMotion} rounded-md hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-black`} href="/terms">
              Terms
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default LandingFooter;
