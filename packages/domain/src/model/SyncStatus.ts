/**
 * Sync status for events and other entities
 */
export type SyncStatus = "pending" | "syncing" | "synced" | "error";

/**
 * Check if a sync status indicates the entity is synced
 */
export function isSynced(status: SyncStatus): boolean {
  return status === "synced";
}

/**
 * Check if a sync status indicates the entity needs syncing
 */
export function needsSync(status: SyncStatus): boolean {
  return status === "pending" || status === "error";
}
