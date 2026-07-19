import { useEffect, useState } from 'react';
import {
  type Nexus,
  type NexusMember,
  type NexusRole,
  fetchNexusBySlug,
  fetchMyNexuses,
  fetchNexusMembers,
} from '@/utils/nexusRepository';

/**
 * Thin state+effect wrappers over the Nexus repository (see nexusRepository.ts).
 * The tested logic lives in the repository core; these hooks only manage
 * loading/error state and re-run when their inputs change. Same shape as
 * the Events hooks in useEvents.ts.
 */

function useAsync<T>(
  run: () => Promise<T>,
  fallback: T,
  deps: unknown[],
  enabled = true,
): { data: T; loading: boolean; error: unknown } {
  const [data, setData] = useState<T>(fallback);
  const [error, setError] = useState<unknown>(null);
  // Tracks which inputs have finished resolving. Deriving `loading` from this
  // (rather than a separate loading flag set inside the effect) closes the race
  // where `enabled` flips true but the effect's setLoading(true) hasn't run yet,
  // so consumers briefly saw loading=false with data still unresolved.
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const depsKey = JSON.stringify(deps);

  useEffect(() => {
    if (!enabled) {
      setData(fallback);
      setError(null);
      return;
    }
    let active = true;
    setError(null);
    run()
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err) => {
        if (active) setError(err);
      })
      .finally(() => {
        if (active) setSettledKey(depsKey);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled]);

  const loading = enabled && settledKey !== depsKey;
  return { data, loading, error };
}

/** A single Nexus resolved by slug. */
export function useNexus(slug: string | undefined): {
  nexus: Nexus | null;
  loading: boolean;
  error: unknown;
} {
  const { data, loading, error } = useAsync<Nexus | null>(
    () => fetchNexusBySlug(slug as string),
    null,
    [slug],
    Boolean(slug),
  );
  return { nexus: data, loading, error };
}

/** The Nexuses the user owns or belongs to. */
export function useMyNexuses(userId: string | undefined): {
  nexuses: Nexus[];
  loading: boolean;
  error: unknown;
} {
  const { data, loading, error } = useAsync<Nexus[]>(
    () => fetchMyNexuses(userId as string),
    [],
    [userId],
    Boolean(userId),
  );
  return { nexuses: data, loading, error };
}

/** The member roster of a Nexus. */
export function useNexusMembers(nexusId: string | undefined): {
  members: NexusMember[];
  loading: boolean;
  error: unknown;
} {
  const { data, loading, error } = useAsync<NexusMember[]>(
    () => fetchNexusMembers(nexusId as string),
    [],
    [nexusId],
    Boolean(nexusId),
  );
  return { members: data, loading, error };
}

/**
 * The caller's role in a Nexus (drives UI gating), or null if not a member.
 * Derived from the roster so it reuses the same fetch.
 */
export function useMyNexusRole(
  nexusId: string | undefined,
  userId: string | undefined,
): { role: NexusRole | null; loading: boolean; error: unknown } {
  const { data, loading, error } = useAsync<NexusRole | null>(
    async () => {
      const members = await fetchNexusMembers(nexusId as string);
      const mine = members.find((m) => m.userId === userId && m.status === 'active');
      return mine ? mine.role : null;
    },
    null,
    [nexusId, userId],
    Boolean(nexusId) && Boolean(userId),
  );
  return { role: data, loading, error };
}
