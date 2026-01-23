"use client";

import { useCallback } from "react";
import { getLogger } from "@offline-calendar/shared";

const logger = getLogger();

/**
 * Hook to trigger a forced sync
 * This will be wired up to the SyncEngine in the SyncProvider
 */
export function useForceSync(): () => Promise<void> {
  return useCallback(async () => {
    // TODO: This should call the sync engine's forceSync method
    // For now, we'll dispatch a custom event that SyncProvider can listen to
    const event = new CustomEvent("forceSync");
    window.dispatchEvent(event);
    logger.info("Force sync requested");
  }, []);
}
