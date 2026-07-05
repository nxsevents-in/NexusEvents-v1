import { useEffect, useState } from 'react';
import type { AnnouncementBarConfigV1 } from '@/utils/announcementBar';
import { DEFAULT_ANNOUNCEMENT_BAR_CONFIG, fetchAnnouncementBarConfig } from '@/utils/announcementBar';

export function useAnnouncementBar() {
  const [config, setConfig] = useState<AnnouncementBarConfigV1>(DEFAULT_ANNOUNCEMENT_BAR_CONFIG);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setIsLoading(true);
        const loaded = await fetchAnnouncementBarConfig();
        if (!cancelled) {
          setConfig(loaded);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) {
          // Keep last-known config (or defaults) and surface the error
          console.error('Failed to load announcement bar config:', e);
          setError(e);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { config, setConfig, isLoading, error };
}

