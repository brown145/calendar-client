import { CalendarDatabase } from "./schema";

let dbInstance: CalendarDatabase | null = null;

/**
 * Get or create the database instance
 */
export function getDatabase(): CalendarDatabase {
  if (!dbInstance) {
    dbInstance = new CalendarDatabase();
  }
  return dbInstance;
}

/**
 * Close the database connection (useful for testing)
 */
export async function closeDatabase(): Promise<void> {
  if (dbInstance) {
    const db = dbInstance;
    dbInstance = null;
    await db.close();
  }
}

/**
 * Clear all data from the database (useful for testing or resetting)
 */
export async function clearDatabase(): Promise<void> {
  const db = getDatabase();
  // Dexie transaction has a limit on table arguments, so we use an array
  await db.transaction("rw", [db.events, db.calendars, db.syncOutbox, db.eventByDay, db.draftEvents, db.syncState], async () => {
    await db.events.clear();
    await db.calendars.clear();
    await db.syncOutbox.clear();
    await db.eventByDay.clear();
    await db.draftEvents.clear();
    await db.syncState.clear();
  });
}

/**
 * Get the persisted sync state
 */
export async function getSyncState(): Promise<{ syncToken: string | null; lastSyncAt: string | null }> {
  const db = getDatabase();
  const state = await db.syncState.get("sync-state");
  if (!state) {
    return { syncToken: null, lastSyncAt: null };
  }
  return {
    syncToken: state.syncToken,
    lastSyncAt: state.lastSyncAt,
  };
}

/**
 * Save the sync state
 */
export async function saveSyncState(syncToken: string | null, lastSyncAt: string | null): Promise<void> {
  const db = getDatabase();
  await db.syncState.put({
    id: "sync-state",
    syncToken,
    lastSyncAt,
  });
}

/**
 * Check if calendars table is empty
 */
export async function isCalendarsEmpty(): Promise<boolean> {
  const db = getDatabase();
  const count = await db.calendars.count();
  return count === 0;
}
