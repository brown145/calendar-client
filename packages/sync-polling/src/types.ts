/**
 * Common types for sync engines
 * These types can be shared across different sync strategies (polling, SSE, WS)
 */

export interface SyncState {
  cursor: string | null;
  lastSyncAt: string | null;
  status: "idle" | "syncing" | "error";
  error: string | null;
}

export interface SyncEngine {
  start(): Promise<void>;
  stop(): Promise<void>;
  forceSync(): Promise<void>;
  getState(): SyncState;
}
