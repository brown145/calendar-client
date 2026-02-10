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
}
