import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Clock, Mic, Coffee, CalendarClock, CheckCircle2 } from "lucide-react";
import {
  fetchTimeline,
  sortTimeline,
  groupByDay,
  deriveSegmentState,
  type TimelineItem,
  type SegmentType,
  type SegmentState,
} from "@/utils/timelineRepository";

const segmentIcon = (type: SegmentType, className = "w-4 h-4") => {
  switch (type) {
    case 'speaker': return <Mic className={className} />;
    case 'break': return <Coffee className={className} />;
    case 'session': return <CalendarClock className={className} />;
    default: return <Clock className={className} />;
  }
};

const timeLabel = (item: TimelineItem): string => {
  if (!item.startTime) return 'TBD';
  const opts: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };
  const start = new Date(item.startTime).toLocaleTimeString([], opts);
  if (!item.endTime) return start;
  return `${start} – ${new Date(item.endTime).toLocaleTimeString([], opts)}`;
};

const dayHeading = (dayKey: string): string => {
  if (dayKey === 'unscheduled') return 'Unscheduled';
  const [y, m, d] = dayKey.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString([], {
    weekday: 'long', month: 'long', day: 'numeric',
  });
};

/** Short "in Xd Yh / Yh Zm / Zm" countdown, mirroring EventDetails' getTimeUntilEvent. */
const formatCountdown = (msUntil: number): string => {
  const days = Math.floor(msUntil / 86_400_000);
  const hours = Math.floor((msUntil % 86_400_000) / 3_600_000);
  const minutes = Math.floor((msUntil % 3_600_000) / 60_000);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${Math.max(minutes, 1)}m`;
};

interface EventTimelineProps {
  eventId: string;
  /** When true, a 30s tick advances the live highlight without a reload. */
  isLive: boolean;
}

/**
 * Attendee-facing run-of-show timeline (PRD-5). Renders nothing when the event
 * has no timeline, so events without one look exactly as before (FR-7).
 */
export const EventTimeline = ({ eventId, isLive }: EventTimelineProps) => {
  const [items, setItems] = useState<TimelineItem[]>([]);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    fetchTimeline(eventId)
      .then((loaded) => { if (active) setItems(loaded); })
      .catch((err) => console.error('Failed to load event timeline', err));
    return () => { active = false; };
  }, [eventId]);

  // Advance "now" only while the event is live (PRD-5 §6).
  useEffect(() => {
    if (!isLive) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, [isLive]);

  const sorted = useMemo(() => sortTimeline(items), [items]);
  const groups = useMemo(() => groupByDay(items), [items]);

  // state per item id, using the next item in flat order as the end fallback
  const stateById = useMemo(() => {
    const map = new Map<string, SegmentState>();
    sorted.forEach((item, i) => {
      map.set(item.id, deriveSegmentState(item, now, sorted[i + 1] ?? null));
    });
    return map;
  }, [sorted, now]);

  const liveItem = isLive ? sorted.find((i) => stateById.get(i.id) === 'live') : undefined;
  const nextItem = sorted.find(
    (i) => stateById.get(i.id) === 'upcoming' && i.startTime,
  );

  if (items.length === 0) return null;

  const multiDay = groups.filter((g) => g.dayKey !== 'unscheduled').length > 1;

  // Match the EventDetails dark palette (#0b0e14 / #ffffff / #a1a4a5 / #292d30).
  return (
    <section className="mt-6">
      <div className="flex items-center gap-2 mb-4">
        <Clock className="w-5 h-5 text-[#ffffff]" />
        <h3 className="font-semibold text-[#ffffff]">Timeline</h3>
      </div>

      {/* Now / Up next strip while the event is live */}
      {isLive && (liveItem || nextItem) && (
        <div className="mb-5 rounded-xl border border-[#292d30] bg-[#0b0e14] p-3 flex flex-col sm:flex-row gap-3 sm:gap-6">
          {liveItem && (
            <div className="flex items-center gap-2">
              <Badge className="bg-red-500 text-white animate-pulse">LIVE</Badge>
              <span className="text-sm font-medium text-[#ffffff]">{liveItem.title}</span>
            </div>
          )}
          {nextItem && (
            <div className="flex items-center gap-2 text-sm text-[#a1a4a5]">
              <span className="uppercase text-xs tracking-wide text-[#a1a4a5]">Up next</span>
              <span className="font-medium text-[#f0f0f0]">{nextItem.title}</span>
              {nextItem.startTime && new Date(nextItem.startTime).getTime() > now && (
                <span className="text-xs text-[#a1a4a5]">
                  in {formatCountdown(new Date(nextItem.startTime).getTime() - now)}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      <div className="space-y-6">
        {groups.map((group) => (
          <div key={group.dayKey}>
            {multiDay && (
              <h4 className="text-sm font-semibold text-[#a1a4a5] mb-3">
                {dayHeading(group.dayKey)}
              </h4>
            )}
            <ol className="relative border-l border-[#292d30] ml-2 space-y-4">
              {group.items.map((item) => {
                const state = stateById.get(item.id) ?? 'upcoming';
                const isPast = state === 'past';
                const isNowLive = state === 'live';
                return (
                  <li
                    key={item.id}
                    className={`ml-4 pl-4 py-3 rounded-lg border transition-colors ${
                      isNowLive
                        ? 'border-blue-500/60 bg-blue-500/10 shadow-sm'
                        : 'border-transparent'
                    } ${isPast ? 'opacity-50' : ''}`}
                  >
                    <span
                      className={`absolute -left-[9px] mt-1 flex h-4 w-4 items-center justify-center rounded-full ${
                        isNowLive
                          ? 'bg-blue-500 text-white'
                          : isPast
                            ? 'bg-[#292d30] text-[#a1a4a5]'
                            : 'bg-[#0b0e14] border border-[#292d30] text-[#a1a4a5]'
                      }`}
                    >
                      {isPast ? <CheckCircle2 className="w-3 h-3" /> : segmentIcon(item.segmentType, 'w-2.5 h-2.5')}
                    </span>

                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-[#ffffff]">{item.title}</span>
                          {isNowLive && <Badge className="bg-red-500 text-white animate-pulse text-[10px]">LIVE</Badge>}
                        </div>
                        {item.speakerName && (
                          <div className="mt-0.5 flex items-center gap-1.5 text-sm text-[#a1a4a5]">
                            <Mic className="w-3.5 h-3.5" />
                            {item.speakerName}
                          </div>
                        )}
                        {item.description && (
                          <p className="mt-1 text-sm text-[#a1a4a5]">{item.description}</p>
                        )}
                      </div>
                      <span className="flex-shrink-0 text-xs text-[#a1a4a5] whitespace-nowrap">
                        {timeLabel(item)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
};

export default EventTimeline;
