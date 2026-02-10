"use client";

import { DateTime } from "luxon";
import { getDaysInRange } from "@/features/calendar/utils/date";
import { MonthGridDayCell } from "./MonthGridDayCell";
import type { CalendarEventLike } from "@/features/calendar/components/events";

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export interface MonthGridLayoutProps {
  startDate: DateTime;
  endDate: DateTime;
  events: CalendarEventLike[];
  calendarColors: Map<string, string>;
  currentMonth: DateTime;
  onEventClick?: (event: CalendarEventLike) => void;
  onDateClick?: (date: DateTime) => void;
}

export function MonthGridLayout({
  startDate,
  endDate,
  events,
  calendarColors,
  currentMonth,
  onEventClick,
  onDateClick,
}: MonthGridLayoutProps) {
  const days = getDaysInRange(startDate, endDate);

  return (
    <div className="grid grid-cols-7 overflow-hidden rounded-lg border border-border bg-transparent">
      <div className="contents">
        {WEEKDAY_LABELS.map((day) => (
          <div
            key={day}
            className="border-b border-r border-border bg-muted p-2 text-center text-sm font-semibold tracking-wide text-foreground last:border-r-0"
          >
            {day}
          </div>
        ))}
      </div>
      {days.map((day, index) => (
        <MonthGridDayCell
          key={day.toISODate() ?? index}
          day={day}
          events={events}
          calendarColors={calendarColors}
          currentMonth={currentMonth}
          onEventClick={onEventClick}
          onDateClick={onDateClick}
          cellIndex={index}
        />
      ))}
    </div>
  );
}
