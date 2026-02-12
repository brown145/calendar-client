import { z } from "zod";
import { DateTime } from "luxon";
import type { SyncStatus } from "./SyncStatus";

export const EventSchema = z.object({
  id: z.string(),
  calendarId: z.string(),
  title: z.string().min(1),
  description: z.string().optional(),
  start: z.string().datetime(),
  end: z.string().datetime(),
  allDay: z.boolean().default(false),
  location: z.string().optional(),
  class: z.enum(["PUBLIC", "PRIVATE", "CONFIDENTIAL"]).optional(),
  transp: z.enum(["OPAQUE", "TRANSPARENT"]).optional(),
  partstat: z.enum(["NEEDS-ACTION", "ACCEPTED", "DECLINED", "TENTATIVE"]).optional(),
  syncStatus: z.enum(["pending", "syncing", "synced", "error"]).default("pending"),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type Event = z.infer<typeof EventSchema>;

/**
 * Create a new event
 */
export function createEvent(
  id: string,
  calendarId: string,
  title: string,
  start: DateTime,
  end: DateTime,
  options?: {
    description?: string;
    allDay?: boolean;
    location?: string;
    class?: "PUBLIC" | "PRIVATE" | "CONFIDENTIAL";
    transp?: "OPAQUE" | "TRANSPARENT";
    partstat?: "NEEDS-ACTION" | "ACCEPTED" | "DECLINED" | "TENTATIVE";
  }
): Event {
  const now = new Date().toISOString();

  if (!start.isValid || !end.isValid) {
    throw new Error(`Invalid DateTime: start=${start.invalidReason}, end=${end.invalidReason}`);
  }

  // Convert to UTC to ensure Zod datetime validation passes (requires 'Z' suffix, not offsets)
  const startISO = start.toUTC().toISO();
  const endISO = end.toUTC().toISO();

  if (!startISO || !endISO) {
    throw new Error(`Failed to convert DateTime to ISO: start=${startISO}, end=${endISO}`);
  }

  return {
    id,
    calendarId,
    title,
    description: options?.description,
    start: startISO,
    end: endISO,
    allDay: options?.allDay ?? false,
    location: options?.location,
    class: options?.class,
    transp: options?.transp,
    partstat: options?.partstat,
    syncStatus: "pending",
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Update an existing event
 */
export function updateEvent(
  event: Event,
  updates: Partial<
    Pick<Event, "title" | "description" | "start" | "end" | "allDay" | "location" | "class" | "transp" | "partstat">
  >
): Event {
  return {
    ...event,
    ...updates,
    updatedAt: new Date().toISOString(),
    syncStatus: "pending" as SyncStatus,
  };
}
