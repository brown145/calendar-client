/**
 * Server-side API route for pushing operations to CalDAV server
 * Uses tsdav to communicate with Radicale
 */

import type { OutboxOperation, PushOpsResult } from "@offline-calendar/domain";
import { getEventUid, parseICalString } from "@offline-calendar/domain";
import { getLogger } from "@offline-calendar/shared";
import { createAccount, createCalendarObject, deleteCalendarObject, fetchCalendars, updateCalendarObject } from "tsdav";

export const dynamic = "force-dynamic";

const logger = getLogger().child({ feature: "sync", component: "sync-push" });

export async function POST(request: Request) {
  try {
    // Parse request body
    const body = await request.json();
    const operations: OutboxOperation[] = body.operations;

    if (!Array.isArray(operations)) {
      return Response.json(
        {
          success: false,
          error: "Invalid request: operations must be an array",
        } as PushOpsResult,
        { status: 400 }
      );
    }

    // Get credentials from server-side env vars
    const caldavUrl = process.env.CALDAV_URL || process.env.NEXT_PUBLIC_CALDAV_URL || "http://localhost:5232";
    const username = process.env.CALDAV_USERNAME || process.env.NEXT_PUBLIC_CALDAV_USERNAME;
    const password = process.env.CALDAV_PASSWORD || process.env.NEXT_PUBLIC_CALDAV_PASSWORD;

    // Check for empty strings as well
    if (!username || username.trim() === "" || !password || password.trim() === "") {
      logger.error("Missing CalDAV credentials");
      return Response.json(
        {
          success: false,
          error: "CalDAV credentials not configured. Please set CALDAV_USERNAME and CALDAV_PASSWORD environment variables.",
        } as PushOpsResult,
        { status: 500 }
      );
    }

    // Create account using tsdav
    // Encode credentials for Basic Auth
    const basicAuth = Buffer.from(`${username}:${password}`).toString("base64");

    let account;
    try {
      account = await createAccount({
        account: {
          serverUrl: caldavUrl,
          accountType: "caldav",
          credentials: {
            username,
            password,
          },
        },
        headers: {
          Authorization: `Basic ${basicAuth}`,
        },
      });
    } catch (error) {
      logger.error("Failed to create CalDAV account", {
        error: error instanceof Error ? error.message : String(error),
        serverUrl: caldavUrl,
      });
      throw error;
    }

    // Fix homeUrl if needed (Radicale-specific)
    if (!account.homeUrl || account.homeUrl.includes("undefined")) {
      const baseUrl = caldavUrl.replace(/\/$/, "");
      account.homeUrl = `${baseUrl}/${username}/`;
    }

    // Fetch calendars
    // Ensure account has credentials for subsequent requests
    if (!account.credentials) {
      account.credentials = {
        username,
        password,
      };
    }
    
    const calendars = await fetchCalendars({
      account,
      headers: {
        Authorization: `Basic ${basicAuth}`,
      },
    });

    const processed: string[] = [];
    const failed: Array<{ operationId: string; error: string }> = [];

    for (const op of operations) {
      try {
        if (op.entityType === "event") {
          if (op.operation === "create") {
            // Get calendar URL from operation
            const calendarUrl = (op as any).calendarUrl as string | undefined;
            if (!calendarUrl) {
              failed.push({
                operationId: op.id,
                error: "Missing calendarUrl in operation",
              });
              continue;
            }

            // Find the matching calendar
            const calendar = calendars.find((cal) => cal.url === calendarUrl);
            if (!calendar) {
              failed.push({
                operationId: op.id,
                error: `Calendar not found: ${calendarUrl}`,
              });
              continue;
            }

            const icalData = op.payload as string;
            const uid = getEventUid(parseICalString(icalData));

            // Create calendar object
            // Note: createCalendarObject returns a fetch Response object
            // Must pass authentication headers for the request to succeed
            let result: Response;
            try {
              result = await createCalendarObject({
                calendar,
                filename: `${uid}.ics`,
                iCalString: icalData,
                headers: {
                  Authorization: `Basic ${basicAuth}`,
                },
              });
            } catch (error) {
              logger.error("Failed to create calendar object", {
                operationId: op.id,
                uid,
                error: error instanceof Error ? error.message : String(error),
              });
              failed.push({
                operationId: op.id,
                error: error instanceof Error ? error.message : "Failed to create event",
              });
              continue;
            }

            if (result.ok) {
              processed.push(op.id);
            } else {
              const errorText = await result.text().catch(() => "Could not read error response");
              logger.error("Create calendar object failed", {
                operationId: op.id,
                uid,
                status: result.status,
                statusText: result.statusText,
                errorText,
              });
              failed.push({
                operationId: op.id,
                error: `Failed to create event: ${result.status} ${result.statusText}`,
              });
            }
          } else if (op.operation === "update") {
            const icalData = op.payload as string;
            const url = (op as any).url as string; // URL should be in operation
            const etag = (op as any).etag as string | undefined;

            if (!url) {
              failed.push({
                operationId: op.id,
                error: "Missing URL for update",
              });
              continue;
            }
            
            const result = await updateCalendarObject({
              calendarObject: {
                url,
                data: icalData,
                etag,
              },
              headers: {
                Authorization: `Basic ${basicAuth}`,
              },
            });

            if (result) {
              processed.push(op.id);
            } else {
              failed.push({
                operationId: op.id,
                error: "Failed to update event",
              });
            }
          } else if (op.operation === "delete") {
            const url = op.entityId; // URL is stored as entityId for deletes

            const result = await deleteCalendarObject({
              calendarObject: {
                url,
              },
              headers: {
                Authorization: `Basic ${basicAuth}`,
              },
            });

            if (result) {
              processed.push(op.id);
            } else {
              failed.push({
                operationId: op.id,
                error: "Failed to delete event",
              });
            }
          }
        } else if (op.entityType === "calendar") {
          // Calendar operations - for now, skip (calendars are managed server-side)
          processed.push(op.id);
        }
      } catch (error) {
        failed.push({
          operationId: op.id,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    logger.info("Sync push completed", {
      processedCount: processed.length,
      failedCount: failed.length,
      totalOperations: operations.length,
    });

    const result: PushOpsResult = {
      success: true,
      processed,
      failed,
    };

    return Response.json(result);
  } catch (error) {
    logger.error("Sync push failed", {
      error: error instanceof Error ? error.message : String(error),
    });

    return Response.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      } as PushOpsResult,
      { status: 500 }
    );
  }
}
