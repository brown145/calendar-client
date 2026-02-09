"use client";

import { useMemo } from "react";
import type { CalDAVCalendar } from "@offline-calendar/domain";

const CALENDAR_COLORS = [
  "var(--primary)",
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--sidebar-primary)",
  "oklch(0.4214 0.0471 331.9962)",
  "oklch(0.4546 0.0231 312.5907)",
  "oklch(0.3561 0.0267 333.6399)",
  "var(--chart-3)",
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
  calendars: CalDAVCalendar[]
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
