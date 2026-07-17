import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { User as UserType } from "@supabase/supabase-js";
import { motion } from "framer-motion";
import * as XLSX from "xlsx";
import {
  ArrowLeft,
  CalendarDays,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Save,
  Settings as SettingsIcon,
  Trash2,
  Users,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader } from "@/components/ui/loader";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/components/ui/use-toast";

import { useNexus, useNexusMembers, useMyNexusRole } from "@/hooks/useNexus";
import {
  assignRole,
  canManageCommunity,
  canManageEvents,
  removeMember,
  setNexusStatus,
  updateNexus,
  type NexusMember,
  type NexusRole,
} from "@/utils/nexusRepository";
import {
  fetchEventsByNexus,
  fetchNexusAttendees,
  type Event,
  type NexusAttendee,
} from "@/utils/eventsRepository";

type TabKey = "overview" | "events" | "members" | "attendees" | "settings";

const ALL_TABS: { key: TabKey; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "events", label: "Events" },
  { key: "members", label: "Members" },
  { key: "attendees", label: "Attendees" },
  { key: "settings", label: "Settings" },
];

const ASSIGNABLE_ROLES: NexusRole[] = ["admin", "organiser", "member"];

/**
 * NexusManage — the owner/organiser console (Slices 4/5/6).
 * Resolves the Nexus by slug, gates access + tab visibility by the caller's
 * role, and hosts the Overview / Events / Members / Attendees / Settings tabs.
 */
