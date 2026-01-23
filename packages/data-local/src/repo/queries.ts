import { DateTime } from "luxon";
import type { Component } from "@offline-calendar/domain";
import { getEventStart, getEventEnd } from "@offline-calendar/domain";
import { startOfDay, rangesOverlap } from "@offline-calendar/shared";

/**
 * Get all days that an event spans
 */
export function getEventDays(vevent: Component): string[] {
  let start: DateTime;
  let end: DateTime;
  
  try {
    start = getEventStart(vevent);
    end = getEventEnd(vevent);
  } catch (error) {
    return [];
  }

  if (!start.isValid || !end.isValid) {
    return [];
  }

  const days: string[] = [];
  let current = startOfDay(start);
  const endDay = startOfDay(end);

  while (current <= endDay) {
    days.push(current.toISODate() ?? "");
    current = current.plus({ days: 1 });
  }

  return days;
}

/**
 * Check if an event overlaps with a date range
 */
export function eventOverlapsRange(
  vevent: Component,
  rangeStart: DateTime,
  rangeEnd: DateTime
): boolean {
  let eventStart: DateTime;
  let eventEnd: DateTime;
  
  try {
    eventStart = getEventStart(vevent);
    eventEnd = getEventEnd(vevent);
  } catch (error) {
    return false;
  }

  if (!eventStart.isValid || !eventEnd.isValid) {
    return false;
  }

  return rangesOverlap(eventStart, eventEnd, rangeStart, rangeEnd);
}

/**
 * Format a DateTime as an ISO date string (YYYY-MM-DD)
 */
export function toISODate(dt: DateTime): string {
  return dt.toISODate() ?? "";
}
