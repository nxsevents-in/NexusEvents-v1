import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { Plus, Trash2, GripVertical, Clock, Mic, Coffee, CalendarClock, Loader2 } from "lucide-react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  fetchTimeline,
  upsertTimelineItem,
  deleteTimelineItem,
  type TimelineItem,
  type SegmentType,
} from "@/utils/timelineRepository";

// ── datetime-local <-> ISO helpers ──────────────────────────────────────────
const pad = (n: number) => String(n).padStart(2, '0');

/** ISO string → `YYYY-MM-DDTHH:mm` in the viewer's local time (for <input>). */
const isoToLocalInput = (iso: string | null): string => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** Local `YYYY-MM-DDTHH:mm` → ISO string (null when empty). */
const localInputToIso = (val: string): string | null =>
  val ? new Date(val).toISOString() : null;

const SEGMENT_OPTIONS: { value: SegmentType; label: string }[] = [
  { value: 'session', label: 'Session' },
  { value: 'speaker', label: 'Speaker' },
  { value: 'break', label: 'Break' },
  { value: 'other', label: 'Other' },
];

const segmentIcon = (type: SegmentType) => {
  switch (type) {
    case 'speaker': return <Mic className="w-4 h-4" />;
    case 'break': return <Coffee className="w-4 h-4" />;
    case 'session': return <CalendarClock className="w-4 h-4" />;
    default: return <Clock className="w-4 h-4" />;
  }
};

/** A local, possibly-unsaved timeline row. New rows carry a `temp-` id. */
type DraftItem = TimelineItem;

const isNew = (id: string) => id.startsWith('temp-');

const blankDraft = (order: number): DraftItem => ({
  id: `temp-${Date.now()}-${order}`,
  eventId: '',
  title: '',
  description: null,
  speakerName: null,
  speakerAvatarUrl: null,
  startTime: null,
  endTime: null,
  displayOrder: order,
  segmentType: 'session',
});

interface SortableSegmentProps {
  item: DraftItem;
  index: number;
  update: (index: number, patch: Partial<DraftItem>) => void;
  remove: (index: number) => void;
}

const SortableSegment = ({ item, index, update, remove }: SortableSegmentProps) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 'auto',
    opacity: isDragging ? 0.5 : 1,
    position: 'relative' as const,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="p-3 bg-white/20 dark:bg-gray-700/20 rounded-lg border border-gray-100/30 dark:border-gray-600/30"
    >
      <div className="flex items-start gap-3">
        <div
          className="flex-shrink-0 mt-2 cursor-grab active:cursor-grabbing hover:text-gray-600 dark:hover:text-gray-300"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="w-4 h-4 text-gray-400" />
        </div>

        <div className="flex-1 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Title</label>
              <Input
                value={item.title}
                onChange={(e) => update(index, { title: e.target.value })}
                placeholder="e.g., Keynote, Lunch break"
                className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 text-sm h-8 text-gray-900 dark:text-gray-100"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Type</label>
              <Select
                value={item.segmentType}
                onValueChange={(value: SegmentType) => update(index, { segmentType: value })}
              >
                <SelectTrigger className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 text-sm h-8 text-gray-900 dark:text-gray-100">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SEGMENT_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Start (optional)</label>
              <Input
                type="datetime-local"
                value={isoToLocalInput(item.startTime)}
                onChange={(e) => update(index, { startTime: localInputToIso(e.target.value) })}
                className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 text-sm h-8 text-gray-900 dark:text-gray-100"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">End (optional)</label>
              <Input
                type="datetime-local"
                value={isoToLocalInput(item.endTime)}
                onChange={(e) => update(index, { endTime: localInputToIso(e.target.value) })}
                className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 text-sm h-8 text-gray-900 dark:text-gray-100"
              />
            </div>
          </div>

          {(item.segmentType === 'speaker' || item.speakerName) && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Speaker (optional)</label>
              <Input
                value={item.speakerName ?? ''}
                onChange={(e) => update(index, { speakerName: e.target.value || null })}
                placeholder="e.g., Ada Lovelace"
                className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 text-sm h-8 text-gray-900 dark:text-gray-100"
              />
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Description (optional)</label>
            <Textarea
              value={item.description ?? ''}
              onChange={(e) => update(index, { description: e.target.value || null })}
              placeholder="Optional detail shown under the segment"
              className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 text-sm min-h-[56px] text-gray-900 dark:text-gray-100"
            />
          </div>

          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
              {segmentIcon(item.segmentType)}
              {item.startTime
                ? new Date(item.startTime).toLocaleString()
                : 'Unscheduled'}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => remove(index)}
              className="text-red-600 hover:text-red-700 h-8 w-8 p-0"
            >
              <Trash2 className="w-3 h-3" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface TimelineManagerProps {
  eventId: string;
}

