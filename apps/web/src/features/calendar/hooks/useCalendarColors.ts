"use client";

import type { CalDAVCalendar } from "@offline-calendar/domain";
import { useMemo } from "react";

const CALENDAR_COLORS = [
  "var(--calendar-1)",
  "var(--calendar-2)",
  "var(--calendar-3)",
  "var(--calendar-4)",
  "var(--calendar-5)",
  "var(--calendar-6)",
  "var(--calendar-7)",
  "var(--calendar-8)",
] as const;

/**
 * Hook that assigns stable colors to all calendars.
 * Colors are assigned in order based on calendar URL
 * to ensure consistent color assignment regardless of selection state.
 *
 * @param calendars - Array of all calendars
 * @returns Map of calendar URL to color
 */
export function useCalendarColors(
  calendars: CalDAVCalendar[],
): Map<string, string> {
  return useMemo(() => {
    const colorMap = new Map<string, string>();

    // Sort calendars by URL for stable color assignment
    const sortedCalendars = [...calendars].sort((a, b) => {
      return a.url.localeCompare(b.url);
    });

    sortedCalendars.forEach((calendar, index) => {
      const colorIndex = index % CALENDAR_COLORS.length;
      colorMap.set(calendar.url, CALENDAR_COLORS[colorIndex]);
    });

    return colorMap;
  }, [calendars]);
}
