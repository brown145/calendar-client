import {
  acknowledgeOperation,
  getDatabase,
  getPendingOperations,
  getSyncState,
  isCalendarsEmpty,
  markFailed,
  markProcessing,
  saveSyncState,
  toOutboxOperation,
} from "@offline-calendar/data-local";
import type {
  CalDAVCalendar,
  CalendarRepository,
  Change,
  PullChangesResult,
  SyncTransport,
} from "@offline-calendar/domain";
import { getLogger } from "@offline-calendar/shared";
import { CrossTabMessenger } from "../cross-tab/CrossTabMessenger";
import { WebLockLeader } from "../leader/WebLockLeader";
import type { SyncEngine, SyncState } from "../types";
import { calculateNextAttempt } from "./backoff";

export interface SyncEngineConfig {
  transport: SyncTransport;
  repository: CalendarRepository;
  pollIntervalMs?: number; // Default: 30000 (30 seconds)
}

export class PollingSyncEngine implements SyncEngine {
  private config: SyncEngineConfig;
  private leader: WebLockLeader;
  private messenger: CrossTabMessenger;
  private pollInterval: number;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private syncState: SyncState = {
    cursor: null, // Keep for compatibility, but use syncToken internally
    lastSyncAt: null,
    status: "idle",
    error: null,
  };
  private isRunning = false;
  private shouldBeRunning = false; // Track if we intend to be running (for race condition handling)
  private forceSyncRequested = false;
  private syncInProgress = false;
  private logger = getLogger().child({ feature: "sync", component: "SyncEngine" });
  private unsubscribeForceSync?: () => void;

  constructor(config: SyncEngineConfig) {
    this.config = config;
    this.pollInterval = config.pollIntervalMs ?? 30000;
    this.messenger = new CrossTabMessenger();
    
    // Set up force sync listener for ALL instances (not just leader)
    // Each instance will check if it's the leader when message is received
    this.setupForceSyncListener();
    
    this.leader = new WebLockLeader((isLeader) => {
      if (isLeader) {
        // If we become leader, we should start polling
        // Check if we have a poll timer already - if so, we're already polling
        if (this.pollTimer) {
          return;
        }
        
        // If we're leader, we should poll - start polling regardless of flags
        // The flags might be stale due to React Strict Mode cleanup
        // Being leader means we should poll, so let's do it
        
        // Restore running state if we're leader (handles race condition)
        if (!this.isRunning) {
          this.isRunning = true;
          this.shouldBeRunning = true;
        }
        
        this.startPolling();
      } else {
        this.stopPolling();
      }
    });
  }

  private setupForceSyncListener(): void {
    // All instances listen for force sync requests
    // When a message is received, only the leader will perform the sync
    if (this.unsubscribeForceSync) {
      return; // Already set up
    }

    this.unsubscribeForceSync = this.messenger.on("forceSync", () => {
      const isLeader = this.leader.isCurrentlyLeader();
      // Only perform sync if we're the leader
      if (isLeader) {
        if (this.syncInProgress) {
          this.forceSyncRequested = true;
        } else {
          this.forceSyncRequested = true;
          this.performSync().catch((error) => {
            this.logger.error("Failed to perform force sync from cross-tab message", error);
          });
        }
      }
    });
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      return;
    }

    this.shouldBeRunning = true;
    this.isRunning = true;
    this.logger.info("Starting sync engine");

    // Restore sync state from IndexedDB
    const persistedState = await getSyncState();
    
    // If calendars table is empty, reset syncToken to null to force full sync
    const calendarsEmpty = await isCalendarsEmpty();
    if (calendarsEmpty) {
      this.logger.info("Calendars table is empty, resetting syncToken for full sync");
      this.syncState.cursor = null;
      await saveSyncState(null, null);
    } else {
      this.syncState.cursor = persistedState.syncToken; // Store syncToken in cursor field for compatibility
      this.syncState.lastSyncAt = persistedState.lastSyncAt;
    }