/**
 * Host editor for an event's run-of-show timeline (PRD-5). Self-contained:
 * loads via {@link fetchTimeline}, edits locally, and persists all changes on
 * Save (insert temp rows, update existing, delete removed). Drag-to-reorder
 * reuses the @dnd-kit pattern from CustomFieldsManager.
 */
export const TimelineManager = ({ eventId }: TimelineManagerProps) => {
  const { toast } = useToast();
  const [items, setItems] = useState<DraftItem[]>([]);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const loaded = await fetchTimeline(eventId);
        if (active) setItems(loaded);
      } catch (err) {
        console.error('Failed to load timeline', err);
        if (active) toast({ title: 'Could not load timeline', variant: 'destructive' });
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [eventId, toast]);

  const update = (index: number, patch: Partial<DraftItem>) => {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)));
    setDirty(true);
  };

  const remove = (index: number) => {
    setItems((prev) => {
      const target = prev[index];
      if (target && !isNew(target.id)) setDeletedIds((d) => [...d, target.id]);
      return prev.filter((_, i) => i !== index);
    });
    setDirty(true);
  };

  const addSegment = () => {
    setItems((prev) => [...prev, blankDraft(prev.length)]);
    setDirty(true);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setItems((prev) => {
      const oldIndex = prev.findIndex((i) => i.id === active.id);
      const newIndex = prev.findIndex((i) => i.id === over.id);
      if (oldIndex === -1 || newIndex === -1) return prev;
      return arrayMove(prev, oldIndex, newIndex);
    });
    setDirty(true);
  };

  const save = async () => {
    if (items.some((i) => !i.title.trim())) {
      toast({ title: 'Every segment needs a title', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      for (let index = 0; index < items.length; index++) {
        const it = items[index];
        await upsertTimelineItem(
          eventId,
          {
            title: it.title.trim(),
            description: it.description,
            speakerName: it.speakerName,
            speakerAvatarUrl: it.speakerAvatarUrl,
            startTime: it.startTime,
            endTime: it.endTime,
            displayOrder: index,
            segmentType: it.segmentType,
          },
          isNew(it.id) ? null : it.id,
        );
      }
      for (const id of deletedIds) {
        await deleteTimelineItem(id);
      }
      const reloaded = await fetchTimeline(eventId);
      setItems(reloaded);
      setDeletedIds([]);
      setDirty(false);
      toast({ title: 'Timeline saved' });
    } catch (err) {
      console.error('Failed to save timeline', err);
      toast({ title: 'Could not save timeline', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white/30 dark:bg-gray-800/30 backdrop-blur-md rounded-2xl p-3 lg:p-4 shadow-sm border border-gray-100/20 dark:border-gray-700/20">
      <div className="space-y-3 lg:space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Clock className="w-4 h-4 text-gray-500 dark:text-gray-400" />
            <span className="font-semibold text-gray-900 dark:text-gray-100 text-sm lg:text-base">Timeline</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              onClick={addSegment}
              size="sm"
              variant="outline"
              className="h-8 px-3 text-xs"
            >
              <Plus className="w-3 h-3 mr-1" />
              Add Segment
            </Button>
            <Button
              onClick={save}
              size="sm"
              disabled={!dirty || saving}
              className="bg-gray-600 hover:bg-gray-700 text-white h-8 px-3 text-xs"
            >
              {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Save'}
            </Button>
          </div>
        </div>

        <p className="text-xs text-gray-600 dark:text-gray-400">
          Build the run-of-show attendees see on the event page. Segments with a start time go live during the event; leave the time blank for "TBD".
        </p>

        {loading ? (
          <div className="text-center py-6 text-gray-500 dark:text-gray-400">
            <Loader2 className="w-5 h-5 mx-auto animate-spin" />
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-6 text-gray-500 dark:text-gray-400">
            <Clock className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">No timeline yet.</p>
            <p className="text-xs">Click "Add Segment" to build the agenda.</p>
          </div>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-3">
                {items.map((item, index) => (
                  <SortableSegment
                    key={item.id}
                    item={item}
                    index={index}
                    update={update}
                    remove={remove}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </div>
    </div>
  );
};

export default TimelineManager;
