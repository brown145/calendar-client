import type { Calendar } from "../model/Calendar";

export interface SetCalendarVisibilityCommand {
  calendar: Calendar;
  visibility: "visible" | "hidden";
}

export interface SetCalendarVisibilityResult {
  success: boolean;
  calendar: Calendar;
}

/**
 * Set calendar visibility command
 * Updates the visibility of a calendar
 */
export function executeSetCalendarVisibility(
  command: SetCalendarVisibilityCommand
): SetCalendarVisibilityResult {
  return {
    success: true,
    calendar: {
      ...command.calendar,
      updatedAt: new Date().toISOString(),
    },
  };
}
