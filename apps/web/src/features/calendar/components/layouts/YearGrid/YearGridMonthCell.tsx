"use client";

import { DateTime } from "luxon";
import { cn } from "@/lib/utils";
import { WEEKDAY_LABELS_SHORT } from "@/features/calendar/utils/date";
import { DayDetailPopover } from "./DayDetailPopover";
import type { CalendarEventLike } from "@/features/calendar/components/events";

export interface YearGridMonthCellProps {
  month: DateTime;
  daysWithEvents: Set<string>;
  currentDate: DateTime;
  events: CalendarEventLike[];
  calendarColors: Map<string, string>;
  onEventClick?: (event: CalendarEventLike) => void;
}

export function YearGridMonthCell({
  month,
  daysWithEvents,
  currentDate,
  events,
  calendarColors,
  onEventClick,
}: YearGridMonthCellProps) {
  const WEEKS_PER_MONTH = 6;
  const DAYS_PER_WEEK = 7;
  const start = month.startOf("month").startOf("week");
  const days: DateTime[] = Array.from({ length: WEEKS_PER_MONTH * DAYS_PER_WEEK }, (_, i) =>
    start.plus({ days: i })
  );

  const isCurrentMonth = month.hasSame(currentDate, "month");

  return (
    <div className="rounded-lg bg-background p-2 text-left">
      <div
        className={cn(
          "mb-2 text-sm font-semibold",
          isCurrentMonth ? "text-primary" : "text-foreground"
        )}
      >
        {month.toFormat("LLLL")}
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-xs">
        {WEEKDAY_LABELS_SHORT.map((label, i) => (
          <div key={`weekday-${i}`} className="flex aspect-square items-center justify-center font-medium text-muted-foreground">
            {label}
          </div>
        ))}
        {days.map((day) => {
          const key = day.toISODate() ?? "";
          const hasEvent = daysWithEvents.has(key);
          const isCurrentMonthDay = day.hasSame(month, "month");
          const isToday = day.hasSame(DateTime.now(), "day");
          const dayButton = (
            <button
              type="button"
              className={cn(
                "flex aspect-square w-full items-center justify-center rounded transition-colors hover:bg-muted/50",
                !isCurrentMonthDay && "text-muted-foreground/50",
                isToday && "bg-primary text-primary-foreground hover:bg-primary/90",
                hasEvent && isCurrentMonthDay && !isToday && "bg-primary/20"
              )}
            >
              {day.day}
            </button>
          );
          return (
            <DayDetailPopover
              key={key}
              day={day}
              events={events}
              calendarColors={calendarColors}
              onEventClick={onEventClick}
            >
              {dayButton}
            </DayDetailPopover>
          );
        })}
      </div>
    </div>
  );
}
