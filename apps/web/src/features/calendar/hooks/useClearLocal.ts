"use client";

import { getDatabase, saveSyncState } from "@offline-calendar/data-local";
import { getLogger } from "@offline-calendar/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

const logger = getLogger().child({ feature: "calendar", component: "useClearLocal" });

/**
 * Hook to clear all local database data
 */
export function useClearLocal(): () => Promise<void> {
  const queryClient = useQueryClient();

  return useCallback(async () => {
    try {
      const db = getDatabase();
      // Dexie transaction has a limit on table arguments, so we use an array
      await db.transaction("rw", [db.events, db.calendars, db.syncOutbox, db.eventByDay, db.draftEvents, db.syncState], async () => {
        await db.events.clear();
        await db.calendars.clear();
        await db.syncOutbox.clear();
        await db.eventByDay.clear();
        await db.draftEvents.clear();
        await saveSyncState(null, null);
      });
      
      // Invalidate all queries to refresh the UI
      queryClient.invalidateQueries();
      
      logger.info("Local database cleared successfully");
    } catch (error) {
      logger.error("Failed to clear local database", { error });
      throw error;
    }
  }, [queryClient]);
}
