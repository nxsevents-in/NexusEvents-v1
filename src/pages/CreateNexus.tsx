import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { User as UserType } from "@supabase/supabase-js";
import { motion } from "framer-motion";
import { ArrowLeft, Camera, Image as ImageIcon, Info, Loader2, X } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/use-toast";
import { getStoragePublicUrl } from "@/utils/supabaseUrl";
import { normalizeSlug, validateSlug } from "@/utils/nexusSlug";
import {
  createNexus,
  fetchNexusBySlug,
  type CreateNexusInput,
} from "@/utils/nexusRepository";

type MembershipType = "free" | "one_time";
type Audience = "all" | "women" | "men";
type SlugState = "idle" | "checking" | "available" | "taken" | "invalid";

/**
 * CreateNexus — the community creation flow (Slice 4).
 * name → auto-suggested slug (uniqueness-checked) → description + branding
 * upload → membership type → gate config (stored, not enforced in Phase 1).
 * On submit, creates the Nexus and redirects to /nexus/:slug/manage.
 */
const CreateNexus = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [user, setUser] = useState<UserType | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [slugState, setSlugState] = useState<SlugState>("idle");
  const [slugError, setSlugError] = useState<string | undefined>();
  const [description, setDescription] = useState("");

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const [membershipType, setMembershipType] = useState<MembershipType>("free");

  // Gate config (stored, not enforced — PRD-2)
  const [gateDomainsText, setGateDomainsText] = useState("");
  const [gateAudience, setGateAudience] = useState<Audience>("all");
  const [gateMembersOnly, setGateMembersOnly] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Auto-suggest slug from name until the user edits the slug directly.
  useEffect(() => {
    if (slugTouched) return;
    setSlug(normalizeSlug(name));
  }, [name, slugTouched]);

  // Debounced slug validation + uniqueness check.
  useEffect(() => {
    const normalized = normalizeSlug(slug);
    if (!normalized) {
      setSlugState("idle");
      setSlugError(undefined);
      return;
    }
    const validation = validateSlug(normalized);
    if (!validation.valid) {
      setSlugState("invalid");
      setSlugError(validation.error);
      return;
    }
    setSlugState("checking");
    setSlugError(undefined);
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const existing = await fetchNexusBySlug(normalized);
        if (!active) return;
        if (existing) {
          setSlugState("taken");
          setSlugError(`"${normalized}" is already taken.`);
        } else {
          setSlugState("available");
          setSlugError(undefined);
        }
      } catch {
        if (active) setSlugState("idle");
      }
    }, 450);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [slug]);

  const parsedDomains = useMemo(
    () =>
      gateDomainsText
        .split(/[\n,]/)
        .map((d) => d.trim().replace(/^@/, "").toLowerCase())
        .filter(Boolean),
    [gateDomainsText],
  );

  const handleImageChange =
    (kind: "avatar" | "banner") =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const preview = URL.createObjectURL(file);
      if (kind === "avatar") {
        if (avatarPreview) URL.revokeObjectURL(avatarPreview);
        setAvatarFile(file);
        setAvatarPreview(preview);
      } else {
        if (bannerPreview) URL.revokeObjectURL(bannerPreview);
        setBannerFile(file);
        setBannerPreview(preview);
      }
    };

  const clearImage = (kind: "avatar" | "banner") => () => {
    if (kind === "avatar") {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
      setAvatarFile(null);
      setAvatarPreview(null);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    } else {
      if (bannerPreview) URL.revokeObjectURL(bannerPreview);
      setBannerFile(null);
      setBannerPreview(null);
      if (bannerInputRef.current) bannerInputRef.current.value = "";
    }
  };

  const uploadImage = async (file: File): Promise<string | null> => {
    const ext = file.name.split(".").pop();
    const fileName = `nexus-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error } = await supabase.storage
      .from("event-images")
      .upload(fileName, file);
    if (error) return null;
    return getStoragePublicUrl("event-images", fileName);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) {
      toast({
        title: "Not signed in",
        description: "Please sign in to create a Nexus.",
        variant: "destructive",
      });
      return;
    }

    if (!name.trim()) {
      toast({
        title: "Missing name",
        description: "Please give your Nexus a name.",
        variant: "destructive",
      });
      return;
    }

    const normalizedSlug = normalizeSlug(slug);
    const validation = validateSlug(normalizedSlug);
    if (!validation.valid) {
      toast({
        title: "Invalid URL",
        description: validation.error,
        variant: "destructive",
      });
      return;
    }
    if (slugState === "taken") {
      toast({
        title: "URL taken",
        description: `"${normalizedSlug}" is already used. Please choose another.`,
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      // Final uniqueness guard against races.
      const existing = await fetchNexusBySlug(normalizedSlug);
      if (existing) {
        toast({
          title: "URL taken",
          description: `"${normalizedSlug}" is already used. Please choose another.`,
          variant: "destructive",
        });
        setSlugState("taken");
        return;
      }

      let avatarUrl: string | null = null;
      let bannerUrl: string | null = null;
      if (avatarFile) avatarUrl = await uploadImage(avatarFile);
      if (bannerFile) bannerUrl = await uploadImage(bannerFile);

      const input: CreateNexusInput = {
        slug: normalizedSlug,
        name: name.trim(),
        description: description.trim() || null,
        avatarUrl,
        bannerUrl,
        membershipType,
        gateEmailDomains: parsedDomains,
        gateAudience,
        gateMembersOnly,
      };

      const nexus = await createNexus(input, user.id);
      toast({
        title: "Nexus created",
        description: `"${nexus.name}" is live. Set it up here.`,
      });
      navigate(`/nexus/${nexus.slug}/manage`);
    } catch (err: any) {
      toast({
        title: "Could not create Nexus",
        description: err?.message ?? "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const slugHint = () => {
    if (slugState === "checking") return "Checking availability…";
    if (slugState === "available") return "Available";
    if (slugError) return slugError;
    return "This becomes your public URL: /nexus/<slug>";
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 pt-20 pb-24">
      <div className="max-w-2xl mx-auto px-4">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
        >
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
              Create a Nexus
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">
              A home for your community and the events you host under it.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Identity */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Identity</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="nexus-name">
                    Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="nexus-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Bangalore Design Guild"
                    maxLength={80}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="nexus-slug">
                    URL slug <span className="text-red-500">*</span>
                  </Label>
                  <div className="flex items-center gap-1">
                    <span className="text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      /nexus/
                    </span>
                    <Input
                      id="nexus-slug"
                      value={slug}
                      onChange={(e) => {
                        setSlugTouched(true);
                        setSlug(e.target.value);
                      }}
                      placeholder="bangalore-design-guild"
                    />
                  </div>
                  <p
                    className={
                      slugState === "available"
                        ? "text-xs text-green-600 dark:text-green-400"
                        : slugState === "taken" || slugState === "invalid"
                          ? "text-xs text-red-500"
                          : "text-xs text-gray-500 dark:text-gray-400"
                    }
                  >
                    {slugHint()}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="nexus-description">Description</Label>
                  <Textarea
                    id="nexus-description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What is this community about?"
                    rows={4}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Branding */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Branding</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <Label>Banner</Label>
                  <div
                    className="relative w-full aspect-[3/1] rounded-xl overflow-hidden border-2 border-dashed border-gray-200 dark:border-gray-700 bg-gray-100 dark:bg-gray-900 flex items-center justify-center cursor-pointer group"
                    onClick={() => bannerInputRef.current?.click()}
                  >
                    {bannerPreview ? (
                      <>
                        <img
                          src={bannerPreview}
                          alt="Banner preview"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            clearImage("banner")();
                          }}
                          className="absolute top-2 right-2 p-1 rounded-md bg-black/60 text-white opacity-0 group-hover:opacity-100 transition"
                          aria-label="Remove banner"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <div className="text-center text-gray-500 dark:text-gray-400">
                        <ImageIcon className="w-6 h-6 mx-auto mb-1" />
                        <span className="text-xs">Add a banner (optional)</span>
                      </div>
                    )}
                    <input
                      ref={bannerInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange("banner")}
                      className="hidden"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Avatar</Label>
                  <div className="flex items-center gap-4">
                    <div
                      className="relative w-20 h-20 rounded-full overflow-hidden border-2 border-dashed border-gray-200 dark:border-gray-700 bg-gray-100 dark:bg-gray-900 flex items-center justify-center cursor-pointer flex-shrink-0 group"
                      onClick={() => avatarInputRef.current?.click()}
                    >
                      {avatarPreview ? (
                        <>
                          <img
                            src={avatarPreview}
                            alt="Avatar preview"
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              clearImage("avatar")();
                            }}
                            className="absolute inset-0 flex items-center justify-center bg-black/50 text-white opacity-0 group-hover:opacity-100 transition"
                            aria-label="Remove avatar"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <Camera className="w-5 h-5 text-gray-400" />
                      )}
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleImageChange("avatar")}
                        className="hidden"
                      />
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Square image works best (optional).
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Membership */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Membership</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="nexus-membership">Membership type</Label>
                  <Select
                    value={membershipType}
                    onValueChange={(v) => setMembershipType(v as MembershipType)}
                  >
                    <SelectTrigger id="nexus-membership">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="free">Free — anyone can join</SelectItem>
                      <SelectItem value="one_time">
                        One-time payment
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {membershipType === "one_time" && (
                  <div className="flex items-start gap-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 p-3 text-sm text-amber-800 dark:text-amber-300">
                    <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>
                      Paid membership collection is coming in PRD-3. For now you
                      can configure this, but joins stay stubbed as "coming
                      soon".
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Access gates */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Access gates</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="flex items-start gap-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 p-3 text-sm text-blue-800 dark:text-blue-300">
                  <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <span>
                    Gate settings are saved now but not enforced yet —
                    enforcement lands in PRD-2.
                  </span>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="nexus-domains">Allowed email domains</Label>
                  <Textarea
                    id="nexus-domains"
                    value={gateDomainsText}
                    onChange={(e) => setGateDomainsText(e.target.value)}
                    placeholder="acme.com, university.edu"
                    rows={2}
                  />
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Comma or newline separated. Leave empty to allow any domain.
                    {parsedDomains.length > 0 &&
                      ` (${parsedDomains.length} domain${parsedDomains.length === 1 ? "" : "s"})`}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="nexus-audience">Audience</Label>
                  <Select
                    value={gateAudience}
                    onValueChange={(v) => setGateAudience(v as Audience)}
                  >
                    <SelectTrigger id="nexus-audience">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Everyone</SelectItem>
                      <SelectItem value="women">Women only</SelectItem>
                      <SelectItem value="men">Men only</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="nexus-members-only">Members only</Label>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      Restrict the Nexus's events to members.
                    </p>
                  </div>
                  <Switch
                    id="nexus-members-only"
                    checked={gateMembersOnly}
                    onCheckedChange={setGateMembersOnly}
                  />
                </div>
              </CardContent>
            </Card>

            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate(-1)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || slugState === "checking"}
              >
                {isSubmitting && (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                )}
                Create Nexus
              </Button>
            </div>
          </form>
        </motion.div>
      </div>
    </div>
  );
};

export default CreateNexus;
