import { DateTime } from "luxon";
import type { ViewMode } from "@/features/calendar/state/viewState";

/**
 * Returns the next date when moving forward in the current view mode.
 */
export function getNextDate(viewMode: ViewMode, date: DateTime): DateTime {
  switch (viewMode) {
    case "year":
      return date.plus({ years: 1 });
    case "month":
      return date.plus({ months: 1 });
    case "week":
      return date.plus({ weeks: 1 });
    case "4-day":
      return date.plus({ days: 4 });
    case "day":
      return date.plus({ days: 1 });
    case "schedule":
      return date.plus({ days: 1 });
    default:
      return date.plus({ months: 1 });
  }
}

/**
 * Returns the previous date when moving backward in the current view mode.
 */
export function getPrevDate(viewMode: ViewMode, date: DateTime): DateTime {
  switch (viewMode) {
    case "year":
      return date.minus({ years: 1 });
    case "month":
      return date.minus({ months: 1 });
    case "week":
      return date.minus({ weeks: 1 });
    case "4-day":
      return date.minus({ days: 4 });
    case "day":
      return date.minus({ days: 1 });
    case "schedule":
      return date.minus({ days: 1 });
    default:
      return date.minus({ months: 1 });
  }
}

/**
 * Returns the display label for the current view's date range.
 */
export function getDateRangeLabel(viewMode: ViewMode, date: DateTime): string {
  switch (viewMode) {
    case "year":
      return date.toLocaleString({ year: "numeric" });
    case "month":
      return date.toLocaleString({ month: "long", year: "numeric" });
    case "week": {
      const weekStart = date.startOf("week");
      const weekEnd = date.endOf("week");
      if (weekStart.month === weekEnd.month) {
        return `${weekStart.toLocaleString({ month: "long", day: "numeric" })} - ${weekEnd.toLocaleString({ day: "numeric", year: "numeric" })}`;
      }
      return `${weekStart.toLocaleString({ month: "short", day: "numeric" })} - ${weekEnd.toLocaleString({ month: "short", day: "numeric", year: "numeric" })}`;
    }
    case "4-day": {
      const start = date.startOf("day");
      const end = start.plus({ days: 3 });
      if (start.month === end.month) {
        return `${start.toLocaleString({ month: "long", day: "numeric" })} - ${end.toLocaleString({ day: "numeric", year: "numeric" })}`;
      }
      return `${start.toLocaleString({ month: "short", day: "numeric" })} - ${end.toLocaleString({ month: "short", day: "numeric", year: "numeric" })}`;
    }
    case "day":
      return date.toLocaleString({
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      });
    case "schedule": {
      const start = date.startOf("day");
      const end = start.plus({ days: 30 });
      if (start.month === end.month) {
        return `${start.toLocaleString({ month: "long", day: "numeric" })} - ${end.toLocaleString({ day: "numeric", year: "numeric" })}`;
      }
      return `${start.toLocaleString({ month: "short", day: "numeric" })} - ${end.toLocaleString({ month: "short", day: "numeric", year: "numeric" })}`;
    }
    default:
      return date.toLocaleString({ month: "long", year: "numeric" });
  }
}
