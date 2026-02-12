import { DateTime } from "luxon";
import {
  detectOverlaps,
  assignConflictColumns,
  type EventWithTimes,
} from "./overlap";
import { computeColumnOverlapPlacement } from "./placement";

/** How overlapping events are laid out in the day grid. */
export type EventLayoutMode = "column" | "columnOverlap" | "none";

export interface HourGridLayoutOptions {
  mode?: EventLayoutMode;
  /** When true, reserve space between sub-columns (see GUTTER_WIDTH_PERCENT). */
  gutters?: boolean;
  /** When true, reserve whitespace on left and right of each day column (see COLUMN_PADDING_PERCENT). */
  columnPadding?: boolean;
}

/** Gutter between sub-columns as fraction of column width (0–1). Matches reference constant 2.5%. */
export const GUTTER_WIDTH_PERCENT = 0.025;

/** Reserved whitespace on left and right of each day column as fraction of column width (0–1). Used when columnPadding is true. */
export const COLUMN_PADDING_PERCENT = 0.025;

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
  /** 0-1, cascade offset (columnOverlap mode); applied as horizontal shift and width reduction */
  floatOffset?: number;
  /** Draw order for stacking (lower drawn first). */
  renderOrder?: number;
}

/** Minimum height ratio (0-1) for very short events so they stay visible/tappable. */
export const MIN_EVENT_HEIGHT_RATIO = 0.02;
/** Per-stack-level horizontal offset as fraction of column width (columnOverlap cascade). */
export const CASCADE_OFFSET_RATIO = 0.09;

const MINUTES_PER_DAY = 24 * 60;

/**
 * When columnPadding is true, insets left/width so events sit within reserved column whitespace.
 */
function applyColumnPadding(
  left: number,
  width: number,
  columnPadding: boolean
): { left: number; width: number } {
  if (!columnPadding) return { left, width };
  const pad = COLUMN_PADDING_PERCENT;
  const usable = 1 - 2 * pad;
  return {
    left: pad + left * usable,
    width: width * usable,
  };
}

/**
 * Given sub-column index, count, and optional span, returns left and width in 0-1.
 * When gutters is true, reserves GUTTER_WIDTH_PERCENT between each sub-column.
 */
function leftWidthWithGutters(
  subColumnIndex: number,
  subColumnCount: number,
  subColumnSpan: number,
  gutters: boolean
): { left: number; width: number } {
  if (subColumnCount <= 0) return { left: 0, width: 1 };
  if (subColumnCount === 1) return { left: 0, width: 1 };

  if (!gutters) {
    return {
      left: subColumnIndex / subColumnCount,
      width: Math.min(subColumnSpan / subColumnCount, 1 - subColumnIndex / subColumnCount),
    };
  }

  const gutter = GUTTER_WIDTH_PERCENT;
  const totalGutter = (subColumnCount - 1) * gutter;
  const usable = 1 - totalGutter;
  const widthPerCol = usable / subColumnCount;
  const left = subColumnIndex * (widthPerCol + gutter);
  const width = Math.min(
    subColumnSpan * widthPerCol + (subColumnSpan - 1) * gutter,
    1 - left
  );
  return { left, width };
}

/**
 * Clip an event's start/end to the current day window.
 * Returns { segmentStart, segmentEnd } in ms, or null if the event doesn't intersect the day.
 */
function clipEventToDay(
  eventStart: DateTime,
  eventEnd: DateTime,
  dayStart: DateTime,
  dayEnd: DateTime
): { segmentStartMs: number; segmentEndMs: number } | null {
  const segStart = eventStart > dayStart ? eventStart : dayStart;
  const segEnd = eventEnd < dayEnd ? eventEnd : dayEnd;
  if (segEnd <= segStart) return null;
  return {
    segmentStartMs: segStart.toMillis(),
    segmentEndMs: segEnd.toMillis(),
  };
}

/**
 * Computes visual layout for timed events in a single day column.
 * dayStart should be start of that day; dayEnd can be end of day or a custom end.
 * Multi-day events are clipped to the day window so each day shows only that day's segment.
 * Returns slots with top/height/left/width in 0-1 units for the day column.
 * When options.mode === "columnOverlap", slots include floatOffset and renderOrder for cascade stacking.
 * When options.mode === "none", no conflict detection; every event is full width.
 */
