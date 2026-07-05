import { supabase } from '@/integrations/supabase/client';

export type AnnouncementPage = 'landing' | 'auth' | 'explore';

export interface AnnouncementBarConfigV1 {
  version: 1;
  enabled: boolean;
  message: string;
  linkText?: string;
  linkUrl?: string;
  backgroundColor: string; // hex or any CSS color
  textColor: string; // hex or any CSS color
  showOn: Record<AnnouncementPage, boolean>;
}

export const DEFAULT_ANNOUNCEMENT_BAR_CONFIG: AnnouncementBarConfigV1 = {
  version: 1,
  enabled: false,
  message: '',
  linkText: '',
  linkUrl: '',
  backgroundColor: '#111827', // gray-900
  textColor: '#FFFFFF',
  showOn: {
    landing: false,
    auth: false,
    explore: false,
  },
};

const SITE_SETTING_KEY = 'announcement_bar';

export function parseAnnouncementConfig(raw: unknown): AnnouncementBarConfigV1 {
  if (!raw) return DEFAULT_ANNOUNCEMENT_BAR_CONFIG;

  if (typeof raw === 'string') {
    try {
      return parseAnnouncementConfig(JSON.parse(raw));
    } catch {
      return DEFAULT_ANNOUNCEMENT_BAR_CONFIG;
    }
  }

  if (typeof raw !== 'object' || raw === null) return DEFAULT_ANNOUNCEMENT_BAR_CONFIG;

  const obj = raw as Partial<AnnouncementBarConfigV1>;
  const showOn = (obj.showOn ?? {}) as Partial<Record<AnnouncementPage, boolean>>;

  return {
    ...DEFAULT_ANNOUNCEMENT_BAR_CONFIG,
    ...obj,
    version: 1,
    enabled: Boolean(obj.enabled),
    message: typeof obj.message === 'string' ? obj.message : DEFAULT_ANNOUNCEMENT_BAR_CONFIG.message,
    linkText: typeof obj.linkText === 'string' ? obj.linkText : '',
    linkUrl: typeof obj.linkUrl === 'string' ? obj.linkUrl : '',
    backgroundColor: typeof obj.backgroundColor === 'string' && obj.backgroundColor.trim() ? obj.backgroundColor : DEFAULT_ANNOUNCEMENT_BAR_CONFIG.backgroundColor,
    textColor: typeof obj.textColor === 'string' && obj.textColor.trim() ? obj.textColor : DEFAULT_ANNOUNCEMENT_BAR_CONFIG.textColor,
    showOn: {
      landing: Boolean(showOn.landing),
      auth: Boolean(showOn.auth),
      explore: Boolean(showOn.explore),
    },
  };
}

export async function fetchAnnouncementBarConfig(): Promise<AnnouncementBarConfigV1> {
  const { data, error } = await supabase
    .from('site_settings')
    .select('key, value')
    .eq('key', SITE_SETTING_KEY)
    .maybeSingle();

  if (error) throw error;
  return parseAnnouncementConfig((data as any)?.value);
}

export async function saveAnnouncementBarConfig(config: AnnouncementBarConfigV1): Promise<void> {
  const value = JSON.stringify(config);
  const { error } = await supabase
    .from('site_settings')
    .upsert(
      { key: SITE_SETTING_KEY, value, updated_at: new Date().toISOString() },
      { onConflict: 'key' }
    );
  if (error) throw error;
}

