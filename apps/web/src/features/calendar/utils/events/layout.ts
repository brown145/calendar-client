import { DateTime } from "luxon";
import {
  detectOverlaps,
  assignConflictColumns,
  type EventWithTimes,
} from "./overlap";

export interface HourGridSlot {
  eventId: string;
  /** 0-1, position from top of day column */
  top: number;
  /** 0-1, height of block */
  height: number;
  /** 0-1, position from left of column */
  left: number;
  /** 0-1, width of block */
  width: number;
}

const MINUTES_PER_DAY = 24 * 60;

/**
 * Computes visual layout for timed events in a single day column.
 * dayStart should be start of that day; dayEnd can be end of day or a custom end.
 * Returns slots with top/height/left/width in 0-1 units for the day column.
 */
export function computeHourGridLayout(
  events: EventWithTimes[],
  dayStart: DateTime,
  dayEnd: DateTime = dayStart.endOf("day")
): HourGridSlot[] {
  if (events.length === 0) return [];

  const startMs = dayStart.toMillis();
  const endMs = dayEnd.toMillis();
  const totalMs = endMs - startMs;
  if (totalMs <= 0) return [];

  const groups = detectOverlaps(events);
  const columnByEvent = assignConflictColumns(groups);

  const maxCols = Math.max(
    1,
    ...Array.from(columnByEvent.values()).map((c) => c + 1)
  );

  const slots: HourGridSlot[] = [];

  for (const event of events) {
    const eventStart = DateTime.fromISO(event.start);
    const eventEnd = DateTime.fromISO(event.end);
    if (!eventStart.isValid || !eventEnd.isValid) continue;

    const top = (eventStart.toMillis() - startMs) / totalMs;
    const height = (eventEnd.toMillis() - eventStart.toMillis()) / totalMs;

    const col = columnByEvent.get(event.id) ?? 0;
    const left = col / maxCols;
    const width = 1 / maxCols;

    slots.push({
      eventId: event.id,
      top: Math.max(0, Math.min(1, top)),
      height: Math.max(0, Math.min(1 - top, height)),
      left,
      width,
    });
  }

  return slots;
}

/**
 * Converts a duration in minutes to a height ratio (0-1) for a single day.
 */
export function minutesToHeightRatio(minutes: number): number {
  return minutes / MINUTES_PER_DAY;
}
