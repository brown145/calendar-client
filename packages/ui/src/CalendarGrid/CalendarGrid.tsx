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
    <div className="grid grid-cols-7 gap-px bg-gray-200 border border-gray-200 rounded-lg overflow-hidden">
      {viewMode === "month" && (
        <div className="contents">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
            <div
              key={day}
              className="bg-gray-50 p-2 text-center text-sm font-medium text-gray-700"
            >
              {day}
            </div>
          ))}
        </div>
      )}
      {days.map((day) => {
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
        const isCurrentMonth =
          viewMode === "month" &&
          day.hasSame(startDate, "month");

        return (
          <div
            key={day.toISODate()}
            className={`bg-white p-2 min-h-[100px] ${
              !isCurrentMonth && viewMode === "month"
                ? "text-gray-400"
                : ""
            } ${isToday ? "bg-blue-50" : ""}`}
            onClick={() => onDateClick?.(day)}
          >
            <div
              className={`text-sm font-medium mb-1 ${
                isToday ? "text-blue-600" : "text-gray-900"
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
