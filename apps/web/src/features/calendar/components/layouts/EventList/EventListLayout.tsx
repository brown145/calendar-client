"use client";

import { ScrollArea } from "@/components/ui/scroll-area";
import type { CalendarEventLike } from "@/features/calendar/components/events";
import { getDaysInRange } from "@/features/calendar/utils/date";
import { groupByDay } from "@/features/calendar/utils/events";
import { DateTime } from "luxon";
import { EventListItem } from "./EventListItem";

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
    <div
      data-id="event-list"
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-lg bg-background"
    >
      <ScrollArea data-id="event-list-scroll" className="min-h-0 flex-1">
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
      </ScrollArea>
    </div>
  );
}
