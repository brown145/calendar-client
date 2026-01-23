import type {
  OutboxOperation,
  PullChangesResult,
  PushOpsResult,
  SyncTransport,
} from "@offline-calendar/domain";
import { getLogger } from "@offline-calendar/shared";

export interface CalDAVTransportConfig {
  baseUrl?: string; // Base URL for API routes (defaults to relative URLs)
}

/**
 * CalDAVTransport that uses HTTP API routes to communicate with CalDAV server
 * The actual CalDAV communication happens server-side via /api/sync/* routes
 */
export class CalDAVTransport implements SyncTransport {
  private config: CalDAVTransportConfig;
  private logger = getLogger().child({ feature: "sync", component: "CalDAVTransport" });

  constructor(config: CalDAVTransportConfig = {}) {
    this.config = config;
  }

  async pullChanges(syncToken: string | null): Promise<PullChangesResult> {
    try {
      // Use relative URL or baseUrl if provided
      const baseUrl = this.config.baseUrl || "";
      const url = new URL("/api/sync/pull", baseUrl || typeof window !== "undefined" ? window.location.origin : "");
      
      // Only add syncToken to query params if it's not null
      // The server will treat missing syncToken as null (initial sync)
      if (syncToken) {
        url.searchParams.set("syncToken", syncToken);
      }

      const response = await fetch(url.toString(), {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        this.logger.error("Pull changes HTTP error", {
          status: response.status,
          statusText: response.statusText,
          errorText,
        });
        return {
          success: false,
          error: `HTTP ${response.status}: ${response.statusText}`,
        };
      }

      const data = await response.json();
      return data as PullChangesResult;
    } catch (error) {
      this.logger.error("Pull changes failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  async pushOps(operations: OutboxOperation[]): Promise<PushOpsResult> {
    try {
      // Use relative URL or baseUrl if provided
      const baseUrl = this.config.baseUrl || "";
      const url = new URL("/api/sync/push", baseUrl || typeof window !== "undefined" ? window.location.origin : "");

      const response = await fetch(url.toString(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ operations }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        this.logger.error("Push operations HTTP error", {
          status: response.status,
          statusText: response.statusText,
          errorText,
        });
        return {
          success: false,
          error: `HTTP ${response.status}: ${response.statusText}`,
        };
      }

      const data = await response.json();
      return data as PushOpsResult;
    } catch (error) {
      this.logger.error("Push operations failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }
}
