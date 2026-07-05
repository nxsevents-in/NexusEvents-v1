/**
 * Utilities for event slug (custom URL tail) support.
 * Events can be accessed via /event/:slugOrId - slug takes precedence when it matches.
 */

import { supabase } from '@/integrations/supabase/client';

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

/**
 * Resolve event by slug or ID.
 * Tries slug first (when param doesn't look like UUID), then ID.
 * Returns { data, error } - data is the event row, error is set if not found.
 */
export async function getEventBySlugOrId(slugOrId: string): Promise<{
  data: { id: string; slug?: string | null; [key: string]: unknown } | null;
  error: Error | null;
}> {
  if (!slugOrId) {
    return { data: null, error: new Error('Event identifier required') };
  }

  type EventRow = { id: string; slug?: string | null; [key: string]: unknown };

  if (isUuid(slugOrId)) {
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .eq('id', slugOrId)
      .single();
    if (error) return { data: null, error: error as Error };
    return { data: data as EventRow | null, error: null };
  }

  const { data, error } = await supabase
    .from('events')
    .select('*')
    .eq('slug', slugOrId.toLowerCase())
    .single();
  if (error) return { data: null, error: error as Error };
  return { data: data as EventRow | null, error: null };
}

/**
 * Get the public URL for an event (for sharing).
 * Uses slug when available, otherwise id.
 */
export function getEventShareUrl(event: { id: string; slug?: string | null }): string {
  const base = typeof window !== 'undefined' ? window.location.origin : '';
  const tail = event.slug?.trim() || event.id;
  return `${base}/event/${tail}`;
}
