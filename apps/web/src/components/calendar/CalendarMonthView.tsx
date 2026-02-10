"use client";

import {
  CalendarGrid as UICalendarGrid,
  type EventLike,
} from "@offline-calendar/ui";
import type { DateTime } from "luxon";

interface CalendarMonthViewProps {
  startDate: DateTime;
  endDate: DateTime;
  events: EventLike[];
  calendarColors: Map<string, string>;
  currentMonth: DateTime;
  onEventClick: (event: EventLike) => void;
  onDateClick: (date: DateTime) => void;
}

export function CalendarMonthView({
  startDate,
  endDate,
  events,
  calendarColors,
  currentMonth,
  onEventClick,
  onDateClick,
}: CalendarMonthViewProps) {
  return (
    <UICalendarGrid
      startDate={startDate}
      endDate={endDate}
      events={events}
      viewMode="month"
      calendarColors={calendarColors}
      currentMonth={currentMonth}
      onEventClick={onEventClick}
      onDateClick={onDateClick}
    />
  );
}
