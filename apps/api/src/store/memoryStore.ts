import type { Event, Calendar } from "@offline-calendar/domain";

export interface ChangeLogEntry {
  cursor: number;
  type: "create" | "update" | "delete";
  entityType: "event" | "calendar";
  entityId: string;
  data?: Event | Calendar;
  timestamp: string;
}

export class MemoryStore {
  private events = new Map<string, Event>();
  private calendars = new Map<string, Calendar>();
  private changeLog: ChangeLogEntry[] = [];
  private nextCursor = 1;

  // Events
  createEvent(event: Event): void {
    this.events.set(event.id, event);
    this.addChangeLog("create", "event", event.id, event);
  }

  updateEvent(event: Event): void {
    this.events.set(event.id, event);
    this.addChangeLog("update", "event", event.id, event);
  }

  deleteEvent(eventId: string): void {
    this.events.delete(eventId);
    this.addChangeLog("delete", "event", eventId);
  }

  getEvent(eventId: string): Event | undefined {
    return this.events.get(eventId);
  }

  getAllEvents(): Event[] {
    return Array.from(this.events.values());
  }

  // Calendars
  createCalendar(calendar: Calendar): void {
    this.calendars.set(calendar.id, calendar);
    this.addChangeLog("create", "calendar", calendar.id, calendar);
  }

  updateCalendar(calendar: Calendar): void {
    this.calendars.set(calendar.id, calendar);
    this.addChangeLog("update", "calendar", calendar.id, calendar);
  }

  deleteCalendar(calendarId: string): void {
    this.calendars.delete(calendarId);
    this.addChangeLog("delete", "calendar", calendarId);
  }

  getCalendar(calendarId: string): Calendar | undefined {
    return this.calendars.get(calendarId);
  }

  getAllCalendars(): Calendar[] {
    return Array.from(this.calendars.values());
  }

  // Change log
  getChangesSince(cursor: number | null): ChangeLogEntry[] {
    if (cursor === null) {
      return [...this.changeLog];
    }
    return this.changeLog.filter((entry) => entry.cursor > cursor);
  }

  getLatestCursor(): number {
    return this.nextCursor - 1;
  }

  private addChangeLog(
    type: "create" | "update" | "delete",
    entityType: "event" | "calendar",
    entityId: string,
    data?: Event | Calendar
  ): void {
    this.changeLog.push({
      cursor: this.nextCursor++,
      type,
      entityType,
      entityId,
      data,
      timestamp: new Date().toISOString(),
    });
  }
}
