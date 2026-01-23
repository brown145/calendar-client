import type {
  CalendarRepository,
  Component,
  CalDAVCalendar,
} from "@offline-calendar/domain";
import { getLogger } from "@offline-calendar/shared";
import { liveQuery } from "dexie";
import { DateTime } from "luxon";
import { getDatabase } from "../db/db";
import { removeEventByDay, updateEventByDay } from "./materializers";
import { eventOverlapsRange, toISODate } from "./queries";
import { parseICalString, veventToICalString, getEventUid } from "@offline-calendar/domain";
import type { ICalEventRecord, CalDAVCalendarRecord } from "../db/schema";

export class DexieCalendarRepository implements CalendarRepository {
  private db = getDatabase();
  private logger = getLogger().child({ feature: "data", component: "DexieCalendarRepository" });

  // Events (iCal VEVENT components)
  async createEvent(vevent: Component, calendarUrl: string): Promise<Component> {
    const uid = getEventUid(vevent);
    const icalData = veventToICalString(vevent);
    
    const record: ICalEventRecord = {
      uid,
      calendarUrl,
      icalData,
    };

    await this.db.events.add(record);
    await updateEventByDay(this.db, vevent);
    return vevent;
  }

  async updateEvent(vevent: Component, url: string, etag?: string): Promise<Component> {
    const uid = getEventUid(vevent);
    const icalData = veventToICalString(vevent);
    
    const existing = await this.db.events.get(uid);
    if (!existing) {
      throw new Error(`Event with UID ${uid} not found`);
    }

    const record: ICalEventRecord = {
      ...existing,
      icalData,
      url,
      etag,
      lastModified: new Date().toISOString(),
    };

    await this.db.events.put(record);
    await updateEventByDay(this.db, vevent);
    return vevent;
  }

  async deleteEvent(url: string): Promise<void> {
    const record = await this.db.events.where("url").equals(url).first();
    if (record) {
      await this.db.events.delete(record.uid);
      await removeEventByDay(this.db, record.uid);
    }
  }

  async getEvent(uid: string): Promise<Component | null> {
    const record = await this.db.events.get(uid);
    if (!record) {
      return null;
    }
    return parseICalString(record.icalData);
  }

  async getEventsByCalendar(calendarUrl: string): Promise<Component[]> {
    const records = await this.db.events.where("calendarUrl").equals(calendarUrl).toArray();
    return records.map((record) => parseICalString(record.icalData));
  }

  async getEventsInRange(start: DateTime, end: DateTime): Promise<Component[]> {
    const allRecords = await this.db.events.toArray();
    const vevents = allRecords.map((record) => parseICalString(record.icalData));
    return vevents.filter((vevent) => eventOverlapsRange(vevent, start, end));
  }

  async getEventsByDay(date: DateTime): Promise<Component[]> {
    const dateStr = toISODate(date);
    const records = await this.db.eventByDay
      .where("date")
      .equals(dateStr)
      .toArray();

    if (records.length === 0) {
      return [];
    }

    const uids = records.map((r) => r.uid);
    const eventRecords = await this.db.events.bulkGet(uids);
    return eventRecords
      .filter((r): r is ICalEventRecord => r !== undefined)
      .map((record) => parseICalString(record.icalData));
  }

  // Calendars (CalDAV collections)
  async createCalendar(calendar: CalDAVCalendar): Promise<CalDAVCalendar> {
    const record: CalDAVCalendarRecord = calendar;
    await this.db.calendars.add(record);
    return calendar;
  }

  async updateCalendar(calendar: CalDAVCalendar): Promise<CalDAVCalendar> {
    const record: CalDAVCalendarRecord = calendar;
    await this.db.calendars.put(record);
    return calendar;
  }

  async getCalendar(calendarUrl: string): Promise<CalDAVCalendar | null> {
    return (await this.db.calendars.get(calendarUrl)) ?? null;
  }

  async getAllCalendars(): Promise<CalDAVCalendar[]> {
    return await this.db.calendars.toArray();
  }

  // Reactive subscriptions using Dexie liveQuery internally
  subscribeToCalendars(callback: (calendars: CalDAVCalendar[]) => void): () => void {
    const observable = liveQuery(() => this.db.calendars.toArray());
    const subscription = observable.subscribe({
      next: callback,
      error: (error) => {
        this.logger.error("Error in subscribeToCalendars", { error });
      },
    });
    return () => subscription.unsubscribe();
  }

  subscribeToEventsInRange(
    start: DateTime,
    end: DateTime,
    callback: (events: Component[]) => void
  ): () => void {
    const observable = liveQuery(async () => {
      const allRecords = await this.db.events.toArray();
      const vevents = allRecords.map((record) => parseICalString(record.icalData));
      return vevents.filter((vevent) => eventOverlapsRange(vevent, start, end));
    });
    const subscription = observable.subscribe({
      next: callback,
      error: (error) => {
        this.logger.error("Error in subscribeToEventsInRange", { error });
      },
    });
    return () => subscription.unsubscribe();
  }
}
