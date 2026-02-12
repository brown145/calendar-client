import { DateTime } from "luxon";
import {
  createVEVENT,
  type Component,
  type ICalAttendee,
  type ICalConference,
  type ICalOrganizer,
  type EventClass,
  type EventTransp,
} from "../model/ICalEvent";
import { generateId } from "../model/ids";
import { validateVEVENT } from "../validation/validateEvent";

export interface CreateEventCommand {
  calendarUrl: string;
  title: string;
  start: DateTime;
  end: DateTime;
  description?: string;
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
}

export interface CreateEventResult {
  success: boolean;
  vevent?: Component;
  errors?: Array<{ field: string; message: string }>;
}

/**
 * Create a new event command
 * Validates the input and returns either a valid VEVENT component or validation errors
 */
export function executeCreateEvent(
  command: CreateEventCommand
): CreateEventResult {
  // Generate UID
  const uid = generateId();

  // Validate DateTime objects
  if (!command.start.isValid || !command.end.isValid) {
    return {
      success: false,
      errors: [
        {
          field: command.start.isValid ? "end" : "start",
          message: `Invalid DateTime: ${command.start.isValid ? command.end.invalidReason : command.start.invalidReason}`,
        },
      ],
    };
  }

  // For all-day events, same start/end means single day; normalize to exclusive end (start + 1 day)
  let start = command.start;
  let end = command.end;
  if (command.allDay && end <= start) {
    end = start.plus({ days: 1 });
  }

  // Validate date range (timed events must have end > start)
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

  // Create VEVENT
  const vevent = createVEVENT(
    uid,
    command.title,
    start,
    end,
    {
      description: command.description,
      location: command.location,
      allDay: command.allDay,
      attendees: command.attendees,
      organizer: command.organizer,
      conference: command.conference,
      categories: command.categories,
      rrule: command.rrule,
      class: command.class,
      transp: command.transp,
      resources: command.resources,
    },
  );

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
