import { useEffect, useState } from 'react';
import {
  type Event,
  type Role,
  fetchFeaturedEvents,
  fetchAllEvents,
  fetchEventsByCategory,
  fetchRecommendedEvents,
  fetchMyEvents,
} from '@/utils/eventsRepository';

/**
 * Thin state+effect wrappers over the Events repository (see CONTEXT.md).
 * The tested logic lives in the repository core; these hooks only manage
 * loading/error state and re-run when their inputs change.
 */

interface EventsState<T> {
  events: T[];
  loading: boolean;
  error: unknown;
}

function useEventsQuery<T>(
  run: () => Promise<T[]>,
  deps: unknown[],
  enabled = true,
): EventsState<T> {
  const [events, setEvents] = useState<T[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!enabled) {
      setEvents([]);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    run()
      .then((result) => {
        if (active) setEvents(result);
      })
      .catch((err) => {
        if (active) setError(err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { events, loading, error };
}

export function useFeaturedEvents(): EventsState<Event> {
  return useEventsQuery(() => fetchFeaturedEvents(), []);
}

export function useAllEvents(): EventsState<Event> {
  return useEventsQuery(() => fetchAllEvents(), []);
}

export function useEventsByCategory(category: string | undefined): EventsState<Event> {
  return useEventsQuery(
    () => fetchEventsByCategory(category as string),
    [category],
    Boolean(category),
  );
}

export function useRecommendedEvents(userId: string | undefined): EventsState<Event> {
  return useEventsQuery(
    () => fetchRecommendedEvents(userId as string),
    [userId],
    Boolean(userId),
  );
}

export function useMyEvents(userId: string | undefined): EventsState<Event & { role: Role }> {
  return useEventsQuery(
    () => fetchMyEvents(userId as string),
    [userId],
    Boolean(userId),
  );
}
