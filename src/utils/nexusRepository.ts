import { supabase } from '@/integrations/supabase/client';
import { normalizeSlug, validateSlug } from '@/utils/nexusSlug';

/**
 * The normalized, canonical shape of a Nexus consumed across the app.
 * snake_case Supabase columns are mapped to camelCase here so callers never
 * touch raw rows. Mirrors the Events repository pattern in eventsRepository.ts.
 */
export interface Nexus {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  avatarUrl: string | null;
  bannerUrl: string | null;
  ownerId: string;
  membershipType: 'free' | 'one_time' | 'recurring';
  membershipFee: number | null;
  membershipPeriod: string | null;
  gateEmailDomains: string[];
  gateAudience: 'all' | 'women' | 'men';
  gateMembersOnly: boolean;
  status: 'active' | 'hidden';
}

/** A person's role within a Nexus, most to least privileged. */
export type NexusRole = 'owner' | 'admin' | 'organiser' | 'member';

/** A member's relationship to a Nexus (normalized from a nexus_members row). */
export interface NexusMember {
  userId: string;
  role: NexusRole;
  status: 'active' | 'pending' | 'expired';
  joinedAt: string | null;
}

/** A raw `nexuses`/`nexus_members` row (loosely typed — generated Database has no nexus types). */
type NexusRow = Record<string, any>;

/**
 * Input for creating a Nexus. `slug` and `name` are required; everything else
 * carries sensible defaults (free membership, no gates, active).
 */
export interface CreateNexusInput {
  slug: string;
  name: string;
  description?: string | null;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  membershipType?: 'free' | 'one_time' | 'recurring';
  membershipFee?: number | null;
  membershipPeriod?: string | null;
  gateEmailDomains?: string[];
  gateAudience?: 'all' | 'women' | 'men';
  gateMembersOnly?: boolean;
}

// ── Pure, tested core ───────────────────────────────────────────────────────
// The real logic: row normalization, role/permission predicates, slug rules.

/** Map a raw Supabase nexus row to the normalized {@link Nexus}. */
export function normalizeNexus(row: NexusRow): Nexus {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description ?? null,
    avatarUrl: row.avatar_url ?? null,
    bannerUrl: row.banner_url ?? null,
    ownerId: row.owner_id,
    membershipType: (row.membership_type ?? 'free') as Nexus['membershipType'],
    membershipFee: row.membership_fee ?? null,
    membershipPeriod: row.membership_period ?? null,
    gateEmailDomains: row.gate_email_domains ?? [],
    gateAudience: (row.gate_audience ?? 'all') as Nexus['gateAudience'],
    gateMembersOnly: Boolean(row.gate_members_only),
    status: (row.status ?? 'active') as Nexus['status'],
  };
}

/** Map a raw Supabase nexus_members row to the normalized {@link NexusMember}. */
export function normalizeNexusMember(row: NexusRow): NexusMember {
  return {
    userId: row.user_id,
    role: (row.role ?? 'member') as NexusRole,
    status: (row.status ?? 'active') as NexusMember['status'],
    joinedAt: row.joined_at ?? null,
  };
}

/**
 * Can this role create and run the Nexus's events?
 * owner / admin / organiser → true; member (and any unknown role) → false.
 */
export function canManageEvents(role: NexusRole | null | undefined): boolean {
  return role === 'owner' || role === 'admin' || role === 'organiser';
}

/**
 * Can this role manage the community itself (members, settings, branding)?
 * owner / admin → true; organiser / member (and any unknown role) → false.
 */
export function canManageCommunity(role: NexusRole | null | undefined): boolean {
  return role === 'owner' || role === 'admin';
}

/** Validate a Nexus slug (reuses the shared slug rules). */
export function resolveNexusSlug(input: string): { valid: boolean; error?: string } {
  return validateSlug(input);
}

/**
 * Extract the lowercased domain from an email ("A@VIT.edu" -> "vit.edu").
 * Returns null when there's no parseable domain.
 */
export function emailDomainOf(email: string | null | undefined): string | null {
  if (!email) return null;
  const at = email.lastIndexOf('@');
  if (at < 0) return null;
  const domain = email.slice(at + 1).toLowerCase().trim();
  return domain || null;
}

/**
 * Does `email` satisfy a Nexus's email-domain gate?
 *
 * An empty (or absent) gate list means "open to anyone". A non-empty list
 * admits an email whose domain exactly matches an allowed domain, or is a
 * subdomain of one — so a gate of `vit.edu` also admits
 * `student@chennai.vit.edu`. Gate entries are normalized the same way the
 * create/manage UIs store them (trimmed, leading `@` stripped, lowercased).
 */
export function emailPassesDomainGate(
  email: string | null | undefined,
  gateDomains: string[] | null | undefined,
): boolean {
  const gates = (gateDomains ?? [])
    .map((d) => d.trim().replace(/^@/, '').toLowerCase())
    .filter(Boolean);
  if (gates.length === 0) return true;
  const domain = emailDomainOf(email);
  if (!domain) return false;
  return gates.some((d) => domain === d || domain.endsWith('.' + d));
}

