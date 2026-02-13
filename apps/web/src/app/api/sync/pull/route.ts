/**
 * Server-side API route for pulling changes from CalDAV server
 * Uses tsdav to communicate with Radicale
 */

import type { Change, PullChangesResult } from "@offline-calendar/domain";
import { getEventUid, parseICalString } from "@offline-calendar/domain";
import { getLogger } from "@offline-calendar/shared";
import { createAccount, fetchCalendars, fetchCalendarObjects, syncCalendars } from "tsdav";

export const dynamic = "force-dynamic";

const logger = getLogger().child({ feature: "sync", component: "sync-pull" });

export async function GET(request: Request) {
  try {
    // Get syncToken from query params
    const url = new URL(request.url);
    const syncToken = url.searchParams.get("syncToken");
    // Handle null, "null" string, or empty string - all mean no sync token (initial sync)
    // If syncToken is not in query params, it's null (initial sync)
    const syncTokenValue = !syncToken || syncToken === "null" || syncToken === "" ? null : syncToken;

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
        } as PullChangesResult,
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
    // The account object from createAccount should have credentials, but we'll ensure they're set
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

    const changes: Array<{
      type: "create" | "update" | "delete";
      entityType: "event" | "calendar";
      entityId: string;
      data?: unknown;
      timestamp: string;
    }> = [];

    // If syncToken is null, this is initial sync - include calendars
    if (syncTokenValue === null) {
      for (const calendar of calendars) {
        const calendarChange: Change = {
          type: "create",
          entityType: "calendar",
          entityId: calendar.url,
          data: {
            url: calendar.url,
            displayName: calendar.displayName || "",
            color: (calendar as any).color,
            syncToken: calendar.syncToken,
            ctag: calendar.ctag,
            description: calendar.description,
          },
          timestamp: new Date().toISOString(),
        };
        changes.push(calendarChange);
      }
    }

    // Sync each calendar to get changes
    let newSyncToken: string | null = null;
    for (const calendar of calendars) {
      const calendarSyncToken = syncTokenValue || calendar.syncToken || null;

      if (calendarSyncToken) {
        // Incremental sync - use syncCalendars with detailedResult: false to get objects
        // Ensure the calendar object has the syncToken set for proper incremental sync
        const calendarForSync = {
          ...calendar,
          syncToken: calendarSyncToken,
        };

        const syncedCalendars = await syncCalendars({
          account,
          oldCalendars: [calendarForSync],
          detailedResult: false,
          headers: {
            Authorization: `Basic ${basicAuth}`,
          },
        });

        if (syncedCalendars && syncedCalendars.length > 0) {
          const syncedCalendar = syncedCalendars[0];
          newSyncToken = syncedCalendar.syncToken ?? calendarSyncToken ?? null;

          // If syncCalendars didn't return objects, fetch them explicitly
          let objects = syncedCalendar.objects;
          if (!objects || !Array.isArray(objects) || objects.length === 0) {
            try {
              const fetchedObjects = await fetchCalendarObjects({
                calendar,
                headers: {
                  Authorization: `Basic ${basicAuth}`,
                },
              });
              objects = fetchedObjects || [];
            } catch (error) {
              logger.error("Failed to fetch calendar objects for incremental sync", {
                calendarUrl: calendar.url,
                error: error instanceof Error ? error.message : String(error),
              });
            }
          }

          // Process calendar objects (events)
          if (objects && Array.isArray(objects) && objects.length > 0) {
            for (const obj of objects) {
              try {
                const vevent = parseICalString(obj.data);
                const uid = getEventUid(vevent);
                // For sync, all objects are "updated" (new or modified)
                const change: Change = {
                  type: "update",
                  entityType: "event",
                  entityId: uid,
                  data: obj.data, // Store iCal string
                  url: obj.url, // Include CalDAV resource URL
                  calendarUrl: calendar.url, // Include calendar URL to associate event with correct calendar
                  timestamp: new Date().toISOString(),
                };
                changes.push(change);
              } catch (error) {
                logger.error("Failed to parse event", { error, calendarUrl: calendar.url });
              }
            }
          }
        } else {
          logger.warn("Incremental sync returned no synced calendars", { calendarUrl: calendar.url });
        }
      } else {
        // Initial sync for this calendar - use syncCalendars to get all objects
        const syncedCalendars = await syncCalendars({
          account,
          oldCalendars: [calendar],
          detailedResult: false,
          headers: {
            Authorization: `Basic ${basicAuth}`,
          },
        });

        if (syncedCalendars && syncedCalendars.length > 0) {
          const syncedCalendar = syncedCalendars[0];
          newSyncToken = syncedCalendar.syncToken ?? null;

          // If syncCalendars didn't return objects, fetch them explicitly
          let objects = syncedCalendar.objects;
          if (!objects || !Array.isArray(objects) || objects.length === 0) {
            try {
              const fetchedObjects = await fetchCalendarObjects({
                calendar,
                headers: {
                  Authorization: `Basic ${basicAuth}`,
                },
              });
              objects = fetchedObjects || [];
            } catch (error) {
              logger.error("Failed to fetch calendar objects for initial sync", {
                calendarUrl: calendar.url,
                error: error instanceof Error ? error.message : String(error),
              });
            }
          }

          if (objects && Array.isArray(objects) && objects.length > 0) {
            for (const obj of objects) {
              try {
                const vevent = parseICalString(obj.data);
                const uid = getEventUid(vevent);
                const change: Change = {
                  type: "create",
                  entityType: "event",
                  entityId: uid,
                  data: obj.data,
                  url: obj.url, // Include CalDAV resource URL
                  calendarUrl: calendar.url, // Include calendar URL to associate event with correct calendar
                  timestamp: new Date().toISOString(),
                };
                changes.push(change);
              } catch (error) {
                logger.error("Failed to parse event", { error, calendarUrl: calendar.url });
              }
            }
          } else {
            logger.warn("Initial sync returned no objects after fetch", {
              calendarUrl: calendar.url,
            });
          }
        } else {
          logger.warn("Initial sync returned no synced calendars", { calendarUrl: calendar.url });
        }
      }
    }

    // Always send current calendar list so client can reconcile (add new calendars, remove deleted ones)
    const calendarsPayload = calendars.map((cal) => ({
      url: cal.url,
      displayName: typeof cal.displayName === "string" ? cal.displayName : "",
      color: (cal as { color?: string }).color,
      syncToken: cal.syncToken,
      ctag: cal.ctag,
      description: cal.description,
    }));

    const result: PullChangesResult = {
      success: true,
      changes,
      calendars: calendarsPayload,
      newCursor: newSyncToken || syncTokenValue || "",
    };

    logger.info("Sync pull completed", {
      changesCount: changes.length,
      calendarsCount: calendars.length,
      syncToken: newSyncToken,
    });

    return Response.json(result);
  } catch (error) {
    logger.error("Sync pull failed", {
      error: error instanceof Error ? error.message : String(error),
    });

    return Response.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      } as PullChangesResult,
      { status: 500 }
    );
  }
}
