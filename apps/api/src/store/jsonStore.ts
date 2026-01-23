import type { Calendar, Event } from "@offline-calendar/domain";
import { getLogger } from "../log/logger";
import { existsSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import type { ChangeLogEntry } from "./memoryStore";
import type { Store } from "./store";

const logger = getLogger().child({ feature: "api", component: "JsonStore" });

export interface DataFile {
  events: Event[];
  calendars: Calendar[];
  changeLog: ChangeLogEntry[];
  nextCursor: number;
}

export class JsonStore implements Store {
  private dataPath: string;
  private seedPath: string;
  private data: DataFile;

  constructor(dataPath?: string, seedPath?: string) {
    const defaultDataPath = join(process.cwd(), "data.json");
    const defaultSeedPath = join(process.cwd(), "data.seed.json");
    
    this.dataPath = dataPath || defaultDataPath;
    this.seedPath = seedPath || defaultSeedPath;
    
    this.data = this.loadData();
  }

  private loadData(): DataFile {
    if (existsSync(this.dataPath)) {
      try {
        const content = readFileSync(this.dataPath, "utf-8");
        const parsed = JSON.parse(content) as DataFile;
        return parsed;
      } catch (error) {
        return this.getEmptyData();
      }
    } else {
      // If data.json doesn't exist, try to load from seed
      if (existsSync(this.seedPath)) {
        try {
          const seedContent = readFileSync(this.seedPath, "utf-8");
          const seedData = JSON.parse(seedContent) as DataFile;
          // Write seed data to data.json
          writeFileSync(this.dataPath, seedContent, "utf-8");
          return seedData;
        } catch (error) {
          return this.getEmptyData();
        }
      } else {
        return this.getEmptyData();
      }
    }
  }

  private getEmptyData(): DataFile {
    return {
      events: [],
      calendars: [],
      changeLog: [],
      nextCursor: 1,
    };
  }

  private saveData(): void {
    try {
      writeFileSync(this.dataPath, JSON.stringify(this.data, null, 2), "utf-8");
    } catch (error) {
      logger.error("Error saving data", { error, dataPath: this.dataPath });
      throw error;
    }
  }

  // Events
  createEvent(event: Event): void {
    this.data.events.push(event);
    this.addChangeLog("create", "event", event.id, event);
    this.saveData();
  }

  updateEvent(event: Event): void {
    const index = this.data.events.findIndex((e) => e.id === event.id);
    if (index !== -1) {
      this.data.events[index] = event;
      this.addChangeLog("update", "event", event.id, event);
      this.saveData();
    }
  }

  deleteEvent(eventId: string): void {
    this.data.events = this.data.events.filter((e) => e.id !== eventId);
    this.addChangeLog("delete", "event", eventId);
    this.saveData();
  }

  getEvent(eventId: string): Event | undefined {
    // Reload data on read to pick up external edits
    this.data = this.loadData();
    return this.data.events.find((e) => e.id === eventId);
  }

  getAllEvents(): Event[] {
    // Reload data on read to pick up external edits
    this.data = this.loadData();
    return [...this.data.events];
  }

  // Calendars
  createCalendar(calendar: Calendar): void {
    this.data.calendars.push(calendar);
    this.addChangeLog("create", "calendar", calendar.id, calendar);
    this.saveData();
  }

  updateCalendar(calendar: Calendar): void {
    const index = this.data.calendars.findIndex((c) => c.id === calendar.id);
    if (index !== -1) {
      this.data.calendars[index] = calendar;
      this.addChangeLog("update", "calendar", calendar.id, calendar);
      this.saveData();
    }
  }

  deleteCalendar(calendarId: string): void {
    this.data.calendars = this.data.calendars.filter((c) => c.id !== calendarId);
    this.addChangeLog("delete", "calendar", calendarId);
    this.saveData();
  }

  getCalendar(calendarId: string): Calendar | undefined {
    // Reload data on read to pick up external edits
    this.data = this.loadData();
    return this.data.calendars.find((c) => c.id === calendarId);
  }

  getAllCalendars(): Calendar[] {
    // Reload data on read to pick up external edits
    this.data = this.loadData();
    return [...this.data.calendars];
  }

  // Change log
  getChangesSince(cursor: number | null): ChangeLogEntry[] {
    // Reload data on read to pick up external edits
    this.data = this.loadData();
    
    if (cursor === null) {
      return [...this.data.changeLog];
    }
    return this.data.changeLog.filter((entry) => entry.cursor > cursor);
  }

  getLatestCursor(): number {
    // Reload data on read to pick up external edits
    this.data = this.loadData();
    return this.data.nextCursor - 1;
  }

  private addChangeLog(
    type: "create" | "update" | "delete",
    entityType: "event" | "calendar",
    entityId: string,
    data?: Event | Calendar
  ): void {
    this.data.changeLog.push({
      cursor: this.data.nextCursor++,
      type,
      entityType,
      entityId,
      data,
      timestamp: new Date().toISOString(),
    });
  }

  // Helper method to get the raw data (for seeding)
  getRawData(): DataFile {
    return this.data;
  }

  // Helper method to set the raw data (for seeding/resetting)
  setRawData(data: DataFile): void {
    this.data = data;
    this.saveData();
  }
}
