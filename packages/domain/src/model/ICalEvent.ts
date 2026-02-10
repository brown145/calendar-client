import { DateTime } from "luxon";
// eslint-disable-next-line @typescript-eslint/no-var-requires
const ICAL = require("ical.js") as { 
  Component: new (name: string | any[]) => any; 
  parse: (str: string) => any[];
  Time: {
    fromJSDate: (date: Date) => any;
    fromDateTimeString: (str: string) => any;
  };
};

// Type alias for Component from ical.js
// ICAL.Component is the actual class, but we export it as Component for convenience
export type Component = InstanceType<typeof ICAL.Component>;

/**
 * Helper functions to work with iCal VEVENT components
 */

/**
 * Get the SUMMARY (title) of an event
 */
export function getEventSummary(vevent: Component): string {
  const summary = vevent.getFirstPropertyValue("summary");
  return summary ? String(summary) : "";
}

/**
 * Set the SUMMARY (title) of an event
 */
export function setEventSummary(vevent: Component, title: string): void {
  vevent.updatePropertyWithValue("summary", title);
}

/**
 * Get the DESCRIPTION of an event
 */
export function getEventDescription(vevent: Component): string | undefined {
  const description = vevent.getFirstPropertyValue("description");
  return description ? String(description) : undefined;
}

/**
 * Set the DESCRIPTION of an event
 */
export function setEventDescription(vevent: Component, description: string | undefined): void {
  if (description) {
    vevent.updatePropertyWithValue("description", description);
  } else {
    vevent.removeAllProperties("description");
  }
}

/**
 * Normalize an iCal property value to a JS Date (avoids ical.js calling .substr on non-strings).
 */
