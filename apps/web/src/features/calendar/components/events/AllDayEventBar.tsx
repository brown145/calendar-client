"use client";

import { cn } from "@/lib/utils";
import type { CalendarEventLike } from "./types";
import { DayGridEventChip } from "./DayGridEventChip";

export interface AllDayEventBarProps {
  events: CalendarEventLike[];
  calendarColors: Map<string, string>;
  onEventClick?: (event: CalendarEventLike) => void;
  className?: string;
}

/**
 * Horizontal bar or list of all-day events (e.g. top of HourGrid).
 * No conflict visualization; simple list presentation.
 */
export function AllDayEventBar({
  events,
  calendarColors,
  onEventClick,
  className,
}: AllDayEventBarProps) {
  if (events.length === 0) return null;

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-1 border-b border-border bg-muted/30 px-2 py-1",
        className
      )}
    >
      {events.map((event) => (
        <DayGridEventChip
          key={event.id}
          event={event}
          circleVariant="filled"
          backgroundVariant="filled"
          color={event.calendarId ? calendarColors.get(event.calendarId) : undefined}
          onClick={() => onEventClick?.(event)}
          className="max-w-[200px]"
        />
      ))}
    </div>
  );
}
