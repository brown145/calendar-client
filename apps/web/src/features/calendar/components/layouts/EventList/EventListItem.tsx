"use client";

import { DateTime } from "luxon";
import { DayGridEventChip } from "@/features/calendar/components/events";
import type { CalendarEventLike } from "@/features/calendar/components/events";
import { cn } from "@/lib/utils";

export interface EventListItemProps {
  date: DateTime;
  events: CalendarEventLike[];
  calendarColors: Map<string, string>;
  isToday?: boolean;
  onEventClick?: (event: CalendarEventLike) => void;
}

function formatTimeRange(event: CalendarEventLike): string {
  if (event.allDay) return "All day";
  const start = DateTime.fromISO(event.start);
  const end = DateTime.fromISO(event.end);
  return `${start.toLocaleString(DateTime.TIME_SIMPLE)} – ${end.toLocaleString(DateTime.TIME_SIMPLE)}`;
}

export function EventListItem({
  date,
  events,
  calendarColors,
  isToday,
  onEventClick,
}: EventListItemProps) {
  const allDay = events.filter((e) => e.allDay);
  const timed = events.filter((e) => !e.allDay);

  return (
    <div className="border-b border-border py-2">
      <div className="flex items-center gap-2">
        <div
          className={cn(
            "flex flex-col items-center justify-center rounded-md px-2",
            isToday && "bg-primary text-primary-foreground"
          )}
        >
          <span className="text-xs font-medium uppercase text-muted-foreground">
            {date.toFormat("LLL")}
          </span>
          <span
            className={cn(
              "text-lg font-semibold",
              isToday ? "text-primary-foreground" : "text-foreground"
            )}
          >
            {date.day}
          </span>
        </div>
        <div className="flex-1 space-y-1">
          {allDay.map((event) => (
            <DayGridEventChip
              key={event.id}
              event={event}
              circleVariant="filled"
              backgroundVariant="transparent"
              timeLabel="All day"
              color={event.calendarId ? calendarColors.get(event.calendarId) : undefined}
              onClick={() => onEventClick?.(event)}
            />
          ))}
          {timed.map((event) => (
            <DayGridEventChip
              key={event.id}
              event={event}
              circleVariant="filled"
              backgroundVariant="transparent"
              timeLabel={formatTimeRange(event)}
              color={event.calendarId ? calendarColors.get(event.calendarId) : undefined}
              onClick={() => onEventClick?.(event)}
            />
          ))}
          {events.length === 0 && (
            <p className="text-sm text-muted-foreground">No events</p>
          )}
        </div>
      </div>
    </div>
  );
}