/**
 * Does ANY of the given emails satisfy the gate? Used when a user has a login
 * email plus one or more verified secondary emails. An empty gate is open even
 * when no emails are supplied.
 */
export function anyEmailPassesDomainGate(
  emails: (string | null | undefined)[],
  gateDomains: string[] | null | undefined,
): boolean {
  const gates = (gateDomains ?? [])
    .map((d) => d.trim().replace(/^@/, '').toLowerCase())
    .filter(Boolean);
  if (gates.length === 0) return true;
  return emails.some((e) => emailPassesDomainGate(e, gates));
}

// ── Client-touching fetch functions ─────────────────────────────────────────
// Thin adapters over Supabase. Not unit-tested (would require faking the query
// builder) — the tested logic lives in the pure core above. Cast to `any`
// because the generated Database types don't include the custom nexus tables
// (same convention as customFields.ts).

type Client = typeof supabase;

/** Fetch a Nexus by its slug. Returns null when none matches. */
export async function fetchNexusBySlug(
  slug: string,
  client: Client = supabase,
): Promise<Nexus | null> {
  const { data, error } = await (client as any)
    .from('nexuses')
    .select('*')
    .eq('slug', slug.toLowerCase())
    .maybeSingle();
  if (error) throw error;
  return data ? normalizeNexus(data) : null;
}

/** Nexuses the user owns or belongs to, newest first. */
export async function fetchMyNexuses(
  userId: string,
  client: Client = supabase,
): Promise<Nexus[]> {
  if (!userId) return [];

  const [owned, member] = await Promise.all([
    (client as any).from('nexuses').select('*').eq('owner_id', userId),
    (client as any).from('nexus_members').select('nexus_id').eq('user_id', userId),
  ]);
  if (owned.error) throw owned.error;
  if (member.error) throw member.error;

  const ownedRows: NexusRow[] = owned.data ?? [];
  const memberNexusIds: string[] = (member.data ?? []).map((r: any) => String(r.nexus_id));
  const ownedIds = new Set(ownedRows.map((r) => String(r.id)));
  const missingIds = memberNexusIds.filter((id) => !ownedIds.has(id));

  let memberRows: NexusRow[] = [];
  if (missingIds.length > 0) {
    const { data, error } = await (client as any)
      .from('nexuses')
      .select('*')
      .in('id', missingIds);
    if (error) throw error;
    memberRows = data ?? [];
  }

  return [...ownedRows, ...memberRows].map(normalizeNexus);
}

/**
 * Create a Nexus and seat the creator as its owner in `nexus_members`.
 * Inserts the nexus row (owner_id = userId), then the owner membership row.
 */
export async function createNexus(
  input: CreateNexusInput,
  userId: string,
  client: Client = supabase,
): Promise<Nexus> {
  const { data, error } = await (client as any)
    .from('nexuses')
    .insert({
      slug: input.slug,
      name: input.name,
      description: input.description ?? null,
      avatar_url: input.avatarUrl ?? null,
      banner_url: input.bannerUrl ?? null,
      owner_id: userId,
      membership_type: input.membershipType ?? 'free',
      membership_fee: input.membershipFee ?? null,
      membership_period: input.membershipPeriod ?? null,
      gate_email_domains: input.gateEmailDomains ?? [],
      gate_audience: input.gateAudience ?? 'all',
      gate_members_only: input.gateMembersOnly ?? false,
    })
    .select()
    .single();
  if (error) throw error;

  const nexus = normalizeNexus(data);

  const { error: memberError } = await (client as any)
    .from('nexus_members')
    .insert({
      nexus_id: nexus.id,
      user_id: userId,
      role: 'owner',
      status: 'active',
    });
  if (memberError) throw memberError;

  return nexus;
}

/** The full member roster of a Nexus, earliest joiners first. */
export async function fetchNexusMembers(
  nexusId: string,
  client: Client = supabase,
): Promise<NexusMember[]> {
  const { data, error } = await (client as any)
    .from('nexus_members')
    .select('*')
    .eq('nexus_id', nexusId)
    .order('joined_at', { ascending: true });
  if (error) throw error;
  return (data ?? []).map(normalizeNexusMember);
}

/** Self-join a free Nexus as a 'member'. */
export async function joinFreeNexus(
  nexusId: string,
  userId: string,
  gate?: { emails: (string | null | undefined)[]; domains: string[] } | null,
  client: Client = supabase,
): Promise<NexusMember> {
  if (gate && !anyEmailPassesDomainGate(gate.emails, gate.domains)) {
    throw new Error(
      `Membership is restricted to ${gate.domains.join(', ')} email addresses.`,
    );
  }
  const { data, error } = await (client as any)
    .from('nexus_members')
    .insert({
      nexus_id: nexusId,
      user_id: userId,
      role: 'member',
      status: 'active',
    })
    .select()
    .single();
  if (error) throw error;
  return normalizeNexusMember(data);
}

// ── Verified secondary emails (domain-gate OTP) ─────────────────────────────
// Backed by the `verify-domain-email` edge function + user_verified_emails.

