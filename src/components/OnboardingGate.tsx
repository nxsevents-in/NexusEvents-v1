import React, { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { getOnboardingState } from '@/utils/onboarding';

// The hard onboarding wall. Any authenticated user whose onboarding is
// incomplete is redirected into /onboarding on every route EXCEPT the ones
// below (the onboarding flow itself, the legal pages they must be able to read
// before consenting, and the OAuth callback that establishes their session).
// Logged-out visitors are never gated here — public pages stay public.
const EXEMPT_PREFIXES = ['/onboarding', '/terms', '/privacy', '/oauth-callback', '/spotify/callback'];

const isExempt = (pathname: string) =>
  EXEMPT_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'));

type GateStatus = 'loading' | 'anon' | 'onboarded' | 'not-onboarded';

const OnboardingGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const [status, setStatus] = useState<GateStatus>('loading');
  // Once a user is confirmed onboarded we never re-hit the DB on navigation.
  const onboardedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    const evaluate = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (cancelled) return;

      if (!session?.user) {
        onboardedRef.current = false;
        setStatus('anon');
        return;
      }
      if (onboardedRef.current) {
        setStatus('onboarded');
        return;
      }

      const state = await getOnboardingState(session.user.id);
      if (cancelled) return;

      if (state.isOnboarded) {
        onboardedRef.current = true;
        setStatus('onboarded');
      } else {
        setStatus('not-onboarded');
      }
    };

    evaluate();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      // Auth changed (sign in/out) — re-evaluate from scratch.
      onboardedRef.current = false;
      evaluate();
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
    // Re-run on navigation so that finishing onboarding (which navigates away)
    // triggers a fresh check. The onboardedRef guard keeps this cheap once done.
  }, [location.pathname]);

  // Only a CONFIRMED not-onboarded user on a non-exempt route is redirected.
  // While the check is in flight we render children optimistically so public
  // pages (landing, explore) never flash a loader; server-side RLS still
  // protects any data behind the wall.
  if (status === 'not-onboarded' && !isExempt(location.pathname)) {
    return <Navigate to="/onboarding" replace state={{ from: location }} />;
  }

  return <>{children}</>;
};

export default OnboardingGate;
