import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Header } from '@/components/Header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import {
  DEFAULT_ANNOUNCEMENT_BAR_CONFIG,
  parseAnnouncementConfig,
  saveAnnouncementBarConfig,
  type AnnouncementBarConfigV1,
} from '@/utils/announcementBar';

const AdminSiteSettings: React.FC = () => {
  const { toast } = useToast();

  // Featured section (Explore) settings (moved from AdminDashboard)
  const [featuredSectionTitle, setFeaturedSectionTitle] = useState('Featured Events');
  const [featuredSectionSubtitle, setFeaturedSectionSubtitle] = useState('Hand-picked events for you');
  const [featuredSectionIcon, setFeaturedSectionIcon] = useState('Star');
  const [featuredDirty, setFeaturedDirty] = useState(false);
  const [featuredSaving, setFeaturedSaving] = useState(false);

  // Announcement bar settings
  const [announcementConfig, setAnnouncementConfig] =
    useState<AnnouncementBarConfigV1>(DEFAULT_ANNOUNCEMENT_BAR_CONFIG);
  const [announcementDirty, setAnnouncementDirty] = useState(false);
  const [announcementSaving, setAnnouncementSaving] = useState(false);

  useEffect(() => {
    loadFeaturedSettings();
    loadAnnouncementSettings();
  }, []);

  const loadFeaturedSettings = async () => {
    try {
      const { data, error } = await supabase
        .from('site_settings')
        .select('key, value')
        .in('key', ['featured_section_title', 'featured_section_subtitle', 'featured_section_icon']);
      if (error) throw error;
      (data || []).forEach((row: { key: string; value: string }) => {
        if (row.key === 'featured_section_title') setFeaturedSectionTitle(row.value || 'Featured Events');
        if (row.key === 'featured_section_subtitle')
          setFeaturedSectionSubtitle(row.value ?? 'Hand-picked events for you');
        if (row.key === 'featured_section_icon') setFeaturedSectionIcon(row.value || 'Star');
      });
    } catch (e) {
      console.error('Load featured section settings:', e);
    }
  };

  const saveFeaturedSettings = async () => {
    try {
      setFeaturedSaving(true);
      const now = new Date().toISOString();
      const { error: e1 } = await supabase
        .from('site_settings')
        .upsert(
          { key: 'featured_section_title', value: featuredSectionTitle, updated_at: now },
          { onConflict: 'key' },
        );
      const { error: e2 } = await supabase
        .from('site_settings')
        .upsert(
          { key: 'featured_section_subtitle', value: featuredSectionSubtitle, updated_at: now },
          { onConflict: 'key' },
        );
      const { error: e3 } = await supabase
        .from('site_settings')
        .upsert(
          { key: 'featured_section_icon', value: featuredSectionIcon, updated_at: now },
          { onConflict: 'key' },
        );
      if (e1 || e2 || e3) throw new Error(e1?.message || e2?.message || e3?.message);
      setFeaturedDirty(false);
      toast({ title: 'Saved', description: 'Featured section settings updated.' });
    } catch (e) {
      console.error('Save featured section settings:', e);
      toast({
        title: 'Error',
        description: 'Failed to save featured section settings.',
        variant: 'destructive',
      });
    } finally {
      setFeaturedSaving(false);
    }
  };

  const loadAnnouncementSettings = async () => {
    try {
      const { data, error } = await supabase
        .from('site_settings')
        .select('key, value')
        .eq('key', 'announcement_bar')
        .maybeSingle();
      if (error) throw error;
      setAnnouncementConfig(parseAnnouncementConfig((data as any)?.value));
    } catch (e) {
      console.error('Load announcement bar settings:', e);
    }
  };

  const handleSaveAnnouncement = async () => {
    try {
      setAnnouncementSaving(true);
      await saveAnnouncementBarConfig(announcementConfig);
      setAnnouncementDirty(false);
      toast({ title: 'Saved', description: 'Announcement bar settings updated.' });
    } catch (e) {
      console.error('Save announcement bar settings:', e);
      toast({
        title: 'Error',
        description: 'Failed to save announcement bar settings.',
        variant: 'destructive',
      });
    } finally {
      setAnnouncementSaving(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 dark:bg-slate-950">
      {/* Header is now rendered globally in App.tsx */}
      <main className="pt-safe-mobile pt-16 pb-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50">
              Site Settings
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Control global UI elements like the Explore featured section and the announcement banner.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <section className="space-y-6 lg:col-span-2">
              {/* Featured section settings */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base sm:text-lg">Explore featured section</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                    Customize the title, subtitle and icon shown above the featured events grid on the Explore
                    page.
                  </p>
                  <div className="space-y-3">
                    <div>
                      <Label htmlFor="featured-title">Section title</Label>
                      <Input
                        id="featured-title"
                        value={featuredSectionTitle}
                        onChange={(e) => {
                          setFeaturedSectionTitle(e.target.value);
                          setFeaturedDirty(true);
                        }}
                        placeholder="e.g. Featured Events"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="featured-subtitle">Subtitle</Label>
                      <Input
                        id="featured-subtitle"
                        value={featuredSectionSubtitle}
                        onChange={(e) => {
                          setFeaturedSectionSubtitle(e.target.value);
                          setFeaturedDirty(true);
                        }}
                        placeholder="e.g. Hand-picked events for you"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="featured-icon">Icon (Lucide name)</Label>
                      <Input
                        id="featured-icon"
                        value={featuredSectionIcon}
                        onChange={(e) => {
                          setFeaturedSectionIcon(e.target.value);
                          setFeaturedDirty(true);
                        }}
                        placeholder="Star"
                        className="mt-1"
                      />
                    </div>
                  </div>
                  {featuredDirty && (
                    <Button size="sm" onClick={saveFeaturedSettings} disabled={featuredSaving}>
                      {featuredSaving ? 'Saving…' : 'Save featured settings'}
                    </Button>
                  )}
                </CardContent>
              </Card>

              {/* Announcement bar settings */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base sm:text-lg">Announcement banner</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                    Display a slim announcement at the very top of selected pages (Landing, Auth, Explore). Ideal
                    for time-bound messages like “For Technova event sign up using @kccemsr.edu.in email”.
                  </p>

                  <div className="flex items-center justify-between rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2">
                    <div className="flex items-center gap-2">
                      <input
                        id="announcement-enabled"
                        type="checkbox"
                        checked={announcementConfig.enabled}
                        onChange={(e) => {
                          setAnnouncementConfig((p) => ({ ...p, enabled: e.target.checked }));
                          setAnnouncementDirty(true);
                        }}
                      />
                      <Label
                        htmlFor="announcement-enabled"
                        className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100"
                      >
                        Enable banner
                      </Label>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <Label htmlFor="announcement-message">Message</Label>
                      <Textarea
                        id="announcement-message"
                        value={announcementConfig.message}
                        onChange={(e) => {
                          setAnnouncementConfig((p) => ({ ...p, message: e.target.value }));
                          setAnnouncementDirty(true);
                        }}
                        placeholder="For Technova event sign up using @kccemsr.edu.in email"
                        className="mt-1"
                        rows={2}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor="announcement-link-text">Link text (optional)</Label>
                        <Input
                          id="announcement-link-text"
                          value={announcementConfig.linkText || ''}
                          onChange={(e) => {
                            setAnnouncementConfig((p) => ({ ...p, linkText: e.target.value }));
                            setAnnouncementDirty(true);
                          }}
                          placeholder="Learn more"
                          className="mt-1"
                        />
                      </div>
                      <div>
                        <Label htmlFor="announcement-link-url">Link URL (optional)</Label>
                        <Input
                          id="announcement-link-url"
                          value={announcementConfig.linkUrl || ''}
                          onChange={(e) => {
                            setAnnouncementConfig((p) => ({ ...p, linkUrl: e.target.value }));
                            setAnnouncementDirty(true);
                          }}
                          placeholder="https://…"
                          className="mt-1"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <Label>Background color</Label>
                        <div className="mt-1 flex items-center gap-2">
                          <input
                            type="color"
                            value={announcementConfig.backgroundColor}
                            onChange={(e) => {
                              setAnnouncementConfig((p) => ({
                                ...p,
                                backgroundColor: e.target.value,
                              }));
                              setAnnouncementDirty(true);
                            }}
                            className="h-8 w-10 rounded border border-slate-200 dark:border-slate-700"
                          />
                          <Input
                            value={announcementConfig.backgroundColor}
                            onChange={(e) => {
                              setAnnouncementConfig((p) => ({
                                ...p,
                                backgroundColor: e.target.value,
                              }));
                              setAnnouncementDirty(true);
                            }}
                            className="text-xs"
                          />
                        </div>
                      </div>
                      <div>
                        <Label>Text color</Label>
                        <div className="mt-1 flex items-center gap-2">
                          <input
                            type="color"
                            value={announcementConfig.textColor}
                            onChange={(e) => {
                              setAnnouncementConfig((p) => ({ ...p, textColor: e.target.value }));
                              setAnnouncementDirty(true);
                            }}
                            className="h-8 w-10 rounded border border-slate-200 dark:border-slate-700"
                          />
                          <Input
                            value={announcementConfig.textColor}
                            onChange={(e) => {
                              setAnnouncementConfig((p) => ({ ...p, textColor: e.target.value }));
                              setAnnouncementDirty(true);
                            }}
                            className="text-xs"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <Label>Show on pages</Label>
                      <div className="mt-2 flex flex-wrap gap-3 text-xs sm:text-sm">
                        {(['landing', 'auth', 'explore'] as const).map((p) => (
                          <label
                            key={p}
                            className="inline-flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-700 px-3 py-1 bg-white dark:bg-slate-900"
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(announcementConfig.showOn?.[p])}
                              onChange={(e) => {
                                setAnnouncementConfig((prev) => ({
                                  ...prev,
                                  showOn: { ...prev.showOn, [p]: e.target.checked },
                                }));
                                setAnnouncementDirty(true);
                              }}
                            />
                            <span className="capitalize">{p}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {(featuredDirty || announcementDirty) && (
                <div className="flex flex-wrap gap-3">
                  {featuredDirty && (
                    <Button size="sm" onClick={saveFeaturedSettings} disabled={featuredSaving}>
                      {featuredSaving ? 'Saving…' : 'Save featured section'}
                    </Button>
                  )}
                  {announcementDirty && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={handleSaveAnnouncement}
                      disabled={announcementSaving}
                    >
                      {announcementSaving ? 'Saving…' : 'Save announcement'}
                    </Button>
                  )}
                </div>
              )}
            </section>

            {/* Compact live preview */}
            <aside className="space-y-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Announcement preview</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 text-xs">
                    <div
                      className="px-3 py-2 text-center"
                      style={{
                        backgroundColor: announcementConfig.backgroundColor,
                        color: announcementConfig.textColor,
                        opacity: announcementConfig.enabled ? 1 : 0.4,
                      }}
                    >
                      {announcementConfig.message || 'Your announcement message will appear here.'}
                      {announcementConfig.linkText && announcementConfig.linkUrl && (
                        <>
                          {' '}
                          <span className="underline underline-offset-2">
                            {announcementConfig.linkText}
                          </span>
                        </>
                      )}
                    </div>
                    <div className="px-3 py-2 border-t border-slate-200 dark:border-slate-700 text-[10px] text-slate-500 dark:text-slate-400">
                      This is how the banner will look above the main header.
                    </div>
                  </div>
                </CardContent>
              </Card>
            </aside>
          </div>
        </div>
      </main>
    </div>
  );
};

export default AdminSiteSettings;