/** The signed-in user's verified secondary email addresses (lowercased). */
export async function fetchMyVerifiedEmails(
  userId: string,
  client: Client = supabase,
): Promise<string[]> {
  if (!userId) return [];
  const { data, error } = await (client as any)
    .from('user_verified_emails')
    .select('email')
    .eq('user_id', userId);
  if (error) throw error;
  return (data ?? []).map((r: any) => String(r.email).toLowerCase());
}

/** Email a one-time code to `email` to prove the current user owns it. */
export async function sendDomainOtp(
  email: string,
  client: Client = supabase,
): Promise<void> {
  const { data, error } = await (client as any).functions.invoke('verify-domain-email', {
    body: { action: 'send', email },
  });
  if (error) throw new Error(await extractFnError(error, 'Could not send the code.'));
  if (data?.error) throw new Error(data.error);
}

/** Confirm the code for `email`; on success the address is stored as verified. */
export async function verifyDomainOtp(
  email: string,
  code: string,
  client: Client = supabase,
): Promise<void> {
  const { data, error } = await (client as any).functions.invoke('verify-domain-email', {
    body: { action: 'verify', email, code },
  });
  if (error) throw new Error(await extractFnError(error, 'Could not verify the code.'));
  if (data?.error) throw new Error(data.error);
}

/**
 * Edge-function errors surface as a FunctionsHttpError whose real message lives
 * in the JSON response body; dig it out for a useful toast.
 */
async function extractFnError(error: any, fallback: string): Promise<string> {
  try {
    const ctx = error?.context;
    if (ctx && typeof ctx.json === 'function') {
      const body = await ctx.json();
      if (body?.error) return body.error;
    }
  } catch {
    /* fall through */
  }
  return error?.message || fallback;
}

/** Assign (or change) a member's role. Upserts on (nexus_id, user_id). */
export async function assignRole(
  nexusId: string,
  userId: string,
  role: NexusRole,
  client: Client = supabase,
): Promise<NexusMember> {
  const { data, error } = await (client as any)
    .from('nexus_members')
    .upsert(
      {
        nexus_id: nexusId,
        user_id: userId,
        role,
        status: 'active',
      },
      { onConflict: 'nexus_id,user_id' },
    )
    .select()
    .single();
  if (error) throw error;
  return normalizeNexusMember(data);
}

/** Remove a member from a Nexus. */
export async function removeMember(
  nexusId: string,
  userId: string,
  client: Client = supabase,
): Promise<void> {
  const { error } = await (client as any)
    .from('nexus_members')
    .delete()
    .eq('nexus_id', nexusId)
    .eq('user_id', userId);
  if (error) throw error;
}

/**
 * The editable identity/gate fields of a Nexus. All optional — only the
 * provided keys are updated. `status` is intentionally excluded here; use
 * {@link setNexusStatus} for the hide/restore soft-delete path.
 */
export interface UpdateNexusInput {
  name?: string;
  description?: string | null;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  membershipType?: 'free' | 'one_time' | 'recurring';
  membershipFee?: number | null;
  membershipPeriod?: string | null;
  gateEmailDomains?: string[];
  gateAudience?: 'all' | 'women' | 'men';
  gateMembersOnly?: boolean;
}

/**
 * Update a Nexus's identity/gate config. Maps camelCase input to the snake_case
 * columns; only keys present in `input` are written. Returns the updated Nexus.
 */
export async function updateNexus(
  nexusId: string,
  input: UpdateNexusInput,
  client: Client = supabase,
): Promise<Nexus> {
  const patch: Record<string, any> = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.description !== undefined) patch.description = input.description;
  if (input.avatarUrl !== undefined) patch.avatar_url = input.avatarUrl;
  if (input.bannerUrl !== undefined) patch.banner_url = input.bannerUrl;
  if (input.membershipType !== undefined) patch.membership_type = input.membershipType;
  if (input.membershipFee !== undefined) patch.membership_fee = input.membershipFee;
  if (input.membershipPeriod !== undefined) patch.membership_period = input.membershipPeriod;
  if (input.gateEmailDomains !== undefined) patch.gate_email_domains = input.gateEmailDomains;
  if (input.gateAudience !== undefined) patch.gate_audience = input.gateAudience;
  if (input.gateMembersOnly !== undefined) patch.gate_members_only = input.gateMembersOnly;

  const { data, error } = await (client as any)
    .from('nexuses')
    .update(patch)
    .eq('id', nexusId)
    .select()
    .single();
  if (error) throw error;
  return normalizeNexus(data);
}

/**
 * Flip a Nexus's status. `hidden` is the soft-delete (hides the Nexus + its
 * events from the public world, data preserved & owner-restorable); `active`
 * restores it. There is no hard delete.
 */
export async function setNexusStatus(
  nexusId: string,
  status: Nexus['status'],
  client: Client = supabase,
): Promise<Nexus> {
  const { data, error } = await (client as any)
    .from('nexuses')
    .update({ status })
    .eq('id', nexusId)
    .select()
    .single();
  if (error) throw error;
  return normalizeNexus(data);
}
