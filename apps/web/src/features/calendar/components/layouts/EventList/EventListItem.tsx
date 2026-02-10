"use client";

import { DateTime } from "luxon";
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
  const orderedEvents = [...allDay, ...timed];

  return (
    <div
      data-id="event-list-item"
      className="grid gap-x-4 gap-y-1 px-4 py-3 content-start"
      style={{
        gridTemplateColumns: "4.5rem 10rem 1fr",
      }}
    >
      {/* Date column: fixed width so time/title columns line up across all days */}
      <div
        className={cn(
          "row-span-full min-w-0 whitespace-nowrap pt-0.5 text-left",
          isToday ? "font-semibold text-primary" : "text-foreground"
        )}
      >
        <span className="text-base font-semibold tabular-nums">{date.day}</span>
        <span className="ml-1 text-xs font-normal text-muted-foreground">
          {date.toFormat("LLL")}, {date.toFormat("EEE")}
        </span>
      </div>

      {/* Time column (10rem) + Title column: explicit widths so titles align */}
      {orderedEvents.length > 0 ? (
        orderedEvents.map((event) => {
          const color =
            event.calendarId ? calendarColors.get(event.calendarId) : undefined;
          const timeLabel = event.allDay ? "All day" : formatTimeRange(event);
          return (
            <button
              key={event.id}
              type="button"
              onClick={() => onEventClick?.(event)}
              className={cn(
                "col-span-2 grid grid-rows-1 text-left",
                "rounded py-1 -mx-1 px-1 transition-opacity hover:opacity-90 focus:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                "grid-cols-[10rem_1fr] gap-x-4"
              )}
              style={{ gridColumn: "2 / 4" }}
              title={`${event.title} – ${timeLabel}`}
            >
              <span className="flex min-w-0 max-w-[10rem] items-center gap-2 overflow-hidden text-xs text-muted-foreground">
                <span
                  className="h-2 w-2 shrink-0 rounded-full border-0"
                  style={{
                    backgroundColor: color ?? "var(--primary)",
                  }}
                  aria-hidden
                />
                <span className="truncate">{timeLabel}</span>
              </span>
              <span className="min-w-0 truncate text-sm font-normal text-foreground">
                {event.title}
              </span>
            </button>
          );
        })
      ) : (
        <p className="col-span-2 py-1 text-sm text-muted-foreground">
          No events
        </p>
      )}
    </div>
  );
}
