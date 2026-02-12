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

/** Attendee with mailto, optional CN (common name) and PARTSTAT (RSVP status) */
export interface ICalAttendee {
  mailto: string;
  cn?: string;
  partstat?: "NEEDS-ACTION" | "ACCEPTED" | "DECLINED" | "TENTATIVE";
}

/** Organizer with mailto and optional CN */
export interface ICalOrganizer {
  mailto: string;
  cn?: string;
}

/** Conference (RFC 7986) with URI and optional feature/label */
export interface ICalConference {
  uri: string;
  feature?: string;
  label?: string;
}

/** PARTSTAT value for display (derived from first attendee or "my" attendee) */
export type PartStat = "NEEDS-ACTION" | "ACCEPTED" | "DECLINED" | "TENTATIVE";

/** CLASS (visibility) */
export type EventClass = "PUBLIC" | "PRIVATE" | "CONFIDENTIAL";

/** TRANSP (busy/free) */
export type EventTransp = "OPAQUE" | "TRANSPARENT";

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
    // All-day events use DATE value (no time). ical.js parses string values as date-time,
    // so we use ICAL.Time.fromJSDate (start of day) then set VALUE=DATE for serialization.
    const normalized = datetime.startOf("day");
    const jsDate = normalized.toJSDate();
    if (!(jsDate instanceof Date) || isNaN(jsDate.getTime())) {
      throw new Error(`Invalid date for all-day event: ${datetime.toString()}`);
    }
    const icalTime = ICAL.Time.fromJSDate(jsDate);
    vevent.removeAllProperties("dtstart");
    vevent.addPropertyWithValue("dtstart", icalTime);
    const dtstartProp = vevent.getFirstProperty("dtstart");
    if (dtstartProp) {
      dtstartProp.setParameter("value", "DATE");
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
    // All-day events use DATE value; iCal DTEND is exclusive (day after last day).
    // If end is same as or before start, treat as single-day and store start + 1 day.
    const start = getEventStart(vevent);
    const startDay = start.startOf("day");
    let endToStore = datetime.startOf("day");
    if (endToStore <= startDay) {
      endToStore = startDay.plus({ days: 1 });
    }
    const jsDate = endToStore.toJSDate();
    if (!(jsDate instanceof Date) || isNaN(jsDate.getTime())) {
      throw new Error(`Invalid date for all-day event: ${datetime.toString()}`);
    }
    const icalTime = ICAL.Time.fromJSDate(jsDate);
    vevent.removeAllProperties("dtend");
    vevent.addPropertyWithValue("dtend", icalTime);
    const dtendProp = vevent.getFirstProperty("dtend");
    if (dtendProp) {
      dtendProp.setParameter("value", "DATE");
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
 * Get all ATTENDEEs with CN and PARTSTAT parameters
 */
export function getEventAttendees(vevent: Component): ICalAttendee[] {
  const props = vevent.getAllProperties("attendee") as { getFirstValue(): string; getParameter?(n: string): string }[];
  if (!props || props.length === 0) return [];
  return props.map((p) => {
    const value = p.getFirstValue();
    const mailto = typeof value === "string" ? value : String(value ?? "");
    const cn = p.getParameter?.("cn");
    const partstat = p.getParameter?.("partstat") as ICalAttendee["partstat"] | undefined;
    return { mailto, cn: cn ?? undefined, partstat };
  });
}

/**
 * Replace all ATTENDEE properties
 */
export function setEventAttendees(
  vevent: Component,
  attendees: ICalAttendee[],
): void {
  vevent.removeAllProperties("attendee");
  attendees.forEach((a) => {
    const value = a.mailto.startsWith("mailto:") ? a.mailto : `mailto:${a.mailto}`;
    vevent.addPropertyWithValue("attendee", value);
    const props = vevent.getAllProperties("attendee") as { setParameter(n: string, v: string): void }[];
    const prop = props[props.length - 1];
    if (prop) {
      if (a.cn) prop.setParameter("cn", a.cn);
      if (a.partstat) prop.setParameter("partstat", a.partstat);
    }
  });
}

/**
 * Get ORGANIZER (first organizer)
 */
export function getEventOrganizer(vevent: Component): ICalOrganizer | undefined {
  const value = vevent.getFirstPropertyValue("organizer");
  if (value == null || value === "") return undefined;
  const mailto = typeof value === "string" ? value : String(value);
  const prop = vevent.getFirstProperty("organizer") as { getParameter?(n: string): string } | null;
  const cn = prop?.getParameter?.("cn");
  return { mailto, cn: cn ?? undefined };
}

/**
 * Set or remove ORGANIZER
 */
export function setEventOrganizer(vevent: Component, organizer: ICalOrganizer | undefined): void {
  vevent.removeAllProperties("organizer");
  if (organizer) {
    const value = organizer.mailto.startsWith("mailto:") ? organizer.mailto : `mailto:${organizer.mailto}`;
    vevent.addPropertyWithValue("organizer", value);
    const prop = vevent.getFirstProperty("organizer") as { setParameter(n: string, v: string): void } | null;
    if (prop && organizer.cn) prop.setParameter("cn", organizer.cn);
  }
}

/**
 * Derive "my" PARTSTAT from first attendee (or undefined if no attendees)
 */
export function getEventPartstat(vevent: Component): PartStat | undefined {
  const attendees = getEventAttendees(vevent);
  const first = attendees[0];
  if (!first) return undefined;
  return (first.partstat as PartStat) ?? undefined;
}

/**
 * Get first CONFERENCE (RFC 7986)
 */
export function getEventConference(vevent: Component): ICalConference | undefined {
  const prop = vevent.getFirstProperty("conference") as { getFirstValue(): string; getParameter?(n: string): string } | null;
  if (!prop) return undefined;
  const value = prop.getFirstValue();
  const uri = typeof value === "string" ? value : String(value ?? "");
  if (!uri) return undefined;
  const feature = prop.getParameter?.("feature");
  const label = prop.getParameter?.("label");
  return { uri, feature: feature ?? undefined, label: label ?? undefined };
}

/**
 * Set or remove CONFERENCE (single; RFC 7986)
 */
export function setEventConference(vevent: Component, conf: ICalConference | undefined): void {
  vevent.removeAllProperties("conference");
  if (conf) {
    vevent.addPropertyWithValue("conference", conf.uri);
    const prop = vevent.getFirstProperty("conference") as { setParameter(n: string, v: string): void } | null;
    if (prop) {
      if (conf.feature) prop.setParameter("feature", conf.feature);
      if (conf.label) prop.setParameter("label", conf.label);
    }
  }
}

/**
 * Get CATEGORIES as array (comma-separated or multiple values)
 */
export function getEventCategories(vevent: Component): string[] {
  const value = vevent.getFirstPropertyValue("categories");
  if (value == null || value === "") return [];
  if (Array.isArray(value)) return value.map(String);
  const s = String(value);
  return s.split(",").map((x) => x.trim()).filter(Boolean);
}

/**
 * Set CATEGORIES
 */
export function setEventCategories(vevent: Component, categories: string[]): void {
  vevent.removeAllProperties("categories");
  if (categories.length > 0) {
    vevent.addPropertyWithValue("categories", categories.join(","));
  }
}

/**
 * Get RRULE string if present
 */
export function getEventRrule(vevent: Component): string | undefined {
  const value = vevent.getFirstPropertyValue("rrule");
  if (value == null || value === "") return undefined;
  return String(value);
}

/**
 * Set or remove RRULE
 */
export function setEventRrule(vevent: Component, rrule: string | undefined): void {
  vevent.removeAllProperties("rrule");
  if (rrule) vevent.addPropertyWithValue("rrule", rrule);
}

/**
 * Get CLASS (PUBLIC, PRIVATE, CONFIDENTIAL)
 */
export function getEventClass(vevent: Component): EventClass | undefined {
  const value = vevent.getFirstPropertyValue("class");
  if (value == null || value === "") return undefined;
  const s = String(value).toUpperCase();
  if (s === "PUBLIC" || s === "PRIVATE" || s === "CONFIDENTIAL") return s;
  return undefined;
}

/**
 * Set CLASS
 */
export function setEventClass(vevent: Component, value: EventClass | undefined): void {
  vevent.removeAllProperties("class");
  if (value) vevent.addPropertyWithValue("class", value);
}

/**
 * Get TRANSP (OPAQUE = busy, TRANSPARENT = free)
 */
export function getEventTransp(vevent: Component): EventTransp {
  const value = vevent.getFirstPropertyValue("transp");
  if (value == null || value === "") return "OPAQUE";
  const s = String(value).toUpperCase();
  return s === "TRANSPARENT" ? "TRANSPARENT" : "OPAQUE";
}

/**
 * Set TRANSP
 */
export function setEventTransp(vevent: Component, value: EventTransp): void {
  vevent.removeAllProperties("transp");
  vevent.addPropertyWithValue("transp", value);
}

/**
 * Get RESOURCES as array
 */
export function getEventResources(vevent: Component): string[] {
  const value = vevent.getFirstPropertyValue("resources");
  if (value == null || value === "") return [];
  if (Array.isArray(value)) return value.map(String);
  const s = String(value);
  return s.split(",").map((x) => x.trim()).filter(Boolean);
}

/**
 * Set RESOURCES
 */
export function setEventResources(vevent: Component, resources: string[]): void {
  vevent.removeAllProperties("resources");
  if (resources.length > 0) {
    vevent.addPropertyWithValue("resources", resources.join(","));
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
    attendees?: ICalAttendee[];
    organizer?: ICalOrganizer;
    conference?: ICalConference;
    categories?: string[];
    rrule?: string;
    class?: EventClass;
    transp?: EventTransp;
    resources?: string[];
  },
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

  if (options?.attendees?.length) {
    setEventAttendees(vevent, options.attendees);
  }
  if (options?.organizer) {
    setEventOrganizer(vevent, options.organizer);
  }
  if (options?.conference) {
    setEventConference(vevent, options.conference);
  }
  if (options?.categories?.length) {
    setEventCategories(vevent, options.categories);
  }
  if (options?.rrule) {
    setEventRrule(vevent, options.rrule);
  }
  if (options?.class) {
    setEventClass(vevent, options.class);
  }
  if (options?.transp) {
    setEventTransp(vevent, options.transp);
  }
  if (options?.resources?.length) {
    setEventResources(vevent, options.resources);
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
