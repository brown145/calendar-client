import { CalendarDatabase } from "./schema";

const DB_NAME = "CalendarDB";
let dbInstance: CalendarDatabase | null = null;

/**
 * Get or create the database instance (synchronous).
 * Prefer calling openDatabase() at app startup so version mismatches are handled.
 */
export function getDatabase(): CalendarDatabase {
  if (!dbInstance) {
    dbInstance = new CalendarDatabase();
  }
  return dbInstance;
}

function isVersionMismatchError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  const name = err instanceof Error ? err.name : "";
  return (
    name === "VersionError" ||
    name === "DatabaseClosedError" ||
    /requested version.*is less than the existing version/i.test(message)
  );
}

/**
 * Open the database, or reset it if the stored version is higher than the
 * schema (e.g. after switching git branches). Resolves with the ready-to-use DB.
 */
export async function openDatabase(): Promise<CalendarDatabase> {
  const db = getDatabase();
  try {
    await db.calendars.count();
    return db;
  } catch (err) {
    if (!isVersionMismatchError(err)) {
      throw err;
    }
    await closeDatabase();
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.deleteDatabase(DB_NAME);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    const db = getDatabase();
    await db.calendars.count();
    return db;
  }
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
  await db.transaction("rw", [db.events, db.calendars, db.syncOutbox, db.eventByDay, db.draftEvents, db.syncState, db.calendarOrder], async () => {
    await db.events.clear();
    await db.calendars.clear();
    await db.syncOutbox.clear();
    await db.eventByDay.clear();
    await db.draftEvents.clear();
    await db.syncState.clear();
    await db.calendarOrder.clear();
  });
}

const CALENDAR_ORDER_ID = "order";

export async function getCalendarOrder(): Promise<string[]> {
  const db = getDatabase();
  const record = await db.calendarOrder.get(CALENDAR_ORDER_ID);
  return record?.urls ?? [];
}

export async function setCalendarOrder(urls: string[]): Promise<void> {
  const db = getDatabase();
  await db.calendarOrder.put({ id: CALENDAR_ORDER_ID, urls });
}

export async function appendCalendarToOrder(url: string): Promise<void> {
  const urls = await getCalendarOrder();
  if (urls.includes(url)) return;
  await setCalendarOrder([...urls, url]);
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
