import { DateTime } from "luxon";
import type { Component } from "../model/ICalEvent";
import type { CalDAVCalendar } from "../model/CalDAVCalendar";

/**
 * Repository interface for calendar data operations
 * This is a port in hexagonal architecture - the implementation lives in packages/data-local
 */
export interface CalendarRepository {
  // Events (iCal VEVENT components)
  createEvent(vevent: Component, calendarUrl: string): Promise<Component>;
  updateEvent(vevent: Component, url: string, etag?: string): Promise<Component>;
  deleteEvent(url: string): Promise<void>;
  getEvent(uid: string): Promise<Component | null>;
  getEventsByCalendar(calendarUrl: string): Promise<Component[]>;
  getEventsInRange(start: DateTime, end: DateTime): Promise<Component[]>;
  getEventsByDay(date: DateTime): Promise<Component[]>;

  // Calendars (CalDAV collections)
  createCalendar(calendar: CalDAVCalendar): Promise<CalDAVCalendar>;
  updateCalendar(calendar: CalDAVCalendar): Promise<CalDAVCalendar>;
  getCalendar(calendarUrl: string): Promise<CalDAVCalendar | null>;
  getAllCalendars(): Promise<CalDAVCalendar[]>;
  
  // Reactive subscriptions (for UI updates when data changes)
  subscribeToCalendars(callback: (calendars: CalDAVCalendar[]) => void): () => void;
  subscribeToEventsInRange(
    start: DateTime,
    end: DateTime,
    callback: (events: Component[]) => void
  ): () => void;
}
