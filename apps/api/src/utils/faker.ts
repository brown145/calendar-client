import { faker } from "@faker-js/faker";
import type { Calendar, Event } from "@offline-calendar/domain";
import { DateTime } from "luxon";

/**
 * Generate a fake calendar
 */
// Simple ID generator for server-side (not using shared package to avoid browser deps)
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
}

export function generateFakeCalendar(name?: string): Calendar {
  const now = new Date().toISOString();
  return {
    id: generateId(),
    name: name || faker.company.name(),
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Generate a primary calendar for a user
 */
export function generatePrimaryCalendar(userName?: string): Calendar {
  const now = new Date().toISOString();
  return {
    id: generateId(),
    name: userName ? `${userName}'s Calendar` : "My Calendar",
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Generate a fake event
 */
export function generateFakeEvent(calendarId: string): Event {
  const start = DateTime.now()
    .plus({ days: faker.number.int({ min: -30, max: 30 }) })
    .set({ hour: faker.number.int({ min: 9, max: 17 }), minute: 0 });
  const end = start.plus({ hours: faker.number.int({ min: 1, max: 3 }) });

  const now = new Date().toISOString();
  return {
    id: generateId(),
    calendarId,
    title: faker.lorem.sentence({ min: 3, max: 6 }),
    description: faker.datatype.boolean() ? faker.lorem.paragraph() : undefined,
    // Convert to UTC to ensure Zod datetime validation passes (requires 'Z' suffix, not offsets)
    start: start.toUTC().toISO() ?? "",
    end: end.toUTC().toISO() ?? "",
    allDay: faker.datatype.boolean({ probability: 0.3 }),
    location: faker.datatype.boolean() ? faker.location.streetAddress() : undefined,
    syncStatus: "synced",
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Generate multiple fake events for a calendar
 */
export function generateFakeEvents(
  calendarId: string,
  count: number
): Event[] {
  return Array.from({ length: count }, () => generateFakeEvent(calendarId));
}
