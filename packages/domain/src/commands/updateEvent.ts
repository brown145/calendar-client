import type { Component } from "../model/ICalEvent";
import type { ICalAttendee, ICalConference, ICalOrganizer, EventClass, EventTransp } from "../model/ICalEvent";
import {
  setEventSummary,
  setEventDescription,
  setEventStart,
  setEventEnd,
  setEventLocation,
  setEventDtstamp,
  setEventAttendees,
  setEventOrganizer,
  setEventConference,
  setEventCategories,
  setEventRrule,
  setEventClass,
  setEventTransp,
  setEventResources,
  getEventStart,
  getEventEnd,
  isAllDay,
  parseICalString,
  veventToICalString,
} from "../model/ICalEvent";
import { validateVEVENT } from "../validation/validateEvent";
import { DateTime } from "luxon";

export interface UpdateEventCommand {
  vevent: Component;
  updates: {
    title?: string;
    description?: string;
    start?: DateTime;
    end?: DateTime;
    allDay?: boolean;
    location?: string;
    attendees?: ICalAttendee[];
    organizer?: ICalOrganizer;
    conference?: ICalConference;
    categories?: string[];
    rrule?: string;
    class?: EventClass;
    transp?: EventTransp;
    resources?: string[];
  };
}

export interface UpdateEventResult {
  success: boolean;
  vevent?: Component;
  errors?: Array<{ field: string; message: string }>;
}

/**
 * Update an existing event command
 * Validates the updates and returns either an updated VEVENT component or validation errors
 */
export function executeUpdateEvent(
  command: UpdateEventCommand
): UpdateEventResult {
  // Re-parse from iCal string to get a proper Component (avoids .clone() when vevent comes from another bundle/context and loses prototype)
  const icalString = veventToICalString(command.vevent);
  const vevent = parseICalString(icalString);

  // Apply updates
  if (command.updates.title !== undefined) {
    setEventSummary(vevent, command.updates.title);
  }
  if (command.updates.description !== undefined) {
    setEventDescription(vevent, command.updates.description);
  }
  
  // Determine all-day status
  const allDay = command.updates.allDay !== undefined 
    ? command.updates.allDay 
    : isAllDay(vevent);

  // Update start time
  if (command.updates.start) {
    if (!command.updates.start.isValid) {
      return {
        success: false,
        errors: [
          {
            field: "start",
            message: `Invalid DateTime: ${command.updates.start.invalidReason}`,
          },
        ],
      };
    }
    setEventStart(vevent, command.updates.start, allDay);
  }

  // Update end time
  if (command.updates.end) {
    if (!command.updates.end.isValid) {
      return {
        success: false,
        errors: [
          {
            field: "end",
            message: `Invalid DateTime: ${command.updates.end.invalidReason}`,
          },
        ],
      };
    }
    setEventEnd(vevent, command.updates.end, allDay);
  } else if (command.updates.start) {
    // If only start changed, update end to maintain duration
    const oldStart = getEventStart(command.vevent);
    const oldEnd = getEventEnd(command.vevent);
    const duration = oldEnd.diff(oldStart);
    const newEnd = command.updates.start.plus(duration);
    setEventEnd(vevent, newEnd, allDay);
  }

  // Validate date range
  const start = getEventStart(vevent);
  const end = getEventEnd(vevent);
  if (end <= start) {
    return {
      success: false,
      errors: [
        {
          field: "end",
          message: "End time must be after start time",
        },
      ],
    };
  }

  if (command.updates.location !== undefined) {
    setEventLocation(vevent, command.updates.location);
  }

  if (command.updates.attendees !== undefined) {
    setEventAttendees(vevent, command.updates.attendees);
  }
  if (command.updates.organizer !== undefined) {
    setEventOrganizer(vevent, command.updates.organizer);
  }
  if (command.updates.conference !== undefined) {
    setEventConference(vevent, command.updates.conference);
  }
  if (command.updates.categories !== undefined) {
    setEventCategories(vevent, command.updates.categories);
  }
  if (command.updates.rrule !== undefined) {
    setEventRrule(vevent, command.updates.rrule);
  }
  if (command.updates.class !== undefined) {
    setEventClass(vevent, command.updates.class);
  }
  if (command.updates.transp !== undefined) {
    setEventTransp(vevent, command.updates.transp);
  }
  if (command.updates.resources !== undefined) {
    setEventResources(vevent, command.updates.resources);
  }

  // Update DTSTAMP (use ICAL.Time so ical.js serialization does not call .substr on a raw Date)
  setEventDtstamp(vevent);

  // Validate
  const validation = validateVEVENT(vevent);

  if (!validation.valid) {
    return {
      success: false,
      errors: validation.errors,
    };
  }

  return {
    success: true,
    vevent: validation.vevent!,
  };
}
