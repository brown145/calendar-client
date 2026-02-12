"use client";

import type { CalendarEventLike } from "@/features/calendar/components/events";
import { HourGridLayout } from "@/features/calendar/components/layouts/HourGrid";
import type { EventLayoutMode } from "@/features/calendar/utils/events";
import type { DateTime } from "luxon";

export type { EventLayoutMode };

export interface HourGridViewProps {
  startDate: DateTime;
  endDate: DateTime;
  events: CalendarEventLike[];
  calendarColors: Map<string, string>;
  onEventClick?: (event: CalendarEventLike) => void;
  /** How overlapping events are laid out: "column" = no overlap, "columnOverlap" = stacked cascade, "none" = full width (no conflict detection). Default "column". */
  eventLayoutMode?: EventLayoutMode;
  /** When true, reserve space between sub-columns for overlapping events. Default false. */
  gutters?: boolean;
  /** When true, reserve whitespace on left and right of each day column. Default false. */
  columnPadding?: boolean;
}

export function DaysGridView({
  startDate,
  endDate,
  events,
  calendarColors,
  onEventClick,
  eventLayoutMode = "column",
  gutters = false,
  columnPadding = false,
}: HourGridViewProps) {
  return (
    <HourGridLayout
      startDate={startDate}
      endDate={endDate}
      events={events}
      calendarColors={calendarColors}
      onEventClick={onEventClick}
      eventLayoutMode={eventLayoutMode}
      gutters={gutters}
      columnPadding={columnPadding}
    />
  );
}
