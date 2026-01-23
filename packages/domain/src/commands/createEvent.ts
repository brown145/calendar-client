import { DateTime } from "luxon";
import { createVEVENT, type Component } from "../model/ICalEvent";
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

  // Validate date range
  if (command.end <= command.start) {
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
    command.start,
    command.end,
    {
      description: command.description,
      location: command.location,
      allDay: command.allDay,
    }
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
