/**
 * Sync transport interface for pulling changes and pushing operations
 * This is a port in hexagonal architecture - implementations live in sync packages
 */
export interface SyncTransport {
  /**
   * Pull changes from the server since a given cursor
   */
  pullChanges(cursor: string | null): Promise<PullChangesResult>;

  /**
   * Push operations to the server
   */
  pushOps(operations: OutboxOperation[]): Promise<PushOpsResult>;
}

export interface PullChangesResult {
  success: boolean;
  changes?: Change[]; // All changes (events and calendars). For initial sync (null cursor), calendars are included as "create" operations. For incremental syncs, only event changes are included.
  newCursor?: string; // Cursor for all changes
  error?: string;
}

export interface PushOpsResult {
  success: boolean;
  processed?: string[]; // IDs of successfully processed operations
  failed?: Array<{ operationId: string; error: string }>;
  error?: string;
}

export interface Change {
  type: "create" | "update" | "delete";
  entityType: "event" | "calendar";
  entityId: string;
  data?: unknown; // The entity data for create/update
  timestamp: string;
  url?: string; // CalDAV resource URL for events (used for updates/deletes)
  calendarUrl?: string; // CalDAV calendar URL for events (used to associate event with correct calendar)
}

export interface OutboxOperation {
  id: string;
  entityType: "event" | "calendar";
  entityId: string;
  operation: "create" | "update" | "delete";
  payload: unknown;
  idempotencyKey: string;
}
