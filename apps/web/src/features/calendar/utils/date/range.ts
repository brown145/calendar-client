import { DateTime } from "luxon";
import type { ViewMode } from "@/features/calendar/state/viewState";

/**
 * Returns an array of DateTime (start of day) for each day in [start, end] inclusive.
 */
export function getDaysInRange(start: DateTime, end: DateTime): DateTime[] {
  const days: DateTime[] = [];
  let current = start.startOf("day");
  const endDay = end.startOf("day");
  while (current <= endDay) {
    days.push(current);
    current = current.plus({ days: 1 });
  }
  return days;
}

export interface DateRange {
  start: DateTime;
  end: DateTime;
}

const SCHEDULE_WEEKS = 4;

/**
 * Returns the date range for a given view mode and selected date.
 * Single place to define "what range does this view show."
 */
export function getRangeForViewMode(
  viewMode: ViewMode,
  selectedDate: DateTime
): DateRange {
  switch (viewMode) {
    case "year": {
      const start = selectedDate.startOf("year");
      const end = selectedDate.endOf("year");
      return { start, end };
    }
    case "month": {
      const start = selectedDate.startOf("month").startOf("week");
      const end = selectedDate.endOf("month").endOf("week");
      return { start, end };
    }
    case "week": {
      const start = selectedDate.startOf("week");
      const end = selectedDate.endOf("week");
      return { start, end };
    }
    case "4-day": {
      const start = selectedDate.startOf("day");
      const end = start.plus({ days: 3 }).endOf("day");
      return { start, end };
    }
    case "day": {
      const start = selectedDate.startOf("day");
      const end = selectedDate.endOf("day");
      return { start, end };
    }
    case "schedule": {
      const start = selectedDate.startOf("week");
      const end = start.plus({ weeks: SCHEDULE_WEEKS }).endOf("week");
      return { start, end };
    }
    default: {
      const start = selectedDate.startOf("month").startOf("week");
      const end = selectedDate.endOf("month").endOf("week");
      return { start, end };
    }
  }
}
