import { DateTime } from "luxon";
import { EventChip, type EventLike } from "../EventChip/EventChip";

export interface CalendarGridProps {
  startDate: DateTime;
  endDate: DateTime;
  events: EventLike[];
  onEventClick?: (event: EventLike) => void;
  onDateClick?: (date: DateTime) => void;
  viewMode?: "month" | "week" | "day";
  calendarColors?: Map<string, string>;
  currentMonth?: DateTime;
}

export function CalendarGrid({
  startDate,
  endDate,
  events,
  onEventClick,
  onDateClick,
  viewMode = "month",
  calendarColors,
}: CalendarGridProps) {
  const days = getDaysInRange(startDate, endDate);

  return (
    <div className="grid grid-cols-7 overflow-hidden rounded-lg border border-border bg-transparent">
      {viewMode === "month" && (
        <div className="contents">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
            <div
              key={day}
              className="border-b border-r border-border bg-muted p-2 text-center text-sm font-semibold tracking-wide text-foreground last:border-r-0"
            >
              {day}
            </div>
          ))}
        </div>
      )}
      {days.map((day, index) => {
        const dayEvents = events.filter((event) => {
          const eventStart = DateTime.fromISO(event.start);
          const eventEnd = DateTime.fromISO(event.end);
          const dayStart = day.startOf("day");
          const dayEnd = day.endOf("day");
          return (
            (eventStart >= dayStart && eventStart <= dayEnd) ||
            (eventEnd >= dayStart && eventEnd <= dayEnd) ||
            (eventStart <= dayStart && eventEnd >= dayEnd)
          );
        });

        const isToday = day.hasSame(DateTime.now(), "day");

        return (
          <div
            key={day.toISODate()}
            className={`min-h-[100px] border-b border-border bg-transparent p-2 ${
              (index + 1) % 7 === 0 ? "" : "border-r"
            }`}
            onClick={() => onDateClick?.(day)}
          >
            <div
              className={`text-sm font-medium mb-1 ${
                isToday ? "text-primary" : "text-foreground"
              }`}
            >
              {day.day}
            </div>
            <div className="space-y-1">
              {dayEvents.map((event) => (
                <EventChip
                  key={event.id}
                  event={event}
                  onClick={() => onEventClick?.(event)}
                  color={event.calendarId ? calendarColors?.get(event.calendarId) : undefined}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function getDaysInRange(start: DateTime, end: DateTime): DateTime[] {
  const days: DateTime[] = [];
  let current = start.startOf("day");
  const endDay = end.startOf("day");

  while (current <= endDay) {
    days.push(current);
    current = current.plus({ days: 1 });
  }

  return days;
}
