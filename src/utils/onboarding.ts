import { supabase } from '@/integrations/supabase/client';

// ── Consent model ────────────────────────────────────────────────────────────
export type ConsentType = 'terms' | 'privacy' | 'marketing' | 'data_processing';

export const CONSENT_TYPES: ConsentType[] = [
  'terms',
  'privacy',
  'marketing',
  'data_processing',
];

// Consents that MUST be granted to finish onboarding.
export const REQUIRED_CONSENTS: ConsentType[] = ['terms', 'privacy'];

// Current policy versions, mirrored from the record-consent edge function.
// The server is authoritative when writing the ledger; these are for display
// (e.g. "you're accepting Terms v2026-08-01"). Keep the two lists in sync.
export const POLICY_VERSIONS: Record<ConsentType, string> = {
  terms: 'terms-2026-08-01',
  privacy: 'privacy-2026-08-01',
  marketing: 'marketing-2026-08-01',
  data_processing: 'data-processing-2026-08-01',
};

// Minimum interests required to pass the interests step.
export const MIN_INTERESTS = 3;

// ── Onboarding step derivation ───────────────────────────────────────────────
// The onboarding gate uses a single source of truth (profiles.onboarded_at).
// While that is NULL, the current step is DERIVED from what data is present, so
// a user always resumes at the first thing they still need to do.
export type OnboardingStep = 'name' | 'phone' | 'interests' | 'consent' | 'done';

export interface OnboardingState {
  isOnboarded: boolean;
  nextStep: OnboardingStep;
  hasName: boolean;
  hasPhone: boolean;
  interestCount: number;
  hasRequiredConsent: boolean;
}

const ONBOARDED: OnboardingState = {
  isOnboarded: true,
  nextStep: 'done',
  hasName: true,
  hasPhone: true,
  interestCount: MIN_INTERESTS,
  hasRequiredConsent: true,
};

/**
 * Whether the latest ledger action for every REQUIRED consent is 'granted'.
 */
export const hasRequiredConsent = async (userId: string): Promise<boolean> => {
  // user_consents is not in the trimmed generated types; cast like the rest of
  // the codebase does for untyped tables.
  const { data, error } = await (supabase as any)
    .from('user_consents')
    .select('consent_type, action, granted_at')
    .eq('user_id', userId)
    .in('consent_type', REQUIRED_CONSENTS)
    .order('granted_at', { ascending: false });

  if (error) {
    // Table missing (pre-migration) → treat as not consented.
    if (error.code === '42P01') return false;
    console.error('Error checking consent:', error);
    return false;
  }

  const latest = new Map<string, string>();
  for (const row of data || []) {
    if (!latest.has(row.consent_type)) latest.set(row.consent_type, row.action);
  }
  return REQUIRED_CONSENTS.every((t) => latest.get(t) === 'granted');
};

/**
 * Resolve the user's onboarding state and the next step they should land on.
 * profiles.onboarded_at is authoritative; when set, the user is fully onboarded.
 */
export const getOnboardingState = async (
  userId: string,
): Promise<OnboardingState> => {
  const { data: profile, error } = await (supabase as any)
    .from('profiles')
    .select('onboarded_at, full_name, email, phone')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    // Columns/table missing (pre-migration): don't lock the user out.
    if (error.code === '42703' || error.code === '42P01') return ONBOARDED;
    console.error('Error loading onboarding state:', error);
  }

  if (profile?.onboarded_at) return ONBOARDED;

  const fullName = (profile?.full_name ?? '').trim();
  // handle_new_user seeds full_name with the email when no name was given, so a
  // name that merely equals the email does not count as a real name.
  const hasName = fullName.length > 0 && fullName !== (profile?.email ?? '');
  const hasPhone = Boolean((profile?.phone ?? '').trim());

  const { count } = await (supabase as any)
    .from('user_interests')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('interest_type', 'preference');
  const interestCount = count ?? 0;

  const consentOk = await hasRequiredConsent(userId);

  let nextStep: OnboardingStep = 'done';
  if (!hasName) nextStep = 'name';
  else if (!hasPhone) nextStep = 'phone';
  else if (interestCount < MIN_INTERESTS) nextStep = 'interests';
  else if (!consentOk) nextStep = 'consent';

  return {
    isOnboarded: false,
    nextStep,
    hasName,
    hasPhone,
    interestCount,
    hasRequiredConsent: consentOk,
  };
};

/**
 * Append consent rows via the record-consent edge function. The server stamps
 * the policy version and captures the caller's IP; we only send which boxes were
 * checked. Returns true on success.
 */
export const recordConsents = async (
  consents: Record<ConsentType, boolean>,
): Promise<{ ok: boolean; error?: string }> => {
  const { data, error } = await (supabase as any).functions.invoke(
    'record-consent',
    { body: { consents, action: 'granted' } },
  );
  if (error) {
    return { ok: false, error: error.message || 'Could not record consent.' };
  }
  if (data?.error) return { ok: false, error: data.error };
  return { ok: true };
};

/**
 * Mark onboarding complete. Call only after all required steps (incl. required
 * consent) are satisfied.
 */
export const markOnboarded = async (
  userId: string,
): Promise<{ ok: boolean; error?: string }> => {
  const { error } = await (supabase as any)
    .from('profiles')
    .update({ onboarded_at: new Date().toISOString() })
    .eq('id', userId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
};
