"use client";

import type { CalendarEventLike } from "@/features/calendar/components/events";
import { HourGridLayout } from "@/features/calendar/components/layouts/HourGrid";
import type { DateTime } from "luxon";

export interface HourGridViewProps {
  startDate: DateTime;
  endDate: DateTime;
  events: CalendarEventLike[];
  calendarColors: Map<string, string>;
  onEventClick?: (event: CalendarEventLike) => void;
}

export function DaysGridView({
  startDate,
  endDate,
  events,
  calendarColors,
  onEventClick,
}: HourGridViewProps) {
  return (
    <HourGridLayout
      startDate={startDate}
      endDate={endDate}
      events={events}
      calendarColors={calendarColors}
      onEventClick={onEventClick}
    />
  );
}
