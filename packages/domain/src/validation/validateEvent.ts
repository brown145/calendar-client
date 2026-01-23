import type { Component } from "../model/ICalEvent";
import {
  getEventSummary,
  getEventStart,
  getEventEnd,
  getEventUid,
} from "../model/ICalEvent";

export interface ValidationError {
  field: string;
  message: string;
}

/**
 * Validate a VEVENT component
 */
export function validateVEVENT(vevent: Component): {
  valid: boolean;
  errors: ValidationError[];
  vevent?: Component;
} {
  const errors: ValidationError[] = [];

  // Check required properties
  try {
    getEventUid(vevent);
  } catch (error) {
    errors.push({
      field: "uid",
      message: "VEVENT must have a UID",
    });
  }

  try {
    getEventSummary(vevent);
  } catch (error) {
    errors.push({
      field: "summary",
      message: "VEVENT must have a SUMMARY",
    });
  }

  // Validate dates
  let start: ReturnType<typeof getEventStart> | null = null;
  let end: ReturnType<typeof getEventEnd> | null = null;

  try {
    start = getEventStart(vevent);
    if (!start.isValid) {
      errors.push({ field: "dtstart", message: "Invalid start date" });
    }
  } catch (error) {
    errors.push({
      field: "dtstart",
      message: error instanceof Error ? error.message : "Missing or invalid DTSTART",
    });
  }

  try {
    end = getEventEnd(vevent);
    if (!end.isValid) {
      errors.push({ field: "dtend", message: "Invalid end date" });
    }
  } catch (error) {
    errors.push({
      field: "dtend",
      message: error instanceof Error ? error.message : "Missing or invalid DTEND",
    });
  }

  // Validate date range
  if (start && end && start.isValid && end.isValid && end <= start) {
    errors.push({
      field: "dtend",
      message: "End date must be after start date",
    });
  }

  // Validate summary length
  try {
    const summary = getEventSummary(vevent);
    if (summary.length > 200) {
      errors.push({
        field: "summary",
        message: "Summary must be 200 characters or less",
      });
    }
    if (summary.length === 0) {
      errors.push({
        field: "summary",
        message: "Summary cannot be empty",
      });
    }
  } catch (error) {
    // Already handled above
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return { valid: true, errors: [], vevent };
}
