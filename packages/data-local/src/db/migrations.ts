import type { CalendarDatabase } from "./schema";

/**
 * Run database migrations
 */
export async function runMigrations(_db: CalendarDatabase): Promise<void> {
  // Version 1 -> 2: Add syncState table
  // No data migration needed, just schema change
  // Dexie handles this automatically when we define version(2)
}
