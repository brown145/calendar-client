/**
 * Shared weekday configuration for all calendar views (year grid, month grid, sidebar mini calendar).
 * Week is Monday-first (ISO) everywhere.
 */

/** First day of week for react-day-picker: 0 = Sunday, 1 = Monday */
export const WEEK_STARTS_ON = 1;

/** Single-letter weekday labels, Monday first: M T W T F S S */
export const WEEKDAY_LABELS_SHORT = ["M", "T", "W", "T", "F", "S", "S"] as const;

/** Three-letter weekday labels, Monday first */
export const WEEKDAY_LABELS_LONG = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
] as const;

/**
 * Index for a JS Date's weekday in our Monday-first arrays.
 * getDay() is 0=Sun,1=Mon,...,6=Sat → we want 0=Mon,...,6=Sun.
 */
function weekdayIndex(date: Date): number {
  return (date.getDay() + 6) % 7;
}

/** Single-letter label for a date's weekday (e.g. for react-day-picker formatWeekdayName). */
export function getWeekdayShortLabel(date: Date): string {
  return WEEKDAY_LABELS_SHORT[weekdayIndex(date)];
}