export function computeHourGridLayout(
  events: EventWithTimes[],
  dayStart: DateTime,
  dayEnd: DateTime = dayStart.endOf("day"),
  options?: HourGridLayoutOptions
): HourGridSlot[] {
  if (events.length === 0) return [];

  const startMs = dayStart.toMillis();
  const endMs = dayEnd.toMillis();
  const totalMs = endMs - startMs;
  if (totalMs <= 0) return [];

  const mode = options?.mode ?? "column";
  const gutters = options?.gutters ?? false;
  const columnPadding = options?.columnPadding ?? false;

  if (mode === "none") {
    const slots: HourGridSlot[] = [];
    const { left, width } = applyColumnPadding(0, 1, columnPadding);
    for (const event of events) {
      const eventStart = DateTime.fromISO(event.start);
      const eventEnd = DateTime.fromISO(event.end);
      if (!eventStart.isValid || !eventEnd.isValid) continue;

      const seg = clipEventToDay(eventStart, eventEnd, dayStart, dayEnd);
      if (!seg) continue;

      const top = (seg.segmentStartMs - startMs) / totalMs;
      let height = (seg.segmentEndMs - seg.segmentStartMs) / totalMs;
      height = Math.max(MIN_EVENT_HEIGHT_RATIO, Math.min(1 - top, height));

      slots.push({
        eventId: event.id,
        top: Math.max(0, Math.min(1, top)),
        height,
        left,
        width,
        renderOrder: 0,
      });
    }
    return slots;
  }

  if (mode === "columnOverlap") {
    const placementByEvent = computeColumnOverlapPlacement(events);
    const slots: HourGridSlot[] = [];

    for (const event of events) {
      const eventStart = DateTime.fromISO(event.start);
      const eventEnd = DateTime.fromISO(event.end);
      if (!eventStart.isValid || !eventEnd.isValid) continue;

      const seg = clipEventToDay(eventStart, eventEnd, dayStart, dayEnd);
      if (!seg) continue;

      const top = (seg.segmentStartMs - startMs) / totalMs;
      let height = (seg.segmentEndMs - seg.segmentStartMs) / totalMs;
      height = Math.max(MIN_EVENT_HEIGHT_RATIO, Math.min(1 - top, height));

      const placement = placementByEvent.get(event.id);
      if (!placement) {
        const { left, width } = applyColumnPadding(0, 1, columnPadding);
        slots.push({
          eventId: event.id,
          top: Math.max(0, Math.min(1, top)),
          height,
          left,
          width,
          renderOrder: 0,
        });
        continue;
      }

      const { subColumnIndex, subColumnCount, subColumnOffset, subColumnSpan, renderOrder } = placement;
      const raw = leftWidthWithGutters(
        subColumnIndex,
        subColumnCount,
        subColumnSpan,
        gutters
      );
      const { left, width } = applyColumnPadding(raw.left, raw.width, columnPadding);
      const floatOffset = subColumnOffset * CASCADE_OFFSET_RATIO;

      slots.push({
        eventId: event.id,
        top: Math.max(0, Math.min(1, top)),
        height,
        left,
        width,
        floatOffset,
        renderOrder,
      });
    }

    return slots;
  }

  // column mode (default): each conflict group gets its own column count so non-overlapping clusters are full width
  const groups = detectOverlaps(events);
  const columnByEvent = assignConflictColumns(groups);

  const groupColCountByEvent = new Map<string, number>();
  for (const group of groups) {
    if (group.length === 0) continue;
    const maxColInGroup = Math.max(
      ...group.map((e) => (columnByEvent.get(e.id) ?? 0) + 1)
    );
    for (const e of group) {
      groupColCountByEvent.set(e.id, maxColInGroup);
    }
  }

  const slots: HourGridSlot[] = [];

  for (const event of events) {
    const eventStart = DateTime.fromISO(event.start);
    const eventEnd = DateTime.fromISO(event.end);
    if (!eventStart.isValid || !eventEnd.isValid) continue;

    const seg = clipEventToDay(eventStart, eventEnd, dayStart, dayEnd);
    if (!seg) continue;

    const top = (seg.segmentStartMs - startMs) / totalMs;
    let height = (seg.segmentEndMs - seg.segmentStartMs) / totalMs;
    height = Math.max(MIN_EVENT_HEIGHT_RATIO, Math.min(1 - top, height));

    const col = columnByEvent.get(event.id) ?? 0;
    const maxCols = groupColCountByEvent.get(event.id) ?? 1;
    const raw = leftWidthWithGutters(col, maxCols, 1, gutters);
    const { left, width } = applyColumnPadding(raw.left, raw.width, columnPadding);

    slots.push({
      eventId: event.id,
      top: Math.max(0, Math.min(1, top)),
      height,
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
