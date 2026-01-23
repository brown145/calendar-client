import type { CalendarDatabase, EventByDayRecord } from "../db/schema";
import type { Component } from "@offline-calendar/domain";
import { getEventDays } from "./queries";
import { getEventUid } from "@offline-calendar/domain";

/**
 * Update the EventByDay materialized view for an event
 */
export async function updateEventByDay(
  db: CalendarDatabase,
  vevent: Component
): Promise<void> {
  const uid = getEventUid(vevent);
  
  // Remove existing entries for this event
  await db.eventByDay.where("uid").equals(uid).delete();

  // Add new entries for each day the event spans
  const days = getEventDays(vevent);
  const records: EventByDayRecord[] = days.map((date) => ({
    uid,
    date,
  }));

  if (records.length > 0) {
    await db.eventByDay.bulkAdd(records);
  }
}

/**
 * Remove EventByDay entries for an event
 */
export async function removeEventByDay(
  db: CalendarDatabase,
  uid: string
): Promise<void> {
  await db.eventByDay.where("uid").equals(uid).delete();
}
