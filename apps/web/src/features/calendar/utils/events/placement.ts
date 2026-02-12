import { DateTime } from "luxon";
import {
  type EventWithTimes,
  detectOverlaps,
  getProtectedEndMs,
} from "./overlap";

/** Per-event placement result for columnOverlap mode. */
export interface ColumnPlacement {
  eventId: string;
  subColumnIndex: number;
  subColumnCount: number;
  subColumnOffset: number;
  subColumnSpan: number;
  renderOrder: number;
}

/** Extra width per "layer" when event spans under next lane (0-1 fraction of one sub-column). */
export const UNDER_SPAN = 0.6;

function eventStartMs(e: EventWithTimes): number {
  return DateTime.fromISO(e.start).toMillis();
}
function eventEndMs(e: EventWithTimes): number {
  return DateTime.fromISO(e.end).toMillis();
}

/**
 * Two-phase sub-column assignment for a single conflict group in columnOverlap mode.
 * Phase 1 (filled): place using full intervals — no overlap in time.
 * Phase 2 (protected): place using protected intervals — can stack if only overlaps after protected window.
 * Then assign subColumnOffset (0,1,2...) for events in the same sub-column that overlap in time (cascade).
 */
function placeGroupColumnOverlap(group: EventWithTimes[]): Map<string, ColumnPlacement> {
  const result = new Map<string, ColumnPlacement>();
  if (group.length === 0) return result;

  const sorted = [...group].sort((a, b) => {
    const startA = eventStartMs(a);
    const startB = eventStartMs(b);
    if (startA !== startB) return startA - startB;
    return eventEndMs(b) - eventEndMs(a);
  });

  // subColumns[colIndex] = list of events in that column, each with { event, fullEnd, protectedEnd }
  type ColEntry = { event: EventWithTimes; fullEnd: number; protectedEnd: number };
  const subColumns: ColEntry[][] = [];

  for (const event of sorted) {
    const start = eventStartMs(event);
    const fullEnd = eventEndMs(event);
    const protectedEnd = getProtectedEndMs(event);

    let placed = false;
    // Phase 1: try existing columns using full intervals
    for (let col = 0; col < subColumns.length && !placed; col++) {
      const colEvents = subColumns[col];
      const overlapsFull = colEvents.some((c) => start < c.fullEnd);
      if (!overlapsFull) {
        colEvents.push({ event, fullEnd, protectedEnd });
        placed = true;
      }
    }
    // Phase 2: try using protected intervals only (can stack)
    if (!placed) {
      for (let col = 0; col < subColumns.length && !placed; col++) {
        const colEvents = subColumns[col];
        const overlapsProtected = colEvents.some((c) => start < c.protectedEnd);
        if (!overlapsProtected) {
          colEvents.push({ event, fullEnd, protectedEnd });
          placed = true;
        }
      }
    }
    if (!placed) {
      subColumns.push([{ event, fullEnd, protectedEnd }]);
    }
  }

  const subColumnCount = subColumns.length;

  // Assign subColumnOffset for cascade (events in same column that overlap in time get 0, 1, 2...)
  for (let col = 0; col < subColumns.length; col++) {
    const colEvents = subColumns[col]
      .map((e) => e.event)
      .sort((a, b) => eventStartMs(a) - eventStartMs(b));
    let offset = 0;
    let lastEnd = 0;
    for (const event of colEvents) {
      const start = eventStartMs(event);
      if (start >= lastEnd) offset = 0;
      result.set(event.id, {
        eventId: event.id,
        subColumnIndex: col,
        subColumnCount,
        subColumnOffset: offset,
        subColumnSpan: 1,
        renderOrder: col,
      });
      offset += 1;
      const end = eventEndMs(event);
      if (end > lastEnd) lastEnd = end;
    }
  }

  // Optional: subColumnSpan — if event spans under next columns that have overlapping events
  for (let col = 0; col < subColumns.length; col++) {
    for (const { event } of subColumns[col]) {
      const start = eventStartMs(event);
      const end = eventEndMs(event);
      let span = 1;
      for (let nextCol = col + 1; nextCol < subColumns.length; nextCol++) {
        const hasOverlapInNext = subColumns[nextCol].some(
          (c) => c.event.id !== event.id && start < eventEndMs(c.event) && end > eventStartMs(c.event)
        );
        if (hasOverlapInNext) span += UNDER_SPAN;
      }
      const current = result.get(event.id)!;
      result.set(event.id, { ...current, subColumnSpan: Math.min(span, subColumnCount) });
    }
  }

  return result;
}

/**
 * Computes column placement for all events in columnOverlap mode.
 * Uses full-interval groups to partition events; within each group runs two-phase placement.
 */
export function computeColumnOverlapPlacement(events: EventWithTimes[]): Map<string, ColumnPlacement> {
  const fullGroups = detectOverlaps(events);
  const placementByEvent = new Map<string, ColumnPlacement>();

  for (const group of fullGroups) {
    if (group.length === 0) continue;
    if (group.length === 1) {
      placementByEvent.set(group[0].id, {
        eventId: group[0].id,
        subColumnIndex: 0,
        subColumnCount: 1,
        subColumnOffset: 0,
        subColumnSpan: 1,
        renderOrder: 0,
      });
      continue;
    }
    const groupPlacements = placeGroupColumnOverlap(group);
    for (const [id, placement] of groupPlacements) {
      placementByEvent.set(id, placement);
    }
  }

  return placementByEvent;
}
