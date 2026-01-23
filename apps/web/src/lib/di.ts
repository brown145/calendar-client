/**
 * Dependency Injection container
 * This file wires up all the dependencies for the application
 */

import { DexieCalendarRepository } from "@offline-calendar/data-local";
import { HttpTransport } from "@offline-calendar/sync-polling";
import { PollingSyncEngine } from "@offline-calendar/sync-polling";
import type { CalendarRepository, SyncTransport } from "@offline-calendar/domain";

/**
 * Create and configure the repository instance
 */
export function createRepository(): CalendarRepository {
  return new DexieCalendarRepository();
}

/**
 * Create and configure the HTTP transport
 */
export function createTransport(): SyncTransport {
  return new HttpTransport({
    baseUrl: process.env.NEXT_PUBLIC_API_URL || "http://localhost:3334",
  });
}

/**
 * Create and configure the sync engine
 */
export function createSyncEngine(
  repository: CalendarRepository,
  transport: SyncTransport
): PollingSyncEngine {
  return new PollingSyncEngine({
    transport,
    repository,
    pollIntervalMs: 30000, // 30 seconds
  });
}
