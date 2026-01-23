import { writeFileSync } from "fs";
import { join } from "path";
import {
  generateFakeCalendar,
  generatePrimaryCalendar,
  generateFakeEvents,
} from "../utils/faker";
import { getLogger } from "../log/logger";
import type { Event } from "@offline-calendar/domain";
import type { DataFile } from "../store/jsonStore";

const logger = getLogger().child({ feature: "api", component: "seed" });
const seedPath = join(process.cwd(), "data.seed.json");

// Simple "user" concept for prototyping
const FAKE_USER = {
  id: "user-1",
  name: "Demo User",
  primaryCalendarId: "",
};

// Generate primary calendar
const primaryCalendar = generatePrimaryCalendar(FAKE_USER.name);
FAKE_USER.primaryCalendarId = primaryCalendar.id;

// Generate 2-4 additional calendars with meaningful names
const additionalCalendarNames = ["Work", "Personal", "Family", "Hobbies"];
const numAdditionalCalendars = Math.floor(Math.random() * 3) + 2; // 2-4 calendars
const additionalCalendars = additionalCalendarNames
  .slice(0, numAdditionalCalendars)
  .map((name) => generateFakeCalendar(name));

const allCalendars = [primaryCalendar, ...additionalCalendars];

// Generate events for calendars
const allEvents: Event[] = [];
allCalendars.forEach((calendar) => {
  const eventCount = calendar.id === primaryCalendar.id ? 10 : 5;
  const events = generateFakeEvents(calendar.id, eventCount);
  allEvents.push(...events);
});

// Build change log
const changeLog: DataFile["changeLog"] = [];
let nextCursor = 1;

// Add calendar changes
allCalendars.forEach((calendar) => {
  changeLog.push({
    cursor: nextCursor++,
    type: "create",
    entityType: "calendar",
    entityId: calendar.id,
    data: calendar,
    timestamp: calendar.createdAt,
  });
});

// Add event changes
allEvents.forEach((event) => {
  changeLog.push({
    cursor: nextCursor++,
    type: "create",
    entityType: "event",
    entityId: event.id,
    data: event,
    timestamp: event.createdAt,
  });
});

const seedData: DataFile = {
  events: allEvents,
  calendars: allCalendars,
  changeLog,
  nextCursor,
};

writeFileSync(seedPath, JSON.stringify(seedData, null, 2), "utf-8");

logger.info("Seed data written", {
  path: seedPath,
  calendars: allCalendars.length,
  events: allEvents.length,
  changeLogEntries: changeLog.length,
});
