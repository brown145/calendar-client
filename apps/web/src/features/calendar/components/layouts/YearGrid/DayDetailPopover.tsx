"use client";

import { DateTime } from "luxon";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { DayGridEventChip } from "@/features/calendar/components/events";
import { cn } from "@/lib/utils";
import type { CalendarEventLike } from "@/features/calendar/components/events";

export interface DayDetailPopoverProps {
  day: DateTime;
  events: CalendarEventLike[];
  calendarColors: Map<string, string>;
  onEventClick?: (event: CalendarEventLike) => void;
  children: React.ReactNode;
}

function getEventsForDay(day: DateTime, events: CalendarEventLike[]): CalendarEventLike[] {
  const dayStart = day.startOf("day");
  const dayEnd = day.endOf("day");
  return events.filter((event) => {
    const eventStart = DateTime.fromISO(event.start);
    const eventEnd = DateTime.fromISO(event.end);
    return (
      (eventStart >= dayStart && eventStart <= dayEnd) ||
      (eventEnd >= dayStart && eventEnd <= dayEnd) ||
      (eventStart <= dayStart && eventEnd >= dayEnd)
    );
  });
}

export function DayDetailPopover({
  day,
  events,
  calendarColors,
  onEventClick,
  children,
}: DayDetailPopoverProps) {
  const dayEvents = getEventsForDay(day, events);
  const allDayEvents = dayEvents.filter((e) => e.allDay);
  const timedEvents = dayEvents.filter((e) => !e.allDay);
  const isToday = day.hasSame(DateTime.now(), "day");

  return (
    <Popover>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        side="right"
        align="start"
        sideOffset={8}
        className="w-72 p-0"
      >
        <div className="p-3">
          <div className="flex items-center gap-2 pb-2">
            <span className="text-xs font-medium uppercase text-muted-foreground">
              {day.toFormat("EEE")}
            </span>
            <span
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center text-sm font-semibold",
                isToday && "rounded-full bg-primary text-primary-foreground"
              )}
              aria-hidden
            >
              {day.day}
            </span>
          </div>
          <div className="space-y-2">
            {allDayEvents.map((event) => (
              <DayGridEventChip
                key={event.id}
                event={event}
                circleVariant="filled"
                backgroundVariant="transparent"
                color={event.calendarId ? calendarColors.get(event.calendarId) : undefined}
                onClick={() => onEventClick?.(event)}
              />
            ))}
            {timedEvents.map((event) => (
              <DayGridEventChip
                key={event.id}
                event={event}
                circleVariant="filled"
                backgroundVariant="transparent"
                color={event.calendarId ? calendarColors.get(event.calendarId) : undefined}
                onClick={() => onEventClick?.(event)}
              />
            ))}
            {dayEvents.length === 0 && (
              <p className="text-sm text-muted-foreground">No events</p>
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
