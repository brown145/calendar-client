"use client";

import type { DateTime } from "luxon";
import { MonthGridLayout } from "@/features/calendar/components/layouts/MonthGrid";
import type { CalendarEventLike } from "@/features/calendar/components/events";

export interface MonthGridViewProps {
  startDate: DateTime;
  endDate: DateTime;
  events: CalendarEventLike[];
  calendarColors: Map<string, string>;
  currentMonth: DateTime;
  onEventClick?: (event: CalendarEventLike) => void;
  onDateClick?: (date: DateTime) => void;
}

export function MonthGridView({
  startDate,
  endDate,
  events,
  calendarColors,
  currentMonth,
  onEventClick,
  onDateClick,
}: MonthGridViewProps) {
  return (
    <MonthGridLayout
      startDate={startDate}
      endDate={endDate}
      events={events}
      calendarColors={calendarColors}
      currentMonth={currentMonth}
      onEventClick={onEventClick}
      onDateClick={onDateClick}
    />
  );
}