    // Try to acquire leader lock
    // Note: The callback will handle starting polling when leader status changes
    const acquired = await this.leader.acquire();
    if (acquired) {
      // Check if we're already leader (callback executed synchronously)
      if (this.leader.isCurrentlyLeader()) {
        this.startPolling();
      } else {
        // The callback will start polling when it fires
        // But add a small delay check in case callback is delayed
        setTimeout(() => {
          if (this.leader.isCurrentlyLeader() && !this.pollTimer) {
            // Restore state if needed
            if (!this.isRunning) {
              this.isRunning = true;
              this.shouldBeRunning = true;
            }
            this.startPolling();
          }
        }, 100);
      }
    }
  }

  async stop(): Promise<void> {
    if (!this.isRunning && !this.shouldBeRunning) {
      return;
    }

    this.shouldBeRunning = false;
    this.isRunning = false;
    this.stopPolling();
    
    // Clean up cross-tab messaging
    if (this.unsubscribeForceSync) {
      this.unsubscribeForceSync();
      this.unsubscribeForceSync = undefined;
    }
    this.messenger.destroy();
    
    await this.leader.release();
    this.logger.info("Stopped sync engine");
  }

  async forceSync(): Promise<void> {
    // If engine is not running, start it first
    if (!this.isRunning && !this.shouldBeRunning) {
      await this.start();
    }

    // Check if we're the leader
    if (this.leader.isCurrentlyLeader()) {
      // We're the leader, perform sync immediately
      this.forceSyncRequested = true;
      
      if (!this.syncInProgress) {
        await this.performSync();
      }
    } else {
      // We're not the leader, broadcast a message to request force sync
      // The leader tab will pick it up and perform the sync
      this.messenger.broadcast("forceSync");
      // Note: We don't wait for the sync to complete since it will happen in another tab
      // The UI will update when the sync completes and data changes
    }
  }

  getState(): SyncState {
    return { ...this.syncState };
  }

  private startPolling(): void {
    if (this.pollTimer) {
      return;
    }

    // Don't start polling if we're not leader
    if (!this.leader.isCurrentlyLeader()) {
      return;
    }

    // Perform initial sync
    this.performSync().catch((error) => {
      this.logger.error("Initial sync failed:", error);
    });

    // Set up polling interval
    this.pollTimer = setInterval(() => {
      if (!this.forceSyncRequested) {
        this.performSync().catch((error) => {
          this.logger.error("Polling sync failed:", error);
        });
      } else {
        this.forceSyncRequested = false;
        this.performSync().catch((error) => {
          this.logger.error("Forced sync failed:", error);
        });
      }
    }, this.pollInterval);
  }

  private stopPolling(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private async performSync(): Promise<void> {
    if (this.syncInProgress) {
      return;
    }

    if (!this.leader.isCurrentlyLeader()) {
      return;
    }

    this.syncInProgress = true;
    this.syncState.status = "syncing";
    this.syncState.error = null;

    try {
      // Pull changes
      await this.pullChanges();

      // Push operations
      await this.pushOperations();

      this.syncState.status = "idle";
      this.syncState.lastSyncAt = new Date().toISOString();
    } catch (error) {
      this.syncState.status = "error";
      this.syncState.error =
        error instanceof Error ? error.message : "Unknown error";
      this.logger.error("Sync failed", { error });
    } finally {
      this.syncInProgress = false;
    }
  }

  private async pullChanges(): Promise<void> {
    const persistedState = await getSyncState();
    const syncToken = persistedState.syncToken;
    this.syncState.cursor = syncToken; // Store in cursor for compatibility
    this.syncState.lastSyncAt = persistedState.lastSyncAt;

    const result: PullChangesResult = await this.config.transport.pullChanges(syncToken);

    if (!result.success) {
      throw new Error(result.error ?? "Failed to pull changes");
    }

    // Handle all changes (events and calendars) from the changes array
    // When syncToken is null (initial sync), calendars are returned as "create" operations
    // For incremental syncs, only event changes are returned
    if (result.changes && result.changes.length > 0) {
      for (const change of result.changes) {
        await this.applyChange(change);
      }
    }

    // Reconcile calendar list: server sends current list every pull so we can add new calendars
    // (e.g. created in UI) and remove ones deleted on the server (e.g. manually in Radicale).
    if (result.calendars && Array.isArray(result.calendars)) {
      await this.reconcileCalendars(result.calendars);
    }

    // Update syncToken and persist it
    if (result.newCursor) {
      this.syncState.cursor = result.newCursor;
      await saveSyncState(result.newCursor, new Date().toISOString());
    }
  }

  private async applyChange(change: Change): Promise<void> {
    const { parseICalString, getEventUid } = await import("@offline-calendar/domain");
    const db = getDatabase();

    if (change.entityType === "event") {
      if (change.type === "create" || change.type === "update") {
        // change.data is an iCal string
        const icalData = change.data as string;
        const vevent = parseICalString(icalData);
        const uid = getEventUid(vevent);
        
        // Get calendar URL from change, existing record, or fallback to first calendar
        const existing = await db.events.get(uid);
        const calendarUrl = (change as any).calendarUrl || existing?.calendarUrl || (await db.calendars.toArray())[0]?.url;
        
        if (!calendarUrl) {
          this.logger.warn("No calendar found for event, skipping", { uid, hasCalendarUrlInChange: !!(change as any).calendarUrl });
          return;
        }

        // Store the iCal string directly
        const eventUrl = (change as any).url || change.entityId;
        const record = {
          uid,
          calendarUrl,
          icalData,
          url: eventUrl,
          lastModified: change.timestamp,
        };

        await db.events.put(record);
        
        // Update materialized views
        const { updateEventByDay } = await import("@offline-calendar/data-local/src/repo/materializers");
        await updateEventByDay(db, vevent);
      } else if (change.type === "delete") {
        // change.entityId is the URL for deletes
        await this.config.repository.deleteEvent(change.entityId);
      }
    } else if (change.entityType === "calendar") {
      if (change.type === "create" || change.type === "update") {
        const calendar = change.data as any; // CalDAVCalendar
        await db.calendars.put(calendar);
        // liveQuery will automatically detect this change and update subscribers
      } else if (change.type === "delete") {
        await db.calendars.delete(change.entityId);
        // liveQuery will automatically detect this change and update subscribers
      }
    }
  }

  /**
   * Reconcile local calendars with the server's current list: add/update calendars
   * that exist on the server, remove local calendars (and their events) that no longer exist on the server.
   */
  private async reconcileCalendars(serverCalendars: CalDAVCalendar[]): Promise<void> {
    const db = getDatabase();
    const serverUrls = new Set(serverCalendars.map((c) => c.url));

    // Add or update every calendar from the server list
    for (const cal of serverCalendars) {
      await db.calendars.put(cal);
    }

    // Remove local calendars that are not on the server (e.g. manually deleted from Radicale)
    const localCalendars = await db.calendars.toArray();
    const { removeEventByDay } = await import("@offline-calendar/data-local/src/repo/materializers");
    for (const local of localCalendars) {
      if (!serverUrls.has(local.url)) {
        const eventsToRemove = await db.events.where("calendarUrl").equals(local.url).toArray();
        for (const eventRecord of eventsToRemove) {
          await removeEventByDay(db, eventRecord.uid);
        }
        await db.events.where("calendarUrl").equals(local.url).delete();
        await db.calendars.delete(local.url);
      }
    }
  }

  private async pushOperations(): Promise<void> {
    const pending = await getPendingOperations();

    if (pending.length === 0) {
      return;
    }

    const operations = pending.map(toOutboxOperation);
    const result = await this.config.transport.pushOps(operations);

    if (!result.success) {
      throw new Error(result.error ?? "Failed to push operations");
    }

    // Mark successful operations as acknowledged and update local records
    if (result.processed) {
      for (const operationId of result.processed) {
        const record = pending.find((p) => p.id === operationId);
        if (record && record.operation === "create" && record.entityType === "event") {
          // After successful create, update local event record with URL
          // URL format: ${calendarUrl}${uid}.ics
          const uid = record.entityId;
          const db = getDatabase();
          const existing = await db.events.get(uid);
          
          if (existing) {
            // Get calendarUrl from outbox record or existing event record
            const calendarUrl = record.calendarUrl || existing.calendarUrl;
            if (calendarUrl && uid) {
              // Ensure calendarUrl ends with / before appending filename
              const normalizedCalendarUrl = calendarUrl.endsWith("/") 
                ? calendarUrl 
                : `${calendarUrl}/`;
              const eventUrl = `${normalizedCalendarUrl}${uid}.ics`;
              
              await db.events.update(uid, {
                url: eventUrl,
              });
            } else {
              this.logger.warn("Cannot update URL for event: missing calendarUrl", { uid });
            }
          } else {
            this.logger.warn("Event not found in local database after successful create", { uid });
          }
        }
        await acknowledgeOperation(operationId);
      }
    }

    // Mark failed operations
    if (result.failed) {
      for (const failure of result.failed) {
        const record = pending.find((p) => p.id === failure.operationId);
        if (record) {
          const nextAttempt = calculateNextAttempt(record.attemptCount);
          await markFailed(record.id, failure.error, nextAttempt);
        }
      }
    }

    if (result.failed && result.failed.length > 0) {
      this.logger.warn("Some operations failed", {
        processed: result.processed?.length ?? 0,
        failed: result.failed.length,
      });
    }
  }
}

// Export helper functions that are used by the engine
export { acknowledgeOperation, markFailed, markProcessing };

