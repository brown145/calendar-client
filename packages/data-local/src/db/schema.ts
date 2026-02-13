import type { CalDAVCalendar } from "@offline-calendar/domain";
import Dexie, { type Table } from "dexie";

export interface ICalEventRecord {
  uid: string; // iCal UID
  calendarUrl: string; // CalDAV calendar URL
  icalData: string; // Full iCal string
  url?: string; // CalDAV resource URL (for updates/deletes)
  etag?: string; // ETag for conflict detection
  lastModified?: string; // Last modification time
}

export interface CalDAVCalendarRecord extends CalDAVCalendar {}

export interface SyncOutboxRecord {
  id: string;
  entityType: "event" | "calendar";
  entityId: string;
  operation: "create" | "update" | "delete";
  payload: unknown; // iCal string for events
  idempotencyKey: string;
  createdAt: string;
  status: "pending" | "processing" | "failed";
  attemptCount: number;
  lastAttemptAt: string | null;
  nextAttemptAt: string | null;
  error: string | null;
  url?: string; // CalDAV URL for updates/deletes
  etag?: string; // ETag for updates
  calendarUrl?: string; // CalDAV calendar URL for create operations
}

export interface EventByDayRecord {
  uid: string; // iCal UID
  date: string; // ISO date string (YYYY-MM-DD)
}

export interface DraftEventRecord {
  id: string;
  type: "add" | "edit" | "delete";
  uid?: string; // For edit/delete
  icalData?: string; // iCal string for draft
  createdAt: string;
}

export interface SyncStateRecord {
  id: "sync-state"; // Single record with fixed ID
  syncToken: string | null; // CalDAV sync-token instead of cursor
  lastSyncAt: string | null;
}

export interface CalendarOrderRecord {
  id: "order";
  urls: string[];
}

export class CalendarDatabase extends Dexie {
  events!: Table<ICalEventRecord, string>;
  calendars!: Table<CalDAVCalendarRecord, string>;
  syncOutbox!: Table<SyncOutboxRecord, string>;
  eventByDay!: Table<EventByDayRecord, [string, string]>; // [date, uid]
  draftEvents!: Table<DraftEventRecord, string>;
  syncState!: Table<SyncStateRecord, string>;
  calendarOrder!: Table<CalendarOrderRecord, string>;

  constructor() {
    super("CalendarDB");

    this.version(1).stores({
      events: "id, calendarId, syncStatus, start, end",
      calendars: "id",
      syncOutbox: "id, entityType, entityId, status, nextAttemptAt, createdAt",
      eventByDay: "[date+eventId], date, eventId",
      draftEvents: "id, type, createdAt",
    });

    this.version(2).stores({
      events: "id, calendarId, syncStatus, start, end",
      calendars: "id",
      syncOutbox: "id, entityType, entityId, status, nextAttemptAt, createdAt",
      eventByDay: "[date+eventId], date, eventId",
      draftEvents: "id, type, createdAt",
      syncState: "id",
    });

    // Version 3: Migrate to iCal-based storage
    this.version(3).stores({
      events: "uid, calendarUrl, url",
      calendars: "url",
      syncOutbox: "id, entityType, entityId, status, nextAttemptAt, createdAt",
      eventByDay: "[date+uid], date, uid",
      draftEvents: "id, type, createdAt",
      syncState: "id",
    });

    // Version 4: Calendar display order
    this.version(4).stores({
      events: "uid, calendarUrl, url",
      calendars: "url",
      syncOutbox: "id, entityType, entityId, status, nextAttemptAt, createdAt",
      eventByDay: "[date+uid], date, uid",
      draftEvents: "id, type, createdAt",
      syncState: "id",
      calendarOrder: "id",
    });
  }
}
