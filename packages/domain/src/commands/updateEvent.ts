import type { Component } from "../model/ICalEvent";
import {
  setEventSummary,
  setEventDescription,
  setEventStart,
  setEventEnd,
  setEventLocation,
  setEventDtstamp,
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
