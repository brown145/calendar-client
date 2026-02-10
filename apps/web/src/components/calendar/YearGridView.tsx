"use client";

import type { DateTime } from "luxon";
import { YearGridLayout } from "@/features/calendar/components/layouts/YearGrid";
import type { CalendarEventLike } from "@/features/calendar/components/events";

export interface YearGridViewProps {
  year: number;
  events: CalendarEventLike[];
  selectedDate: DateTime;
  calendarColors: Map<string, string>;
  onEventClick?: (event: CalendarEventLike) => void;
}

export function YearGridView({
  year,
  events,
  selectedDate,
  calendarColors,
  onEventClick,
}: YearGridViewProps) {
  return (
    <YearGridLayout
      year={year}
      events={events}
      selectedDate={selectedDate}
      calendarColors={calendarColors}
      onEventClick={onEventClick}
    />
  );
}
