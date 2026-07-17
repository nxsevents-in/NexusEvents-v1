import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { NotificationService } from "@/utils/notificationService";
import { Users, UserPlus, ArrowUpCircle, Trash2, Loader2 } from "lucide-react";
import {
  fetchWaitlist,
  fetchWaitlistConfig,
  fetchAttendeeCount,
  fetchWaitlistProfiles,
  findUserByEmail,
  setWaitlistConfig,
  promoteFromWaitlist,
  expireAndRepromote,
  removeFromWaitlist,
  manualOverCapacityAdd,
  type WaitlistEntry,
  type WaitlistMode,
  type WaitlistUser,
} from "@/utils/waitlistRepository";

const STATUS_STYLE: Record<string, string> = {
  waiting: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  offered: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  promoted: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
  expired: "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400",
  cancelled: "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400",
  declined: "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400",
};

interface WaitlistManagerProps {
  eventId: string;
  capacity: number | null;
}

/**
 * Host waitlist console (PRD-6): configure the waitlist, view the ordered queue,
 * promote the next person when a seat frees, remove entries, and manually add an
 * attendee over capacity (gated by `allow_over_capacity`).
 */
export const WaitlistManager = ({ eventId, capacity }: WaitlistManagerProps) => {
  const { toast } = useToast();

  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState<WaitlistMode>("auto");
  const [claimWindow, setClaimWindow] = useState<number>(30);
  const [allowOver, setAllowOver] = useState(false);

  const [entries, setEntries] = useState<WaitlistEntry[]>([]);
  const [profiles, setProfiles] = useState<Record<string, WaitlistUser>>({});
  const [attendeeCount, setAttendeeCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [promoting, setPromoting] = useState(false);
  const [addEmail, setAddEmail] = useState("");
  const [adding, setAdding] = useState(false);

  const load = async () => {
    const [cfg, list, count] = await Promise.all([
      fetchWaitlistConfig(eventId),
      fetchWaitlist(eventId),
      fetchAttendeeCount(eventId),
    ]);
    setEnabled(cfg.waitlistEnabled);
    setMode(cfg.waitlistMode);
    setClaimWindow(cfg.waitlistClaimWindowMinutes ?? 30);
    setAllowOver(cfg.allowOverCapacity);
    setEntries(list);
    setAttendeeCount(count);
    setProfiles(await fetchWaitlistProfiles(list.map((e) => e.userId)));
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    // Reconcile first: fill freed seats (auto mode, e.g. after a capacity raise)
    // and expire lapsed offers (claim mode). Safe no-op when nothing applies.
    expireAndRepromote(eventId)
      .catch((err) => console.warn("Waitlist reconcile skipped", err))
      .then(() => load())
      .catch((err) => console.error("Failed to load waitlist", err))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  const waitingCount = entries.filter((e) => e.status === "waiting").length;
  const freeSeat = capacity == null || capacity <= 0 || attendeeCount < capacity;

  const handleSave = async () => {
    setSaving(true);
    try {
      await setWaitlistConfig(eventId, {
        waitlistEnabled: enabled,
        waitlistMode: mode,
        waitlistClaimWindowMinutes: mode === "claim" ? claimWindow : null,
        allowOverCapacity: allowOver,
      });
      toast({ title: "Waitlist settings saved" });
    } catch (err: any) {
      toast({ title: "Couldn't save settings", description: err?.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handlePromoteNext = async () => {
    setPromoting(true);
    try {
      const promoted = await promoteFromWaitlist(eventId);
      if (promoted) {
        const who = profiles[promoted.userId]?.fullName ?? "Next in line";
        if (promoted.status === "offered") {
          NotificationService.notifyWaitlistOffer(eventId, promoted.userId).catch(() => {});
        } else if (promoted.status === "promoted") {
          NotificationService.notifyWaitlistPromoted(eventId, promoted.userId).catch(() => {});
        }
        toast({
          title: mode === "claim" ? "Offer sent" : "Attendee promoted",
          description: mode === "claim" ? `${who} has been offered the open spot.` : `${who} is now registered.`,
        });
      } else {
        toast({ title: "Nothing to promote", description: freeSeat ? "The waitlist is empty." : "No free seats available." });
      }
      await load();
    } catch (err: any) {
      toast({ title: "Couldn't promote", description: err?.message, variant: "destructive" });
    } finally {
      setPromoting(false);
    }
  };

  const handleRemove = async (entry: WaitlistEntry) => {
    setBusyId(entry.id);
    try {
      await removeFromWaitlist(entry.id);
      await load();
    } catch (err: any) {
      toast({ title: "Couldn't remove", description: err?.message, variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const handleManualAdd = async () => {
    const email = addEmail.trim();
    if (!email) return;
    setAdding(true);
    try {
      const found = await findUserByEmail(email);
      if (!found) {
        toast({ title: "No user found", description: `No account with email ${email}.`, variant: "destructive" });
        return;
      }
      await manualOverCapacityAdd(eventId, found.userId);
      setAddEmail("");
      await load();
      toast({ title: "Attendee added", description: `${found.fullName ?? email} was registered over capacity.` });
    } catch (err: any) {
      const msg = String(err?.message ?? "");
      toast({
        title: "Couldn't add attendee",
        description: msg.includes("duplicate") ? "That user is already registered." : msg,
        variant: "destructive",
      });
    } finally {
      setAdding(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
      </div>
    );
  }

  const displayName = (userId: string) => profiles[userId]?.fullName ?? profiles[userId]?.email ?? "Unknown user";

  return (
    <div className="space-y-6">
      {/* Settings */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-800 p-4 sm:p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-gray-900 dark:text-white">Waitlist</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">Let people queue when the event is full.</p>
          </div>
          <Switch checked={enabled} onCheckedChange={setEnabled} />
        </div>

        {enabled && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>When a seat frees</Label>
              <Select value={mode} onValueChange={(v) => setMode(v as WaitlistMode)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">Auto-register the next person</SelectItem>
                  <SelectItem value="claim">Send a timed claim offer</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {mode === "claim" && (
              <div className="space-y-1.5">
                <Label>Claim window (minutes)</Label>
                <Input
                  type="number"
                  min={1}
                  value={claimWindow}
                  onChange={(e) => setClaimWindow(Math.max(1, Number(e.target.value) || 1))}
                />
              </div>
            )}

            <div className="flex items-center justify-between sm:col-span-2">
              <div>
                <Label>Allow manual over-capacity add</Label>
                <p className="text-xs text-gray-500 dark:text-gray-400">Register specific people beyond the capacity limit.</p>
              </div>
              <Switch checked={allowOver} onCheckedChange={setAllowOver} />
            </div>
          </div>
        )}

        <Button onClick={handleSave} disabled={saving}>
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save settings"}
        </Button>
      </div>

      {/* Stats + promote */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-800 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4 text-sm">
            <span className="flex items-center gap-1.5 text-gray-600 dark:text-gray-300">
              <Users className="w-4 h-4" />
              {attendeeCount}{capacity ? ` / ${capacity}` : ""} registered
            </span>
            <span className="text-gray-600 dark:text-gray-300">{waitingCount} waiting</span>
          </div>
          <Button
            variant="outline"
            onClick={handlePromoteNext}
            disabled={promoting || waitingCount === 0 || !freeSeat}
            title={!freeSeat ? "No free seats" : waitingCount === 0 ? "No one waiting" : undefined}
          >
            {promoting ? <Loader2 className="w-4 h-4 animate-spin" /> : <><ArrowUpCircle className="w-4 h-4 mr-1.5" /> Promote next</>}
          </Button>
        </div>
      </div>

      {/* Manual over-capacity add */}
      {allowOver && (
        <div className="rounded-xl border border-gray-200 dark:border-gray-800 p-4 sm:p-6 space-y-3">
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-gray-500" />
            <h4 className="font-medium text-gray-900 dark:text-white">Add attendee over capacity</h4>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              type="email"
              placeholder="attendee@email.com"
              value={addEmail}
              onChange={(e) => setAddEmail(e.target.value)}
              className="flex-1"
            />
            <Button onClick={handleManualAdd} disabled={adding || !addEmail.trim()}>
              {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : "Add"}
            </Button>
          </div>
        </div>
      )}

      {/* Queue */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
        {entries.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">No one on the waitlist yet.</div>
        ) : (
          <ul className="divide-y divide-gray-200 dark:divide-gray-800">
            {entries.map((entry, i) => (
              <li key={entry.id} className="flex items-center gap-3 p-3 sm:p-4">
                <span className="w-6 shrink-0 text-center text-sm font-medium text-gray-400">
                  {entry.status === "waiting" ? i + 1 : "—"}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-gray-900 dark:text-white">{displayName(entry.userId)}</div>
                  {profiles[entry.userId]?.email && (
                    <div className="truncate text-xs text-gray-500 dark:text-gray-400">{profiles[entry.userId]?.email}</div>
                  )}
                </div>
                <Badge className={STATUS_STYLE[entry.status] ?? STATUS_STYLE.waiting}>{entry.status}</Badge>
                {(entry.status === "waiting" || entry.status === "offered") && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemove(entry)}
                    disabled={busyId === entry.id}
                    title="Remove from waitlist"
                  >
                    {busyId === entry.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4 text-red-500" />}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default WaitlistManager;
