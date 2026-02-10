import { DateTime } from "luxon";

/** Minimal event shape for grouping; extended by CalendarEventLike etc. */
export interface EventLike {
  id: string;
  start: string;
  end: string;
  allDay: boolean;
}

/**
 * Groups events by day within a date range.
 * Returns a Map of date key (ISODate string) to events on that day.
 */
export function groupByDay<T extends EventLike>(
  events: T[],
  startDate: DateTime,
  endDate: DateTime
): Map<string, T[]> {
  const map = new Map<string, T[]>();
  let current = startDate.startOf("day");
  const endDay = endDate.startOf("day");

  while (current <= endDay) {
    const key = current.toISODate() ?? "";
    map.set(key, []);
    current = current.plus({ days: 1 });
  }

  for (const event of events) {
    const eventStart = DateTime.fromISO(event.start);
    const eventEnd = DateTime.fromISO(event.end);
    if (!eventStart.isValid || !eventEnd.isValid) continue;

    let day = eventStart.startOf("day");
    const lastDay = eventEnd.startOf("day");

    while (day <= lastDay) {
      const key = day.toISODate() ?? "";
      const existing = map.get(key);
      if (existing) {
        existing.push(event);
      } else {
        map.set(key, [event]);
      }
      day = day.plus({ days: 1 });
    }
  }

  return map;
}

/**
 * Splits events into all-day and timed (non-all-day) arrays.
 * Used for HourGrid: all-day in top bar, timed in the grid.
 */
export function groupAllDayVsTimed<T extends EventLike>(events: T[]): {
  allDay: T[];
  timed: T[];
} {
  const allDay: T[] = [];
  const timed: T[] = [];
  for (const event of events) {
    if (event.allDay) {
      allDay.push(event);
    } else {
      timed.push(event);
    }
  }
  return { allDay, timed };
}
