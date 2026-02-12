import type { Component } from "@offline-calendar/domain";
import type { ICalAttendee, ICalConference } from "@offline-calendar/domain";
import {
  getEventSummary,
  getEventDescription,
  getEventStart,
  getEventEnd,
  getEventLocation,
  getEventUid,
  isAllDay,
  getEventPartstat,
  getEventAttendees,
  getEventConference,
  getEventCategories,
  getEventRrule,
  getEventClass,
  getEventTransp,
  getEventResources,
} from "@offline-calendar/domain";

/** PARTSTAT for UI (RSVP status) */
export type PartStat = "NEEDS-ACTION" | "ACCEPTED" | "DECLINED" | "TENTATIVE";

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
  partstat?: PartStat;
  attendees?: ICalAttendee[];
  conference?: ICalConference;
  categories?: string[];
  rrule?: string;
  class?: "PUBLIC" | "PRIVATE" | "CONFIDENTIAL";
  transp?: "OPAQUE" | "TRANSPARENT";
  resources?: string[];
  // Optional fields for compatibility
  syncStatus?: "pending" | "syncing" | "synced" | "error";
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Heuristic: events stored as DATE-TIME at midnight (e.g. 00:00–00:00 next day)
 * are effectively all-day; treat them as allDay so they render in the all-day header.
 */
function isEffectivelyAllDay(vevent: Component): boolean {
  const start = getEventStart(vevent);
  const end = getEventEnd(vevent);
  if (!start.isValid || !end.isValid) return false;
  const startDay = start.startOf("day");
  const endDay = end.startOf("day");
  if (!start.equals(startDay) || !end.equals(endDay)) return false;
  const daysDiff = endDay.diff(startDay, "days").days;
  return daysDiff >= 0 && daysDiff <= 1;
}

/**
 * Convert iCal Component to UI-friendly event format
 */
export function veventToUIEvent(vevent: Component, calendarUrl: string): UIEvent {
  const start = getEventStart(vevent);
  const end = getEventEnd(vevent);
  const allDay =
    isAllDay(vevent) || isEffectivelyAllDay(vevent);
  return {
    id: getEventUid(vevent),
    calendarId: calendarUrl,
    title: getEventSummary(vevent),
    description: getEventDescription(vevent),
    start: start.toISO() || "",
    end: end.toISO() || "",
    allDay,
    location: getEventLocation(vevent),
    partstat: getEventPartstat(vevent),
    attendees: getEventAttendees(vevent).length ? getEventAttendees(vevent) : undefined,
    conference: getEventConference(vevent),
    categories: getEventCategories(vevent).length ? getEventCategories(vevent) : undefined,
    rrule: getEventRrule(vevent),
    class: getEventClass(vevent),
    transp: getEventTransp(vevent),
    resources: getEventResources(vevent).length ? getEventResources(vevent) : undefined,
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
