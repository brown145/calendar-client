import type { Event, Calendar } from "@offline-calendar/domain";
import type { ChangeLogEntry } from "./memoryStore";

export interface Store {
  // Events
  createEvent(event: Event): void;
  updateEvent(event: Event): void;
  deleteEvent(eventId: string): void;
  getEvent(eventId: string): Event | undefined;
  getAllEvents(): Event[];

  // Calendars
  createCalendar(calendar: Calendar): void;
  updateCalendar(calendar: Calendar): void;
  deleteCalendar(calendarId: string): void;
  getCalendar(calendarId: string): Calendar | undefined;
  getAllCalendars(): Calendar[];

  // Change log
  getChangesSince(cursor: number | null): ChangeLogEntry[];
  getLatestCursor(): number;
}
