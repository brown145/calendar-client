import type { Calendar, Change, Event, OutboxOperation } from "@offline-calendar/domain";
import type { Express } from "express";
import type { IdempotencyCache } from "../idempotency/idempotencyCache";
import type { Store } from "../store/store";

export function setupSyncRoutes(
  app: Express,
  store: Store,
  idempotencyCache: IdempotencyCache
): void {
  // GET /sync/changes?cursor=...
  app.get("/sync/changes", (req, res) => {
    const cursorParam = req.query.cursor as string | undefined;
    const cursor = cursorParam ? parseInt(cursorParam, 10) : null;

    if (cursor !== null && isNaN(cursor)) {
      res.status(400).json({ error: "Invalid cursor" });
      return;
    }

    // Get all changes since cursor
    const allChanges = store.getChangesSince(cursor);
    
    // If cursor is null (initial sync), include calendar changes as "create" operations
    // Otherwise, only include event changes (calendars are synced incrementally via changes)
    const isInitialSync = cursor === null;
    
    let changesResponse: Change[];
    if (isInitialSync) {
      // Include both calendar and event changes for initial sync
      changesResponse = allChanges.map((entry) => ({
        type: entry.type,
        entityType: entry.entityType,
        entityId: entry.entityId,
        data: entry.data,
        timestamp: entry.timestamp,
      }));
    } else {
      // For incremental sync, only include event changes
      const eventChanges = allChanges.filter((entry) => entry.entityType === "event");
      changesResponse = eventChanges.map((entry) => ({
        type: entry.type,
        entityType: entry.entityType,
        entityId: entry.entityId,
        data: entry.data,
        timestamp: entry.timestamp,
      }));
    }

    res.json({
      changes: changesResponse,
      cursor: store.getLatestCursor().toString(),
    });
  });

  // POST /sync/ops
  app.post("/sync/ops", (req, res) => {
    const { operations } = req.body as { operations: OutboxOperation[] };

    if (!Array.isArray(operations)) {
      res.status(400).json({ error: "Invalid operations array" });
      return;
    }

    const processed: string[] = [];
    const failed: Array<{ operationId: string; error: string }> = [];

    for (const op of operations) {
      // Check idempotency
      const cached = idempotencyCache.get(op.idempotencyKey);
      if (cached) {
        // Already processed, return cached result
        processed.push(op.id);
        continue;
      }

      try {
        // Apply operation
        if (op.entityType === "event") {
          if (op.operation === "create" || op.operation === "update") {
            const event = op.payload as Event;
            if (op.operation === "create") {
              store.createEvent(event);
            } else {
              store.updateEvent(event);
            }
          } else if (op.operation === "delete") {
            store.deleteEvent(op.entityId);
          }
        } else if (op.entityType === "calendar") {
          if (op.operation === "create" || op.operation === "update") {
            const calendar = op.payload as Calendar;
            if (op.operation === "create") {
              store.createCalendar(calendar);
            } else {
              store.updateCalendar(calendar);
            }
          } else if (op.operation === "delete") {
            store.deleteCalendar(op.entityId);
          }
        }

        // Cache result
        idempotencyCache.set(op.idempotencyKey, { success: true });
        processed.push(op.id);
      } catch (error) {
        failed.push({
          operationId: op.id,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    res.json({
      processed,
      failed,
    });
  });
}
