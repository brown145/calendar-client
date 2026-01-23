import type { OutboxOperation } from "@offline-calendar/domain";
import { generateId } from "@offline-calendar/shared";
import { getDatabase } from "../db/db";
import type { SyncOutboxRecord } from "../db/schema";

export interface EnqueueOptions {
  entityType: "event" | "calendar";
  entityId: string;
  operation: "create" | "update" | "delete";
  payload: unknown;
  idempotencyKey: string;
  calendarUrl?: string; // CalDAV calendar URL for create operations
  url?: string; // CalDAV URL for updates/deletes
  etag?: string; // ETag for updates
}

/**
 * Enqueue an operation to the outbox
 */
export async function enqueueOperation(
  options: EnqueueOptions
): Promise<string> {
  const db = getDatabase();
  const record: SyncOutboxRecord = {
    id: generateId(),
    entityType: options.entityType,
    entityId: options.entityId,
    operation: options.operation,
    payload: options.payload,
    idempotencyKey: options.idempotencyKey,
    createdAt: new Date().toISOString(),
    status: "pending",
    attemptCount: 0,
    lastAttemptAt: null,
    nextAttemptAt: null,
    error: null,
    calendarUrl: options.calendarUrl,
    url: options.url,
    etag: options.etag,
  };

  await db.syncOutbox.add(record);
  return record.id;
}

/**
 * Get pending operations from the outbox
 */
export async function getPendingOperations(): Promise<SyncOutboxRecord[]> {
  const db = getDatabase();
  const now = new Date().toISOString();

  return await db.syncOutbox
    .where("status")
    .anyOf(["pending", "failed"])
    .and((record: SyncOutboxRecord) => {
      // Include if nextAttemptAt is null or in the past
      return !record.nextAttemptAt || record.nextAttemptAt <= now;
    })
    .toArray();
}

/**
 * Mark an operation as processing
 */
export async function markProcessing(operationId: string): Promise<void> {
  const db = getDatabase();
  await db.syncOutbox.update(operationId, {
    status: "processing",
    lastAttemptAt: new Date().toISOString(),
  });
}

/**
 * Mark an operation as successfully processed (acknowledge)
 */
export async function acknowledgeOperation(operationId: string): Promise<void> {
  const db = getDatabase();
  await db.syncOutbox.delete(operationId);
}

/**
 * Mark an operation as failed
 */
export async function markFailed(
  operationId: string,
  error: string,
  nextAttemptAt: Date
): Promise<void> {
  const db = getDatabase();
  const record = await db.syncOutbox.get(operationId);
  if (!record) {
    return;
  }

  await db.syncOutbox.update(operationId, {
    status: "failed",
    attemptCount: record.attemptCount + 1,
    lastAttemptAt: new Date().toISOString(),
    nextAttemptAt: nextAttemptAt.toISOString(),
    error,
  });
}

/**
 * Convert a SyncOutboxRecord to an OutboxOperation
 */
export function toOutboxOperation(
  record: SyncOutboxRecord
): OutboxOperation & { url?: string; etag?: string; calendarUrl?: string } {
  const op: OutboxOperation & { url?: string; etag?: string; calendarUrl?: string } = {
    id: record.id,
    entityType: record.entityType,
    entityId: record.entityId,
    operation: record.operation,
    payload: record.payload,
    idempotencyKey: record.idempotencyKey,
  };
  
  // Include URL and ETag for updates
  if (record.url) {
    op.url = record.url;
  }
  if (record.etag) {
    op.etag = record.etag;
  }
  // Include calendarUrl for create operations
  if (record.calendarUrl) {
    op.calendarUrl = record.calendarUrl;
  }
  
  return op;
}
