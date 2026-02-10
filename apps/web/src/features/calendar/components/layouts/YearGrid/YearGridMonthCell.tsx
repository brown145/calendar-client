"use client";

import { DateTime } from "luxon";
import { cn } from "@/lib/utils";

export interface YearGridMonthCellProps {
  month: DateTime;
  daysWithEvents: Set<string>;
  currentDate: DateTime;
  onMonthClick?: (month: DateTime) => void;
}

export function YearGridMonthCell({
  month,
  daysWithEvents,
  currentDate,
  onMonthClick,
}: YearGridMonthCellProps) {
  const start = month.startOf("month").startOf("week");
  const end = month.endOf("month").endOf("week");
  const days: DateTime[] = [];
  let d = start;
  while (d <= end) {
    days.push(d);
    d = d.plus({ days: 1 });
  }

  const isCurrentMonth = month.hasSame(currentDate, "month");

  return (
    <button
      type="button"
      onClick={() => onMonthClick?.(month)}
      className="rounded-lg border border-border bg-background p-2 text-left transition-colors hover:bg-muted/50"
    >
      <div
        className={cn(
          "mb-2 text-sm font-semibold",
          isCurrentMonth ? "text-primary" : "text-foreground"
        )}
      >
        {month.toFormat("LLLL")}
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-xs">
        {["S", "M", "T", "W", "T", "F", "S"].map((label) => (
          <div key={label} className="text-center font-medium text-muted-foreground">
            {label}
          </div>
        ))}
        {days.map((day) => {
          const key = day.toISODate() ?? "";
          const hasEvent = daysWithEvents.has(key);
          const isCurrentMonthDay = day.hasSame(month, "month");
          const isToday = day.hasSame(DateTime.now(), "day");
          return (
            <div
              key={key}
              className={cn(
                "flex items-center justify-center rounded",
                !isCurrentMonthDay && "text-muted-foreground/50",
                isToday && "bg-primary text-primary-foreground",
                hasEvent && isCurrentMonthDay && !isToday && "bg-primary/20"
              )}
            >
              {day.day}
            </div>
          );
        })}
      </div>
    </button>
  );
}
