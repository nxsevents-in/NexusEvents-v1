import { useEffect, useRef, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  Compass,
  TrendingUp,
  Plus,
  Ticket,
  User,
  type Icon,
} from "@/lib/icons";
import { supabase } from "@/integrations/supabase/client";
import { useHaptics } from "@/hooks/useHaptics";
import { springSnappy, springSheet } from "@/lib/motion";
import { cn } from "@/lib/utils";

type Tab = {
  key: string;
  label: string;
  icon: Icon;
  path: string;
  /** true = a centered accent action (Create), rendered as a raised pill. */
  primary?: boolean;
  /** requires a signed-in user; routes to /auth otherwise. */
  authed?: boolean;
  /** which route prefixes mark this tab active. */
  match: (path: string) => boolean;
};

const TABS: Tab[] = [
  { key: "explore", label: "Explore", icon: Compass, path: "/explore", match: (p) => p.startsWith("/explore") || p.startsWith("/category") },
  { key: "popular", label: "Popular", icon: TrendingUp, path: "/popular", match: (p) => p.startsWith("/popular") },
  { key: "create", label: "Create", icon: Plus, path: "/create-event", primary: true, authed: true, match: (p) => p.startsWith("/create-event") },
  { key: "tickets", label: "My Events", icon: Ticket, path: "/my-events", authed: true, match: (p) => p.startsWith("/my-events") || p.startsWith("/ticket") },
  { key: "account", label: "Account", icon: User, path: "/settings", authed: true, match: (p) => p.startsWith("/settings") || p.startsWith("/profile") },
];

/** Routes where the app-shell bottom bar has no business appearing. */
const HIDDEN_PREFIXES = ["/auth", "/oauth-callback", "/reset-password", "/onboarding", "/admin"];
const isHiddenRoute = (path: string) =>
  path === "/" ||
  path.includes("/manage") ||
  // Focused pages own the bottom edge with their own contextual action bar
  // (e.g. EventDetails' sticky Register bar), so the tab bar steps aside.
  path.startsWith("/event/") ||
  HIDDEN_PREFIXES.some((p) => path.startsWith(p));

/**
 * Reserves scroll space at the bottom of the document so page content is never
 * trapped under the floating bar. Mirrors the bar's visibility per-route.
 */
export const MobileTabSpacer = () => {
  const { pathname } = useLocation();
  if (isHiddenRoute(pathname)) return null;
  return (
    <div
      aria-hidden
      className="md:hidden"
      style={{ height: "calc(72px + max(env(safe-area-inset-bottom, 0px), 12px))" }}
    />
  );
};

export const MobileTabBar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const haptics = useHaptics();
  const reduceMotion = useReducedMotion();

  const [hasSession, setHasSession] = useState(false);
  const [hidden, setHidden] = useState(false); // hides on scroll-down
  const lastY = useRef(0);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setHasSession(!!data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setHasSession(!!s));
    return () => sub.subscription.unsubscribe();
  }, []);

  // Hide on scroll-down, reveal on scroll-up — the bar gets out of the way while
  // reading and returns the instant intent reverses. Skipped under reduced motion.
  useEffect(() => {
    if (reduceMotion) return;
    lastY.current = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        const dy = y - lastY.current;
        if (Math.abs(dy) > 8) {
          setHidden(dy > 0 && y > 64);
          lastY.current = y;
        }
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [reduceMotion]);

  if (isHiddenRoute(location.pathname)) return null;

  const go = (tab: Tab) => {
    haptics.selection();
    if (tab.authed && !hasSession) {
      navigate("/auth");
      return;
    }
    if (tab.match(location.pathname)) {
      // Re-tapping the active tab scrolls to top, iOS-style.
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
      return;
    }
    navigate(tab.path);
  };

  return (
    <motion.nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-50 md:hidden pointer-events-none"
      style={{ paddingBottom: "max(env(safe-area-inset-bottom, 0px), 12px)" }}
      initial={false}
      animate={{ y: hidden ? 120 : 0, opacity: hidden ? 0 : 1 }}
      transition={reduceMotion ? { duration: 0 } : springSheet}
    >
      <div className="mx-auto max-w-md px-4">
        <div
          className="glass-raised pointer-events-auto flex items-center justify-between gap-1 px-2 py-1.5"
          style={{ borderRadius: 28 }}
        >
          {TABS.map((tab) => {
            const active = tab.match(location.pathname);
            const Ico = tab.icon;

            if (tab.primary) {
              return (
                <motion.button
                  key={tab.key}
                  type="button"
                  onClick={() => go(tab)}
                  aria-label={tab.label}
                  className="glass-accent-btn relative -my-1 grid h-12 w-12 shrink-0 place-items-center rounded-full shadow-lg"
                  whileTap={reduceMotion ? undefined : { scale: 0.9 }}
                  transition={springSnappy}
                >
                  <Ico size={24} weight="bold" />
                </motion.button>
              );
            }

            return (
              <motion.button
                key={tab.key}
                type="button"
                onClick={() => go(tab)}
                aria-label={tab.label}
                aria-current={active ? "page" : undefined}
                className="relative flex flex-1 flex-col items-center gap-0.5 rounded-2xl px-1 py-1.5"
                whileTap={reduceMotion ? undefined : { scale: 0.88 }}
                transition={springSnappy}
              >
                <AnimatePresence>
                  {active && (
                    <motion.span
                      layoutId="tabbar-active-pill"
                      className="absolute inset-0 -z-10 rounded-2xl bg-[var(--glass-fill-raised)]"
                      transition={reduceMotion ? { duration: 0 } : springSheet}
                    />
                  )}
                </AnimatePresence>
                <Ico
                  size={22}
                  weight={active ? "fill" : "regular"}
                  className={cn(
                    "transition-colors",
                    active ? "text-[var(--glass-accent)]" : "text-muted-foreground",
                  )}
                />
                <span
                  className={cn(
                    "text-[10px] font-medium leading-none tracking-tight transition-colors",
                    active ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {tab.label}
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>
    </motion.nav>
  );
};
