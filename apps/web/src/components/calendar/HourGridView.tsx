"use client";

import type { DateTime } from "luxon";
import { HourGridLayout } from "@/features/calendar/components/layouts/HourGrid";
import type { CalendarEventLike } from "@/features/calendar/components/events";

export interface HourGridViewProps {
  startDate: DateTime;
  endDate: DateTime;
  events: CalendarEventLike[];
  calendarColors: Map<string, string>;
  onEventClick?: (event: CalendarEventLike) => void;
}

export function HourGridView({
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
