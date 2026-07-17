/**
 * Utilities for Nexus slug (shareable URL tail) support.
 * Nexuses are accessed via /nexus/:slug. Kept separate from event slugs
 * (see eventSlug.ts) — the two namespaces (`/event/*` vs `/nexus/*`) don't
 * share a slug pool, so they get independent utilities.
 */

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Check if a string looks like a UUID.
 */
export function isUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

/**
 * Normalize slug: lowercase, trim, replace spaces with hyphens, remove invalid chars.
 */
export function normalizeSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Validate slug format for create/edit.
 * Returns { valid: boolean, error?: string }
 */
export function validateSlug(slug: string): { valid: boolean; error?: string } {
  const normalized = normalizeSlug(slug);
  if (normalized.length < 3) {
    return { valid: false, error: 'Slug must be at least 3 characters' };
  }
  if (normalized.length > 60) {
    return { valid: false, error: 'Slug must be 60 characters or less' };
  }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(normalized)) {
    return { valid: false, error: 'Use only lowercase letters, numbers, and hyphens' };
  }
  if (/--/.test(normalized)) {
    return { valid: false, error: 'Slug cannot contain consecutive hyphens' };
  }
  return { valid: true };
}
