"use client";

import { DateTime } from "luxon";
import { getDaysInRange } from "@/features/calendar/utils/date";
import {
  groupAllDayVsTimed,
  computeHourGridLayout,
} from "@/features/calendar/utils/events";
import { AllDayEventBar } from "@/features/calendar/components/events";
import type { CalendarEventLike } from "@/features/calendar/components/events";
import { HourGridTimedBlock } from "./HourGridTimedBlock";

const HOURS_VISIBLE = 24;
const PX_PER_HOUR = 60;
const TIMED_AREA_HEIGHT = HOURS_VISIBLE * PX_PER_HOUR;

export interface HourGridLayoutProps {
  startDate: DateTime;
  endDate: DateTime;
  events: CalendarEventLike[];
  calendarColors: Map<string, string>;
  onEventClick?: (event: CalendarEventLike) => void;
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

export function HourGridLayout({
  startDate,
  endDate,
  events,
  calendarColors,
  onEventClick,
}: HourGridLayoutProps) {
  const days = getDaysInRange(startDate, endDate);

  return (
    <div className="flex flex-col overflow-hidden rounded-lg border border-border bg-background">
      {/* Day headers */}
      <div
        className="grid flex-shrink-0 border-b border-border bg-muted/50"
        style={{
          gridTemplateColumns: `60px repeat(${days.length}, minmax(0, 1fr))`,
        }}
      >
        <div className="p-2 text-center text-sm font-medium text-muted-foreground">
          {/* Time column label - empty or "Time" */}
        </div>
        {days.map((day) => (
          <div
            key={day.toISODate() ?? ""}
            className="border-l border-border p-2 text-center text-sm font-semibold"
          >
            <div className="text-muted-foreground">
              {day.toFormat("EEE")}
            </div>
            <div>{day.toFormat("d")}</div>
          </div>
        ))}
      </div>

      {/* All-day row */}
      <div
        className="grid flex-shrink-0 border-b border-border"
        style={{
          gridTemplateColumns: `60px repeat(${days.length}, minmax(0, 1fr))`,
        }}
      >
        <div className="border-r border-border p-1 text-xs text-muted-foreground">
          All day
        </div>
        {days.map((day) => {
          const dayEvents = getEventsForDay(day, events);
          const { allDay: allDayEvents } = groupAllDayVsTimed(dayEvents);
          return (
            <div
              key={day.toISODate() ?? ""}
              className="min-h-[36px] border-l border-border"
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

      {/* Timed area - scrollable */}
      <div className="flex-1 overflow-auto">
        <div
          className="grid"
          style={{
            gridTemplateColumns: `60px repeat(${days.length}, minmax(0, 1fr))`,
            minHeight: TIMED_AREA_HEIGHT,
          }}
        >
          {/* Time labels */}
          <div className="relative border-r border-border">
            {Array.from({ length: HOURS_VISIBLE + 1 }, (_, i) => (
              <div
                key={i}
                className="absolute left-1 text-xs text-muted-foreground"
                style={{ top: i * PX_PER_HOUR - 6 }}
              >
                {i === 0
                  ? "12 am"
                  : i === 12
                    ? "12 pm"
                    : i < 12
                      ? `${i} am`
                      : `${i - 12} pm`}
              </div>
            ))}
          </div>

          {/* Day columns with timed events */}
          {days.map((day) => {
            const dayEvents = getEventsForDay(day, events);
            const { timed: timedEvents } = groupAllDayVsTimed(dayEvents);
            const dayStart = day.startOf("day");
            const dayEnd = day.endOf("day");
            const slots = computeHourGridLayout(timedEvents, dayStart, dayEnd);
            const eventById = new Map(timedEvents.map((e) => [e.id, e]));

            return (
              <div
                key={day.toISODate() ?? ""}
                className="relative border-l border-border"
                style={{ minHeight: TIMED_AREA_HEIGHT }}
              >
                {/* Hour lines */}
                {Array.from({ length: HOURS_VISIBLE }, (_, i) => (
                  <div
                    key={i}
                    className="absolute left-0 right-0 border-t border-border/50"
                    style={{
                      top: (i + 1) * PX_PER_HOUR,
                    }}
                  />
                ))}
                {/* Event blocks - absolutely positioned within this column */}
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
      </div>
    </div>
  );
}
