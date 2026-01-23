import type {
    OutboxOperation,
    PullChangesResult,
    PushOpsResult,
    SyncTransport,
} from "@offline-calendar/domain";

export interface HttpTransportConfig {
  baseUrl: string;
  apiKey?: string;
}

export class HttpTransport implements SyncTransport {
  private config: HttpTransportConfig;

  constructor(config: HttpTransportConfig) {
    this.config = config;
  }

  async pullChanges(cursor: string | null): Promise<PullChangesResult> {
    try {
      const url = new URL("/sync/changes", this.config.baseUrl);
      if (cursor) {
        url.searchParams.set("cursor", cursor);
      }

      const response = await fetch(url.toString(), {
        method: "GET",
        headers: this.getHeaders(),
      });

      if (!response.ok) {
        return {
          success: false,
          error: `HTTP ${response.status}: ${response.statusText}`,
        };
      }

      const data = await response.json();
      // Explicitly construct the result to avoid including any calendars field
      // (even if the API accidentally returns it)
      return {
        success: true,
        changes: data.changes ?? [],
        newCursor: data.cursor ?? cursor,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  async pushOps(operations: OutboxOperation[]): Promise<PushOpsResult> {
    try {
      const url = new URL("/sync/ops", this.config.baseUrl);
      const response = await fetch(url.toString(), {
        method: "POST",
        headers: {
          ...this.getHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ operations }),
      });

      if (!response.ok) {
        return {
          success: false,
          error: `HTTP ${response.status}: ${response.statusText}`,
        };
      }

      const data = await response.json();
      return {
        success: true,
        processed: data.processed ?? [],
        failed: data.failed ?? [],
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {};
    if (this.config.apiKey) {
      headers["Authorization"] = `Bearer ${this.config.apiKey}`;
    }
    return headers;
  }
}