function toJSDateFromICalValue(icalTime: unknown): Date | null {
  if (icalTime && typeof icalTime === "object" && "toJSDate" in icalTime) {
    const jsDate = (icalTime as { toJSDate: () => Date }).toJSDate();
    return jsDate instanceof Date && !isNaN(jsDate.getTime()) ? jsDate : null;
  }
  if (icalTime instanceof Date && !isNaN(icalTime.getTime())) {
    return icalTime;
  }
  if (typeof icalTime === "string") {
    const dt = DateTime.fromISO(icalTime);
    return dt.isValid ? dt.toJSDate() : null;
  }
  if (typeof icalTime === "number" && !isNaN(icalTime)) {
    const d = new Date(icalTime);
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
}

/**
 * Get the DTSTART (start time) of an event as DateTime
 */
export function getEventStart(vevent: Component): DateTime {
  const dtstart = vevent.getFirstProperty("dtstart");
  if (!dtstart) {
    throw new Error("VEVENT missing DTSTART");
  }

  const icalTime = dtstart.getFirstValue();
  const jsDate = toJSDateFromICalValue(icalTime);
  if (jsDate) {
    return DateTime.fromJSDate(jsDate);
  }
  throw new Error("Invalid DTSTART value");
}

/**
 * Set the DTSTART (start time) of an event
 */
export function setEventStart(vevent: Component, datetime: DateTime, allDay: boolean = false): void {
  // Validate DateTime first
  if (!datetime.isValid) {
    throw new Error(`Invalid DateTime for event start: ${datetime.invalidReason}`);
  }

  if (allDay) {
    // All-day events use DATE value (no time)
    // Normalize to start of day in local timezone to ensure valid ISO date
    const normalized = datetime.startOf("day");
    const dateStr = normalized.toISODate();
    if (!dateStr || typeof dateStr !== "string") {
      throw new Error(`Invalid date for all-day event: ${datetime.toString()}, got: ${dateStr}`);
    }
    vevent.updatePropertyWithValue("dtstart", dateStr);
    const dtstart = vevent.getFirstProperty("dtstart");
    if (dtstart) {
      dtstart.setParameter("value", "DATE");
    }
  } else {
    // Timed events use DATE-TIME value
    const jsDate = datetime.toJSDate();
    if (!(jsDate instanceof Date) || isNaN(jsDate.getTime())) {
      throw new Error(`Invalid Date conversion for event start: ${datetime.toString()}`);
    }
    const icalTime = ICAL.Time.fromJSDate(jsDate);
    vevent.removeAllProperties("dtstart");
    vevent.addPropertyWithValue("dtstart", icalTime);
    const dtstartProp = vevent.getFirstProperty("dtstart");
    if (dtstartProp) {
      dtstartProp.setParameter("value", "DATE-TIME");
    }
  }
}

/**
 * Get the DTEND (end time) of an event as DateTime
 */
export function getEventEnd(vevent: Component): DateTime {
  const dtend = vevent.getFirstProperty("dtend");
  if (!dtend) {
    // If no DTEND, check for DURATION
    const duration = vevent.getFirstProperty("duration");
    if (duration) {
      const start = getEventStart(vevent);
      // Parse duration and add to start
      // For now, fallback to start + 1 hour
      // TODO: Parse DURATION property properly
      return start.plus({ hours: 1 });
    }
    // Fallback: use DTSTART + 1 hour
    return getEventStart(vevent).plus({ hours: 1 });
  }

  const icalTime = dtend.getFirstValue();
  const jsDate = toJSDateFromICalValue(icalTime);
  if (jsDate) {
    return DateTime.fromJSDate(jsDate);
  }
  throw new Error("Invalid DTEND value");
}

/**
 * Set the DTEND (end time) of an event
 */
export function setEventEnd(vevent: Component, datetime: DateTime, allDay: boolean = false): void {
  // Validate DateTime first
  if (!datetime.isValid) {
    throw new Error(`Invalid DateTime for event end: ${datetime.invalidReason}`);
  }

  if (allDay) {
    // All-day events use DATE value (no time)
    // Normalize to start of day in local timezone to ensure valid ISO date
    const normalized = datetime.startOf("day");
    const dateStr = normalized.toISODate();
    if (!dateStr || typeof dateStr !== "string") {
      throw new Error(`Invalid date for all-day event: ${datetime.toString()}, got: ${dateStr}`);
    }
    vevent.updatePropertyWithValue("dtend", dateStr);
    const dtend = vevent.getFirstProperty("dtend");
    if (dtend) {
      dtend.setParameter("value", "DATE");
    }
  } else {
    // Timed events use DATE-TIME value
    const jsDate = datetime.toJSDate();
    if (!(jsDate instanceof Date) || isNaN(jsDate.getTime())) {
      throw new Error(`Invalid Date conversion for event end: ${datetime.toString()}`);
    }
    const icalTime = ICAL.Time.fromJSDate(jsDate);
    vevent.removeAllProperties("dtend");
    vevent.addPropertyWithValue("dtend", icalTime);
    const dtendProp = vevent.getFirstProperty("dtend");
    if (dtendProp) {
      dtendProp.setParameter("value", "DATE-TIME");
    }
  }
}

/**
 * Get the LOCATION of an event
 */
export function getEventLocation(vevent: Component): string | undefined {
  const location = vevent.getFirstPropertyValue("location");
  return location ? String(location) : undefined;
}

/**
 * Set the LOCATION of an event
 */
export function setEventLocation(vevent: Component, location: string | undefined): void {
  if (location) {
    vevent.updatePropertyWithValue("location", location);
  } else {
    vevent.removeAllProperties("location");
  }
}

/**
 * Get the UID of an event
 */
export function getEventUid(vevent: Component): string {
  const uid = vevent.getFirstPropertyValue("uid");
  if (!uid) {
    throw new Error("VEVENT missing UID");
  }
  return String(uid);
}

/**
 * Set the UID of an event
 */
export function setEventUid(vevent: Component, uid: string): void {
  vevent.updatePropertyWithValue("uid", uid);
}

/**
 * Check if an event is all-day
 */
export function isAllDay(vevent: Component): boolean {
  const dtstart = vevent.getFirstProperty("dtstart");
  if (!dtstart) {
    return false;
  }
  return dtstart.getParameter("value") === "DATE";
}

/**
 * Create a new VEVENT component with required properties
 */
export function createVEVENT(
  uid: string,
  summary: string,
  dtstart: DateTime,
  dtend: DateTime,
  options?: {
    description?: string;
    location?: string;
    allDay?: boolean;
  }
): Component {
  const vevent = new ICAL.Component("vevent");
  
  setEventUid(vevent, uid);
  setEventSummary(vevent, summary);
  setEventStart(vevent, dtstart, options?.allDay ?? false);
  setEventEnd(vevent, dtend, options?.allDay ?? false);
  
  if (options?.description) {
    setEventDescription(vevent, options.description);
  }
  
  if (options?.location) {
    setEventLocation(vevent, options.location);
  }

  // Add DTSTAMP (required by RFC 5545)
  setEventDtstamp(vevent);

  return vevent;
}

/**
 * Set DTSTAMP to now (use ICAL.Time so ical.js does not call .substr on a raw Date)
 */
export function setEventDtstamp(vevent: Component): void {
  const dtstampTime = ICAL.Time.fromJSDate(new Date());
  vevent.removeAllProperties("dtstamp");
  vevent.addPropertyWithValue("dtstamp", dtstampTime);
}

/**
 * Convert VEVENT component to iCal string
 */
export function veventToICalString(vevent: Component): string {
  const calendar = new ICAL.Component("vcalendar");
  calendar.addPropertyWithValue("version", "2.0");
  calendar.addPropertyWithValue("prodid", "-//Offline Calendar//EN");
  calendar.addSubcomponent(vevent);
  return calendar.toString();
}

/**
 * Parse iCal string to VEVENT component
 */
export function parseICalString(icalString: string): Component {
  const jcalData = ICAL.parse(icalString);
  const calendar = new ICAL.Component(jcalData);
  const vevent = calendar.getFirstSubcomponent("vevent");
  if (!vevent) {
    throw new Error("iCal string does not contain a VEVENT");
  }
  return vevent;
}
