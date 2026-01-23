import { DateTime, Interval } from "luxon";

/**
 * Get the current date/time in the user's timezone
 */
export function now(): DateTime {
  return DateTime.now();
}

/**
 * Parse an ISO date string to a DateTime
 */
export function parseISO(iso: string): DateTime {
  return DateTime.fromISO(iso);
}

/**
 * Format a DateTime as an ISO string
 */
export function toISO(dt: DateTime): string {
  return dt.toISO() ?? "";
}

/**
 * Get the start of a day in the user's timezone
 */
export function startOfDay(dt: DateTime): DateTime {
  return dt.startOf("day");
}

/**
 * Get the end of a day in the user's timezone
 */
export function endOfDay(dt: DateTime): DateTime {
  return dt.endOf("day");
}

/**
 * Get the start of a week (Monday)
 */
export function startOfWeek(dt: DateTime): DateTime {
  return dt.startOf("week");
}

/**
 * Get the end of a week (Sunday)
 */
export function endOfWeek(dt: DateTime): DateTime {
  return dt.endOf("week");
}

/**
 * Get the start of a month
 */
export function startOfMonth(dt: DateTime): DateTime {
  return dt.startOf("month");
}

/**
 * Get the end of a month
 */
export function endOfMonth(dt: DateTime): DateTime {
  return dt.endOf("month");
}

/**
 * Create an interval between two dates
 */
export function createInterval(start: DateTime, end: DateTime): Interval {
  return Interval.fromDateTimes(start, end);
}

/**
 * Check if two date ranges overlap
 */
export function rangesOverlap(
  start1: DateTime,
  end1: DateTime,
  start2: DateTime,
  end2: DateTime
): boolean {
  const interval1 = createInterval(start1, end1);
  const interval2 = createInterval(start2, end2);
  return interval1.overlaps(interval2) ?? false;
}

/**
 * Get all days in a date range
 */
export function daysInRange(start: DateTime, end: DateTime): DateTime[] {
  const days: DateTime[] = [];
  let current = startOfDay(start);
  const endDay = startOfDay(end);

  while (current <= endDay) {
    days.push(current);
    current = current.plus({ days: 1 });
  }

  return days;
}
