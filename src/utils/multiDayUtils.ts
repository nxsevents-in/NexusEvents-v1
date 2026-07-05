/**
 * Utility functions for multi-day event support.
 * An event is considered multi-day if start_date and end_date fall on different calendar days.
 */

export interface EventDay {
  dayNumber: number;
  date: Date;
  label: string; // e.g. "Day 1 · Sat, Mar 21"
}

/**
 * Returns the number of calendar days the event spans.
 * A same-day event returns 1.
 */
export function getEventDayCount(startDate: string | Date, endDate: string | Date): number {
  const start = new Date(startDate);
  const end = new Date(endDate);

  // Normalize to start-of-day in local timezone
  const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());

  const diffMs = endDay.getTime() - startDay.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  return Math.max(1, diffDays + 1);
}

/**
 * Returns true if the event spans more than one calendar day.
 */
export function isMultiDayEvent(startDate: string | Date, endDate: string | Date): boolean {
  return getEventDayCount(startDate, endDate) > 1;
}

/**
 * Returns an array of EventDay objects for each day of the event.
 */
export function getEventDayDates(startDate: string | Date, endDate: string | Date): EventDay[] {
  const count = getEventDayCount(startDate, endDate);
  const start = new Date(startDate);
  const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());

  const days: EventDay[] = [];
  for (let i = 0; i < count; i++) {
    const date = new Date(startDay);
    date.setDate(startDay.getDate() + i);

    const label = `Day ${i + 1} · ${date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    })}`;

    days.push({ dayNumber: i + 1, date, label });
  }

  return days;
}

/**
 * Returns the current event day number (1-based) based on today's date.
 * If before the event, returns 1. If after the event, returns the last day.
 */
export function getCurrentEventDay(startDate: string | Date, endDate: string | Date): number {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const start = new Date(startDate);
  const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());

  const diffMs = today.getTime() - startDay.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  const totalDays = getEventDayCount(startDate, endDate);

  if (diffDays < 0) return 1; // Before event
  if (diffDays >= totalDays) return totalDays; // After event

  return diffDays + 1; // Current day (1-based)
}
