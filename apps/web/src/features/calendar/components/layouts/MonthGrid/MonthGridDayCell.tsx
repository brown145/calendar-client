"use client";

import { DateTime } from "luxon";
import { DayGridEventChip } from "@/features/calendar/components/events";
import type { CalendarEventLike } from "@/features/calendar/components/events";

const MAX_VISIBLE_EVENTS = 3;

interface MonthGridDayCellProps {
  day: DateTime;
  events: CalendarEventLike[];
  calendarColors: Map<string, string>;
  currentMonth: DateTime;
  onEventClick?: (event: CalendarEventLike) => void;
  onDateClick?: (date: DateTime) => void;
  /** Index in the flat grid (0-based); used for border styling. */
  cellIndex: number;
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

export function MonthGridDayCell({
  day,
  events,
  calendarColors,
  currentMonth,
  onEventClick,
  onDateClick,
  cellIndex,
}: MonthGridDayCellProps) {
  const dayEvents = getEventsForDay(day, events);
  const isToday = day.hasSame(DateTime.now(), "day");
  const isCurrentMonth = day.hasSame(currentMonth, "month");
  const visible = dayEvents.slice(0, MAX_VISIBLE_EVENTS);
  const moreCount = dayEvents.length - MAX_VISIBLE_EVENTS;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onDateClick?.(day)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onDateClick?.(day);
        }
      }}
      className={`min-h-[100px] cursor-pointer border-b border-border bg-transparent p-2 transition-colors hover:bg-muted/30 ${
        (cellIndex + 1) % 7 === 0 ? "" : "border-r"
      }`}
    >
      <div
        className={`text-sm font-medium mb-1 ${
          isToday
            ? "flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground"
            : isCurrentMonth
              ? "text-foreground"
              : "text-muted-foreground"
        }`}
      >
        {day.day}
      </div>
      <div className="space-y-1">
        {visible.map((event) => (
          <span key={event.id} onClick={(e) => e.stopPropagation()}>
            <DayGridEventChip
              event={event}
              circleVariant="filled"
              backgroundVariant="transparent"
              color={event.calendarId ? calendarColors.get(event.calendarId) : undefined}
              onClick={() => onEventClick?.(event)}
            />
          </span>
        ))}
        {moreCount > 0 && (
          <div className="text-xs text-muted-foreground">
            {moreCount} more
          </div>
        )}
      </div>
    </div>
  );
}
