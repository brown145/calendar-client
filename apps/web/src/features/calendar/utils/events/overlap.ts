import { DateTime } from "luxon";

/** Event shape used for overlap/layout; requires id and start/end times. */
export interface EventWithTimes {
  id: string;
  start: string;
  end: string;
}

/**
 * Represents a group of overlapping events that will share columns in the HourGrid.
 */
export type ConflictGroup = EventWithTimes[];

/** First N minutes of each event used for "protected" conflict in columnOverlap mode. */
export const PROTECT_DURATION_MS = 30 * 60 * 1000;
/** Minimum event duration (ms) for very short events when computing protected end. */
export const MIN_DURATION_MS = 60 * 1000;

/**
 * Returns the end of the "protected" interval for an event: min(event.end, event.start + PROTECT_DURATION_MS),
 * with a floor of event.start + MIN_DURATION_MS for very short events.
 */
export function getProtectedEndMs(event: EventWithTimes): number {
  const start = DateTime.fromISO(event.start).toMillis();
  const end = DateTime.fromISO(event.end).toMillis();
  if (!DateTime.fromISO(event.start).isValid || !DateTime.fromISO(event.end).isValid) {
    return end;
  }
  const duration = end - start;
  const protectEnd = start + Math.min(PROTECT_DURATION_MS, Math.max(MIN_DURATION_MS, duration));
  return Math.min(end, protectEnd);
}

/**
 * Detects overlapping events for a single day (or single column) and returns
 * conflict groups. Events in the same group overlap in time and need column assignment.
 * Used only by HourGrid layout.
 *
 * Simple approach: sort by start, then build groups by checking overlap with
 * the latest end time in the current group.
 */
export function detectOverlaps(events: EventWithTimes[]): ConflictGroup[] {
  if (events.length === 0) return [];

  const sorted = [...events].sort((a, b) => {
    const tA = DateTime.fromISO(a.start).toMillis();
    const tB = DateTime.fromISO(b.start).toMillis();
    return tA - tB;
  });

  const groups: ConflictGroup[] = [];
  let currentGroup: EventWithTimes[] = [];
  let currentEnd = 0;

  for (const event of sorted) {
    const start = DateTime.fromISO(event.start).toMillis();
    const end = DateTime.fromISO(event.end).toMillis();
    if (!DateTime.fromISO(event.start).isValid || !DateTime.fromISO(event.end).isValid) {
      continue;
    }

    if (currentGroup.length === 0 || start >= currentEnd) {
      if (currentGroup.length > 0) {
        groups.push(currentGroup);
      }
      currentGroup = [event];
      currentEnd = end;
    } else {
      currentGroup.push(event);
      if (end > currentEnd) {
        currentEnd = end;
      }
    }
  }

  if (currentGroup.length > 0) {
    groups.push(currentGroup);
  }

  return groups;
}

/**
 * Detects overlapping events using protected intervals (first PROTECT_DURATION_MS of each event).
 * Same algorithm as detectOverlaps but groups by protected-end overlap for columnOverlap mode.
 */
export function detectOverlapsWithProtectedInterval(events: EventWithTimes[]): ConflictGroup[] {
  if (events.length === 0) return [];

  const sorted = [...events].sort((a, b) => {
    const tA = DateTime.fromISO(a.start).toMillis();
    const tB = DateTime.fromISO(b.start).toMillis();
    return tA - tB;
  });

  const groups: ConflictGroup[] = [];
  let currentGroup: EventWithTimes[] = [];
  let currentProtectedEnd = 0;

  for (const event of sorted) {
    const start = DateTime.fromISO(event.start).toMillis();
    const protectedEnd = getProtectedEndMs(event);
    if (!DateTime.fromISO(event.start).isValid || !DateTime.fromISO(event.end).isValid) {
      continue;
    }

    if (currentGroup.length === 0 || start >= currentProtectedEnd) {
      if (currentGroup.length > 0) {
        groups.push(currentGroup);
      }
      currentGroup = [event];
      currentProtectedEnd = protectedEnd;
    } else {
      currentGroup.push(event);
      if (protectedEnd > currentProtectedEnd) {
        currentProtectedEnd = protectedEnd;
      }
    }
  }

  if (currentGroup.length > 0) {
    groups.push(currentGroup);
  }

  return groups;
}

/**
 * Assigns a column index to each event within a conflict group (0, 1, 2, ...).
 * Overlapping events get different columns. Returns a Map of event id -> column index.
 */
export function assignConflictColumns(groups: ConflictGroup[]): Map<string, number> {
  const columnByEvent = new Map<string, number>();

  for (const group of groups) {
    if (group.length === 0) continue;

    // Sort by start then end (longer events first so they get lower column index)
    const sorted = [...group].sort((a, b) => {
      const startA = DateTime.fromISO(a.start).toMillis();
      const startB = DateTime.fromISO(b.start).toMillis();
      if (startA !== startB) return startA - startB;
      const endA = DateTime.fromISO(a.end).toMillis();
      const endB = DateTime.fromISO(b.end).toMillis();
      return endB - endA; // descending by end
    });

    const columnsEnd: number[] = [];

    for (const event of sorted) {
      const start = DateTime.fromISO(event.start).toMillis();
      const end = DateTime.fromISO(event.end).toMillis();
      let col = 0;
      while (col < columnsEnd.length && start < columnsEnd[col]) {
        col++;
      }
      if (col === columnsEnd.length) {
        columnsEnd.push(end);
      } else {
        columnsEnd[col] = end;
      }
      columnByEvent.set(event.id, col);
    }
  }

  return columnByEvent;
}
