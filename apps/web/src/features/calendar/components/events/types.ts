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

/** RSVP / PARTSTAT for block styling (Accepted, Tentative, Declined, Needs-Action) */
export type PartStat = "NEEDS-ACTION" | "ACCEPTED" | "DECLINED" | "TENTATIVE";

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
  /** RSVP status for styling (solid / striped / declined / needs-action). */
  partstat?: PartStat;
  /** Visibility (CLASS); optional for styling. */
  class?: "PUBLIC" | "PRIVATE" | "CONFIDENTIAL";
  /** Busy/free (TRANSP); optional for styling. */
  transp?: "OPAQUE" | "TRANSPARENT";
}
