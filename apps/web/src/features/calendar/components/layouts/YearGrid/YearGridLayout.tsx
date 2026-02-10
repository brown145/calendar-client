"use client";

import { DateTime } from "luxon";
import { YearGridMonthCell } from "./YearGridMonthCell";
import type { CalendarEventLike } from "@/features/calendar/components/events";

export interface YearGridLayoutProps {
  year: number;
  events: CalendarEventLike[];
  selectedDate: DateTime;
  onMonthClick?: (month: DateTime) => void;
}

function buildDaysWithEventsSet(events: CalendarEventLike[]): Set<string> {
  const set = new Set<string>();
  for (const event of events) {
    const start = DateTime.fromISO(event.start);
    const end = DateTime.fromISO(event.end);
    if (!start.isValid || !end.isValid) continue;
    let d = start.startOf("day");
    const last = end.startOf("day");
    while (d <= last) {
      const key = d.toISODate();
      if (key) set.add(key);
      d = d.plus({ days: 1 });
    }
  }
  return set;
}

export function YearGridLayout({
  year,
  events,
  selectedDate,
  onMonthClick,
}: YearGridLayoutProps) {
  const daysWithEvents = buildDaysWithEventsSet(events);
  const months = Array.from({ length: 12 }, (_, i) =>
    DateTime.fromObject({ year, month: i + 1, day: 1 })
  );

  return (
    <div className="grid grid-cols-2 gap-4 overflow-auto rounded-lg border border-border bg-background p-4 sm:grid-cols-3 lg:grid-cols-4">
      {months.map((month) => (
        <YearGridMonthCell
          key={month.toISO() ?? ""}
          month={month}
          daysWithEvents={daysWithEvents}
          currentDate={selectedDate}
          onMonthClick={onMonthClick}
        />
      ))}
    </div>
  );
}
