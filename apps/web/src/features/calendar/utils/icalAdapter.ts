import type { Component } from "@offline-calendar/domain";
import {
  getEventSummary,
  getEventDescription,
  getEventStart,
  getEventEnd,
  getEventLocation,
  getEventUid,
  isAllDay,
} from "@offline-calendar/domain";

/**
 * Simplified event format for UI components
 * This bridges iCal Components to the existing UI layer
 */
export interface UIEvent {
  id: string; // UID
  calendarId: string; // Calendar URL
  title: string;
  description?: string;
  start: string; // ISO string
  end: string; // ISO string
  allDay: boolean;
  location?: string;
  // Optional fields for compatibility
  syncStatus?: "pending" | "syncing" | "synced" | "error";
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Convert iCal Component to UI-friendly event format
 */
export function veventToUIEvent(vevent: Component, calendarUrl: string): UIEvent {
  return {
    id: getEventUid(vevent),
    calendarId: calendarUrl,
    title: getEventSummary(vevent),
    description: getEventDescription(vevent),
    start: getEventStart(vevent).toISO() || "",
    end: getEventEnd(vevent).toISO() || "",
    allDay: isAllDay(vevent),
    location: getEventLocation(vevent),
  };
}

/**
 * Convert array of Components to UI events
 * Requires calendar URL mapping
 */
export function veventsToUIEvents(
  vevents: Component[],
  calendarUrlMap: Map<string, string> // Map from event UID to calendar URL
): UIEvent[] {
  return vevents.map((vevent) => {
    const uid = getEventUid(vevent);
    const calendarUrl = calendarUrlMap.get(uid) || "";
    return veventToUIEvent(vevent, calendarUrl);
  });
}
