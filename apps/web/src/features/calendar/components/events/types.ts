/**
 * Event status for visual state (border, rail, strikethrough).
 * Maps from API/legacy enums in parent or adapter.
 */
export type EventStatus =
  | "confirmed"
  | "tentative"
  | "emphasized"
  | "past"
  | "scheduled"
  | "unconfirmed";

/**
 * Completion/RSVP-style status for optional icon and title strikethrough.
 */
export type CompletionStatus =
  | { completed: boolean }
  | { accepted: boolean }
  | null;

/**
 * Minimal event shape for calendar event rendering components.
 * Compatible with EventLike (@offline-calendar/ui) and UIEvent (icalAdapter).
 */
export interface CalendarEventLike {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  calendarId?: string;
  /** Secondary line (e.g. time range); can be derived from start/end if omitted. */
  subtitle?: string;
  /** Tertiary line (e.g. location). */
  detail?: string;
  /** Visual status; default "confirmed". */
  status?: EventStatus;
  /** When set, show completion/response icon and optional strikethrough. */
  completion?: CompletionStatus;
}
