"use client";

import { useMemo } from "react";
import type { CalDAVCalendar } from "@offline-calendar/domain";

const CALENDAR_COLORS = [
  "#3b82f6", // blue
  "#ef4444", // red
  "#10b981", // green
  "#f59e0b", // amber
  "#8b5cf6", // purple
  "#ec4899", // pink
  "#06b6d4", // cyan
  "#84cc16", // lime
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
