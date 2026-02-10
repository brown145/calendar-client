"use client";

import { DateTime } from "luxon";
import { groupByDay } from "@/features/calendar/utils/events";
import { getDaysInRange } from "@/features/calendar/utils/date";
import { EventListItem } from "./EventListItem";
import type { CalendarEventLike } from "@/features/calendar/components/events";

export interface EventListLayoutProps {
  startDate: DateTime;
  endDate: DateTime;
  events: CalendarEventLike[];
  calendarColors: Map<string, string>;
  onEventClick?: (event: CalendarEventLike) => void;
}

export function EventListLayout({
  startDate,
  endDate,
  events,
  calendarColors,
  onEventClick,
}: EventListLayoutProps) {
  const days = getDaysInRange(startDate, endDate);
  const eventsByDay = groupByDay(events, startDate, endDate);
  const today = DateTime.now().startOf("day");

  return (
    <div className="overflow-auto rounded-lg border border-border bg-background">
      <div className="divide-y divide-border">
        {days.map((day) => {
          const dayEvents = eventsByDay.get(day.toISODate() ?? "") ?? [];
          return (
            <EventListItem
              key={day.toISODate() ?? ""}
              date={day}
              events={dayEvents}
              calendarColors={calendarColors}
              isToday={day.hasSame(today, "day")}
              onEventClick={onEventClick}
            />
          );
        })}
      </div>
    </div>
  );
}
