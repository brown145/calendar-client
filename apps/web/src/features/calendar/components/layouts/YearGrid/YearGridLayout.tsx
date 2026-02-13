"use client";

import { ScrollArea } from "@/components/ui/scroll-area";
import type { CalendarEventLike } from "@/features/calendar/components/events";
import { DateTime } from "luxon";
import { YearGridMonthCell } from "./YearGridMonthCell";

export interface YearGridLayoutProps {
  year: number;
  events: CalendarEventLike[];
  selectedDate: DateTime;
  calendarColors: Map<string, string>;
  onEventClick?: (event: CalendarEventLike) => void;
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
  calendarColors,
  onEventClick,
}: YearGridLayoutProps) {
  const daysWithEvents = buildDaysWithEventsSet(events);
  const months = Array.from({ length: 12 }, (_, i) =>
    DateTime.fromObject({ year, month: i + 1, day: 1 }),
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg">
      <ScrollArea className="min-h-0 flex-1">
        <div className="mx-auto w-full max-w-7xl grid grid-cols-2 gap-4 rounded-lg bg-background p-4 sm:grid-cols-3 lg:grid-cols-4">
          {months.map((month) => (
            <YearGridMonthCell
              key={month.toISO() ?? ""}
              month={month}
              daysWithEvents={daysWithEvents}
              currentDate={selectedDate}
              events={events}
              calendarColors={calendarColors}
              onEventClick={onEventClick}
            />
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
