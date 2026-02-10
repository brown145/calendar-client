"use client";

import { ScrollArea } from "@/components/ui/scroll-area";
import type { CalendarEventLike } from "@/features/calendar/components/events";
import { AllDayEventBar } from "@/features/calendar/components/events";
import { getDaysInRange } from "@/features/calendar/utils/date";
import {
  computeHourGridLayout,
  groupAllDayVsTimed,
} from "@/features/calendar/utils/events";
import { cn } from "@/lib/utils";
import { DateTime } from "luxon";
import { HourGridTimedBlock } from "./HourGridTimedBlock";

const HOURS_VISIBLE = 24;
const PX_PER_HOUR = 60;
const TIMED_AREA_HEIGHT = HOURS_VISIBLE * PX_PER_HOUR;
/** Hours we show labels for: 1–12 am (noon), 1–11 pm (omit 12am at start of day only) */
const LABEL_HOURS = [
  ...Array.from({ length: 12 }, (_, i) => i + 1),
  ...Array.from({ length: 11 }, (_, i) => i + 13),
];

export interface HourGridLayoutProps {
  startDate: DateTime;
  endDate: DateTime;
  events: CalendarEventLike[];
  calendarColors: Map<string, string>;
  onEventClick?: (event: CalendarEventLike) => void;
}

function getEventsForDay(
  day: DateTime,
  events: CalendarEventLike[],
): CalendarEventLike[] {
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

export function HourGridLayout({
  startDate,
  endDate,
  events,
  calendarColors,
  onEventClick,
}: HourGridLayoutProps) {
  const days = getDaysInRange(startDate, endDate);

  const gridCols = `60px repeat(${days.length}, minmax(0, 1fr))`;

  return (
    <div
      data-id="hour-grid"
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-lg bg-background"
    >
      {/* Fixed header: does not scroll; reserve space for scrollbar so columns align */}
      <div
        data-id="hour-grid-header"
        className="grid flex-shrink-0 border-b border-border bg-muted/50"
        style={{ gridTemplateColumns: gridCols }}
      >
        <div
          data-id="hour-grid-header-time-cell"
          className="border-r border-border p-2 text-center text-sm font-medium text-muted-foreground"
        />
        {days.map((day, dayIndex) => (
          <div
            key={day.toISODate() ?? ""}
            data-id={`hour-grid-header-day-${dayIndex}`}
            className={cn(
              "p-2 text-center text-sm font-semibold",
              dayIndex === 0 ? "" : "border-l border-border",
            )}
          >
            <div className="text-muted-foreground">{day.toFormat("EEE")}</div>
            <div>{day.toFormat("d")}</div>
          </div>
        ))}
      </div>

      {/* Fixed all-day row: does not scroll; reserve space for scrollbar */}
      <div
        data-id="hour-grid-all-day"
        className="grid flex-shrink-0 border-b border-border bg-background"
        style={{ gridTemplateColumns: gridCols }}
      >
        <div
          data-id="hour-grid-all-day-time-cell"
          className="border-r border-border p-1 text-xs text-muted-foreground"
        >
          All day
        </div>
        {days.map((day, dayIndex) => {
          const dayEvents = getEventsForDay(day, events);
          const { allDay: allDayEvents } = groupAllDayVsTimed(dayEvents);
          return (
            <div
              key={day.toISODate() ?? ""}
              data-id={`hour-grid-all-day-day-${dayIndex}`}
              className={cn(
                "min-h-[36px]",
                dayIndex === 0 ? "" : "border-l border-border",
              )}
            >
              <AllDayEventBar
                events={allDayEvents}
                calendarColors={calendarColors}
                onEventClick={onEventClick}
                className="min-h-0 border-0 bg-transparent"
              />
            </div>
          );
        })}
      </div>

      {/* Only the hourly grid scrolls (shadcn ScrollArea); fills remaining height */}
      <ScrollArea data-id="hour-grid-scroll" className="min-h-0 flex-1">
        <div
          data-id="hour-grid-timed"
          className="grid"
          style={{
            gridTemplateColumns: gridCols,
            minHeight: TIMED_AREA_HEIGHT,
          }}
        >
          {/* Time column */}
          <div
            data-id="hour-grid-time-column"
            className="relative border-r border-border"
            style={{ minHeight: TIMED_AREA_HEIGHT }}
          >
            {LABEL_HOURS.map((i) => (
              <div
                key={i}
                data-id={`hour-grid-hour-label-${i}`}
                className="absolute left-1 text-xs text-muted-foreground leading-none"
                style={{ top: `calc(${(i / 24) * 100}% + 4px)` }}
              >
                {i < 12 ? `${i} am` : i === 12 ? "12 pm" : `${i - 12} pm`}
              </div>
            ))}
          </div>

          {/* Day columns with timed events */}
          {days.map((day, dayIndex) => {
            const dayEvents = getEventsForDay(day, events);
            const { timed: timedEvents } = groupAllDayVsTimed(dayEvents);
            const dayStart = day.startOf("day");
            const dayEnd = day.endOf("day");
            const slots = computeHourGridLayout(timedEvents, dayStart, dayEnd);
            const eventById = new Map(timedEvents.map((e) => [e.id, e]));

            return (
              <div
                key={day.toISODate() ?? ""}
                data-id={`hour-grid-day-column-${dayIndex}`}
                className={cn(
                  "relative",
                  dayIndex === 0 ? "" : "border-l border-border",
                )}
                style={{ minHeight: TIMED_AREA_HEIGHT }}
              >
                {Array.from({ length: HOURS_VISIBLE }, (_, i) => (
                  <div
                    key={i}
                    data-id={`hour-grid-hour-line-${i}`}
                    className="absolute left-0 right-0 border-t border-border/50"
                    style={{ top: `${((i + 1) / 24) * 100}%` }}
                  />
                ))}
                {slots.map((slot) => {
                  const event = eventById.get(slot.eventId);
                  if (!event) return null;
                  return (
                    <HourGridTimedBlock
                      key={event.id}
                      event={event}
                      slot={slot}
                      calendarColors={calendarColors}
                      onEventClick={onEventClick}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}