const NexusManage = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [user, setUser] = useState<UserType | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setAuthReady(true);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  const { nexus, loading: nexusLoading } = useNexus(slug);
  const { role, loading: roleLoading } = useMyNexusRole(nexus?.id, user?.id);

  const visibleTabs = useMemo<TabKey[]>(() => {
    if (canManageCommunity(role)) {
      return ["overview", "events", "members", "attendees", "settings"];
    }
    if (canManageEvents(role)) {
      // organiser
      return ["events", "attendees"];
    }
    return [];
  }, [role]);

  const [activeTab, setActiveTab] = useState<TabKey>("overview");

  // Keep the active tab within the caller's allowed set.
  useEffect(() => {
    if (visibleTabs.length === 0) return;
    if (!visibleTabs.includes(activeTab)) {
      setActiveTab(visibleTabs[0]);
    }
  }, [visibleTabs, activeTab]);

  const gatingReady = authReady && !nexusLoading && !roleLoading;

  // Redirect out if not signed in, no such nexus, or no role (mirror ProtectedRoute).
  useEffect(() => {
    if (!gatingReady) return;
    if (!user) {
      navigate("/auth", { replace: true });
      return;
    }
    if (!nexus) {
      navigate("/explore", { replace: true });
      return;
    }
    if (!canManageEvents(role)) {
      navigate(`/nexus/${slug}`, { replace: true });
    }
  }, [gatingReady, user, nexus, role, slug, navigate]);

  if (!gatingReady || !nexus || !canManageEvents(role)) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center">
        <Loader size="lg" className="text-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 pt-20 pb-24">
      <div className="max-w-5xl mx-auto px-4">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>

        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          {nexus.avatarUrl ? (
            <img
              src={nexus.avatarUrl}
              alt={nexus.name}
              className="w-14 h-14 rounded-full object-cover flex-shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-gray-200 dark:bg-gray-800 flex items-center justify-center flex-shrink-0 text-lg font-semibold text-gray-500">
              {nexus.name.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 truncate">
                {nexus.name}
              </h1>
              {nexus.status === "hidden" && (
                <Badge variant="secondary">Hidden</Badge>
              )}
              <Badge variant="outline" className="capitalize">
                {role}
              </Badge>
            </div>
            <button
              type="button"
              onClick={() => navigate(`/nexus/${nexus.slug}`)}
              className="text-sm text-gray-500 dark:text-gray-400 hover:underline inline-flex items-center gap-1"
            >
              /nexus/{nexus.slug} <ExternalLink className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-gray-200 dark:border-gray-800 mb-6 overflow-x-auto">
          {ALL_TABS.filter((t) => visibleTabs.includes(t.key)).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={
                "px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 transition -mb-px " +
                (activeTab === tab.key
                  ? "border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400"
                  : "border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200")
              }
            >
              {tab.label}
            </button>
          ))}
        </div>

        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          {activeTab === "overview" && <OverviewTab nexus={nexus} />}
          {activeTab === "events" && <EventsTab nexusId={nexus.id} />}
          {activeTab === "members" && (
            <MembersTab nexusId={nexus.id} ownerId={nexus.ownerId} myUserId={user!.id} />
          )}
          {activeTab === "attendees" && (
            <AttendeesTab nexusId={nexus.id} nexusName={nexus.name} />
          )}
          {activeTab === "settings" && canManageCommunity(role) && (
            <SettingsTab nexus={nexus} />
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default NexusManage;

// ── Overview ────────────────────────────────────────────────────────────────

function OverviewTab({ nexus }: { nexus: ReturnType<typeof useNexus>["nexus"] }) {
  const navigate = useNavigate();
  const { members } = useNexusMembers(nexus?.id);
  const [eventCount, setEventCount] = useState<number | null>(null);

  useEffect(() => {
    if (!nexus?.id) return;
    let active = true;
    fetchEventsByNexus(nexus.id)
      .then((events) => active && setEventCount(events.length))
      .catch(() => active && setEventCount(0));
    return () => {
      active = false;
    };
  }, [nexus?.id]);

  if (!nexus) return null;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card>
          <CardContent className="pt-6 flex items-center gap-3">
            <Users className="w-5 h-5 text-gray-400" />
            <div>
              <div className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                {members.length}
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400">
                Members
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 flex items-center gap-3">
            <CalendarDays className="w-5 h-5 text-gray-400" />
            <div>
              <div className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                {eventCount ?? "—"}
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400">
                Events
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">About</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-gray-700 dark:text-gray-300">
          <p>{nexus.description || "No description yet."}</p>
          <div className="flex flex-wrap gap-2 pt-2">
            <Badge variant="secondary" className="capitalize">
              {nexus.membershipType.replace("_", " ")} membership
            </Badge>
            <Badge variant="secondary" className="capitalize">
              Audience: {nexus.gateAudience}
            </Badge>
            {nexus.gateMembersOnly && (
              <Badge variant="secondary">Members only</Badge>
            )}
            {nexus.gateEmailDomains.length > 0 && (
              <Badge variant="secondary">
                {nexus.gateEmailDomains.length} allowed domain(s)
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      <div>
        <Button variant="outline" onClick={() => navigate(`/nexus/${nexus.slug}`)}>
          <ExternalLink className="w-4 h-4 mr-2" /> View public page
        </Button>
      </div>
    </div>
  );
}

// ── Events ──────────────────────────────────────────────────────────────────

function EventsTab({ nexusId }: { nexusId: string }) {
  const navigate = useNavigate();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchEventsByNexus(nexusId)
      .then((data) => active && setEvents(data))
      .catch(() => active && setEvents([]))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [nexusId]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
          Events
        </h2>
        <Button onClick={() => navigate(`/create-event?nexus_id=${nexusId}`)}>
          <Plus className="w-4 h-4 mr-2" /> New event
        </Button>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center">
          <Loader size="lg" className="text-blue-600" />
        </div>
      ) : events.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-gray-500 dark:text-gray-400">
            No events yet. Create your first one under this Nexus.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {events.map((event) => (
            <Card
              key={event.id}
              className="cursor-pointer hover:border-blue-400 transition"
              onClick={() => navigate(`/event/${event.id}/manage`)}
            >
              <CardContent className="py-4 flex items-center gap-4">
                {event.imageUrl ? (
                  <img
                    src={event.imageUrl}
                    alt={event.title}
                    className="w-16 h-16 rounded-lg object-cover flex-shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-lg bg-gray-200 dark:bg-gray-800 flex-shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-gray-900 dark:text-gray-100 truncate">
                    {event.title}
                  </div>
                  <div className="text-sm text-gray-500 dark:text-gray-400">
                    {event.startDate
                      ? new Date(event.startDate).toLocaleString()
                      : "No date set"}
                  </div>
                  <div className="text-xs text-gray-400 mt-1">
                    {event.attendeeCount} attendee
                    {event.attendeeCount === 1 ? "" : "s"}
                    {!event.isPublic && " · Private"}
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-gray-400 flex-shrink-0" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Members ─────────────────────────────────────────────────────────────────

interface ProfileLite {
  full_name?: string;
  email?: string;
  avatar_url?: string;
}

function useProfiles(userIds: string[]) {
  const [profiles, setProfiles] = useState<Record<string, ProfileLite>>({});
  const key = userIds.slice().sort().join(",");

  useEffect(() => {
    const ids = key ? key.split(",") : [];
    if (ids.length === 0) {
      setProfiles({});
      return;
    }
    let active = true;
    (supabase as any)
      .from("profiles")
      .select("user_id, full_name, email, avatar_url")
      .in("user_id", ids)
      .then(({ data }: { data: any[] | null }) => {
        if (!active) return;
        const map: Record<string, ProfileLite> = {};
        (data ?? []).forEach((p: any) => {
          map[p.user_id] = {
            full_name: p.full_name,
            email: p.email,
            avatar_url: p.avatar_url,
          };
        });
        setProfiles(map);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return profiles;
}

function MembersTab({
  nexusId,
  ownerId,
  myUserId,
}: {
  nexusId: string;
  ownerId: string;
  myUserId: string;
}) {
  const { toast } = useToast();
  const { members } = useNexusMembers(nexusId);
  const [roster, setRoster] = useState<NexusMember[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    setRoster(members);
  }, [members]);

  const profiles = useProfiles(roster.map((m) => m.userId));

  const handleRoleChange = async (member: NexusMember, role: NexusRole) => {
    setBusy(member.userId);
    try {
      const updated = await assignRole(nexusId, member.userId, role);
      setRoster((prev) =>
        prev.map((m) => (m.userId === member.userId ? updated : m)),
      );
      toast({ title: "Role updated" });
    } catch (err: any) {
      toast({
        title: "Could not update role",
        description: err?.message,
        variant: "destructive",
      });
    } finally {
      setBusy(null);
    }
  };

  const handleRemove = async (member: NexusMember) => {
    if (!window.confirm("Remove this member from the Nexus?")) return;
    setBusy(member.userId);
    try {
      await removeMember(nexusId, member.userId);
      setRoster((prev) => prev.filter((m) => m.userId !== member.userId));
      toast({ title: "Member removed" });
    } catch (err: any) {
      toast({
        title: "Could not remove member",
        description: err?.message,
        variant: "destructive",
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
        Members ({roster.length})
      </h2>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Member</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {roster.map((member) => {
                const profile = profiles[member.userId] ?? {};
                const isOwner = member.userId === ownerId || member.role === "owner";
                const isSelf = member.userId === myUserId;
                return (
                  <TableRow key={member.userId}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        {profile.avatar_url ? (
                          <img
                            src={profile.avatar_url}
                            alt=""
                            className="w-8 h-8 rounded-full object-cover"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-800" />
                        )}
                        <div className="min-w-0">
                          <div className="font-medium text-gray-900 dark:text-gray-100 truncate">
                            {profile.full_name || "Member"}
                            {isSelf && (
                              <span className="text-xs text-gray-400"> (you)</span>
                            )}
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400 truncate">
                            {profile.email || member.userId.slice(0, 8)}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {isOwner ? (
                        <Badge variant="secondary" className="capitalize">
                          owner
                        </Badge>
                      ) : (
                        <Select
                          value={member.role}
                          onValueChange={(v) =>
                            handleRoleChange(member, v as NexusRole)
                          }
                          disabled={busy === member.userId}
                        >
                          <SelectTrigger className="w-32 h-8 capitalize">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {ASSIGNABLE_ROLES.map((r) => (
                              <SelectItem key={r} value={r} className="capitalize">
                                {r}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-gray-500 dark:text-gray-400">
                      {member.joinedAt
                        ? new Date(member.joinedAt).toLocaleDateString()
                        : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      {!isOwner && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemove(member)}
                          disabled={busy === member.userId}
                          className="text-red-500 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
              {roster.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="text-center py-8 text-gray-500 dark:text-gray-400"
                  >
                    No members yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

// ── Attendees ───────────────────────────────────────────────────────────────

interface AttendeeRow {
  userId: string;
  name: string;
  email: string;
  eventIds: Set<string>;
  latestCreatedAt: string | null;
  statuses: Set<string>;
}

function AttendeesTab({
  nexusId,
  nexusName,
}: {
  nexusId: string;
  nexusName: string;
}) {
  const { toast } = useToast();
  const [rows, setRows] = useState<NexusAttendee[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchNexusAttendees(nexusId)
      .then((data) => active && setRows(data))
      .catch(() => active && setRows([]))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [nexusId]);

  const profiles = useProfiles(rows.map((r) => r.userId));

  // Dedupe per-attendee across the Nexus's events (a person may attend many).
  const deduped = useMemo<AttendeeRow[]>(() => {
    const byUser = new Map<string, AttendeeRow>();
    for (const r of rows) {
      const p = profiles[r.userId] ?? {};
      const existing = byUser.get(r.userId);
      if (existing) {
        existing.eventIds.add(r.eventId);
        if (r.status) existing.statuses.add(r.status);
        if (
          r.createdAt &&
          (!existing.latestCreatedAt || r.createdAt > existing.latestCreatedAt)
        ) {
          existing.latestCreatedAt = r.createdAt;
        }
      } else {
        byUser.set(r.userId, {
          userId: r.userId,
          name: p.full_name || "Attendee",
          email: p.email || "",
          eventIds: new Set([r.eventId]),
          latestCreatedAt: r.createdAt,
          statuses: new Set(r.status ? [r.status] : []),
        });
      }
    }
    return Array.from(byUser.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }, [rows, profiles]);

  const buildSheet = () => {
    const headers = [
      "Name",
      "Email",
      "Events Attended",
      "Status",
      "First Registration",
    ];
    const data = deduped.map((a) => [
      a.name,
      a.email || "N/A",
      a.eventIds.size,
      Array.from(a.statuses).join(", ") || "N/A",
      a.latestCreatedAt
        ? new Date(a.latestCreatedAt).toLocaleString()
        : "N/A",
    ]);
    return { headers, data };
  };

  const fileBase = `nexus-attendees-${nexusName.replace(/[^a-z0-9]/gi, "_")}-${
    new Date().toISOString().split("T")[0]
  }`;

  const exportCsv = () => {
    const { headers, data } = buildSheet();
    const csv = [headers, ...data]
      .map((row) => row.map((cell) => `"${cell}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `${fileBase}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast({ title: "Exported CSV" });
  };

  const exportXlsx = () => {
    const { headers, data } = buildSheet();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...data]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Attendees");
    XLSX.writeFile(wb, `${fileBase}.xlsx`);
    toast({ title: "Exported XLSX" });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
          Attendees ({deduped.length})
        </h2>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" disabled={deduped.length === 0}>
              <Download className="w-4 h-4 mr-2" /> Export
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={exportCsv}>CSV</DropdownMenuItem>
            <DropdownMenuItem onClick={exportXlsx}>XLSX</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <p className="text-sm text-gray-500 dark:text-gray-400">
        Everyone who has registered across this Nexus's events, deduplicated.
      </p>

      {loading ? (
        <div className="py-12 flex justify-center">
          <Loader size="lg" className="text-blue-600" />
        </div>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Events</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>First registered</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {deduped.map((a) => (
                  <TableRow key={a.userId}>
                    <TableCell className="font-medium text-gray-900 dark:text-gray-100">
                      {a.name}
                    </TableCell>
                    <TableCell className="text-sm text-gray-500 dark:text-gray-400">
                      {a.email || "—"}
                    </TableCell>
                    <TableCell>{a.eventIds.size}</TableCell>
                    <TableCell className="text-sm capitalize">
                      {Array.from(a.statuses).join(", ") || "—"}
                    </TableCell>
                    <TableCell className="text-sm text-gray-500 dark:text-gray-400">
                      {a.latestCreatedAt
                        ? new Date(a.latestCreatedAt).toLocaleDateString()
                        : "—"}
                    </TableCell>
                  </TableRow>
                ))}
                {deduped.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-center py-8 text-gray-500 dark:text-gray-400"
                    >
                      No attendees across this Nexus's events yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ── Settings ────────────────────────────────────────────────────────────────

function SettingsTab({
  nexus,
}: {
  nexus: NonNullable<ReturnType<typeof useNexus>["nexus"]>;
}) {
  const { toast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState(nexus.name);
  const [description, setDescription] = useState(nexus.description ?? "");
  const [gateDomainsText, setGateDomainsText] = useState(
    nexus.gateEmailDomains.join(", "),
  );
  const [gateAudience, setGateAudience] = useState(nexus.gateAudience);
  const [gateMembersOnly, setGateMembersOnly] = useState(nexus.gateMembersOnly);
  const [status, setStatus] = useState(nexus.status);
  const [saving, setSaving] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);

  const parsedDomains = useMemo(
    () =>
      gateDomainsText
        .split(/[\n,]/)
        .map((d) => d.trim().replace(/^@/, "").toLowerCase())
        .filter(Boolean),
    [gateDomainsText],
  );

  const handleSave = async () => {
    if (!name.trim()) {
      toast({ title: "Name is required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await updateNexus(nexus.id, {
        name: name.trim(),
        description: description.trim() || null,
        gateEmailDomains: parsedDomains,
        gateAudience,
        gateMembersOnly,
      });
      toast({ title: "Settings saved" });
    } catch (err: any) {
      toast({
        title: "Could not save",
        description: err?.message,
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async () => {
    const next = status === "active" ? "hidden" : "active";
    if (
      next === "hidden" &&
      !window.confirm(
        "Hide this Nexus? It and its events will disappear from the public world but stay restorable. Nothing is deleted.",
      )
    ) {
      return;
    }
    setTogglingStatus(true);
    try {
      await setNexusStatus(nexus.id, next);
      setStatus(next);
      toast({
        title: next === "hidden" ? "Nexus hidden" : "Nexus restored",
      });
    } catch (err: any) {
      toast({
        title: "Could not update status",
        description: err?.message,
        variant: "destructive",
      });
    } finally {
      setTogglingStatus(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Identity</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="settings-name">Name</Label>
            <Input
              id="settings-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="settings-desc">Description</Label>
            <Textarea
              id="settings-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Access gates</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Stored now, enforced in PRD-2.
          </p>
          <div className="space-y-2">
            <Label htmlFor="settings-domains">Allowed email domains</Label>
            <Textarea
              id="settings-domains"
              value={gateDomainsText}
              onChange={(e) => setGateDomainsText(e.target.value)}
              placeholder="acme.com, university.edu"
              rows={2}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="settings-audience">Audience</Label>
            <Select
              value={gateAudience}
              onValueChange={(v) => setGateAudience(v as typeof gateAudience)}
            >
              <SelectTrigger id="settings-audience">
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
              <Label htmlFor="settings-members-only">Members only</Label>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Restrict the Nexus's events to members.
              </p>
            </div>
            <Switch
              id="settings-members-only"
              checked={gateMembersOnly}
              onCheckedChange={setGateMembersOnly}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={saving}>
          {saving ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Save className="w-4 h-4 mr-2" />
          )}
          Save changes
        </Button>
      </div>

      <Card className="border-red-200 dark:border-red-900/60">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <SettingsIcon className="w-4 h-4" /> Visibility
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {status === "active"
              ? "This Nexus is live and public. Hiding it removes it and its events from the public world — data is preserved and you can restore it anytime. There is no hard delete."
              : "This Nexus is hidden. It and its events are not visible publicly. Restore it to bring it back."}
          </p>
          <Button
            variant={status === "active" ? "destructive" : "default"}
            onClick={handleToggleStatus}
            disabled={togglingStatus}
          >
            {togglingStatus ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : status === "active" ? (
              <EyeOff className="w-4 h-4 mr-2" />
            ) : (
              <Eye className="w-4 h-4 mr-2" />
            )}
            {status === "active" ? "Hide Nexus" : "Restore Nexus"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
