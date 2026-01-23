"use client";

import type { SyncState } from "@offline-calendar/sync-polling";

export function useSyncStatus(): SyncState | null {

  // This would ideally come from a context or store
  // For now, we'll need to expose it from SyncProvider
  // This is a placeholder implementation
  // useEffect(() => {
  //   // TODO: Get sync state from SyncProvider context
  // }, []);

  return null;
}
