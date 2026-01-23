type LogLevel = "debug" | "info" | "warn" | "error";

export interface Logger {
  debug(message: string, ...args: unknown[]): void;
  info(message: string, ...args: unknown[]): void;
  warn(message: string, ...args: unknown[]): void;
  error(message: string, ...args: unknown[]): void;
  child(bindings: Record<string, unknown>): Logger;
}

class ConsoleLogger implements Logger {
  constructor(
    private minLevel: LogLevel = process.env.NODE_ENV === "production" ? "info" : "debug",
    private context: Record<string, unknown> = {}
  ) {}

  private shouldLog(level: LogLevel): boolean {
    const levels: LogLevel[] = ["debug", "info", "warn", "error"];
    return levels.indexOf(level) >= levels.indexOf(this.minLevel);
  }

  private formatContext(): string {
    const parts: string[] = [];
    for (const [key, value] of Object.entries(this.context)) {
      if (value !== undefined && value !== null) {
        parts.push(`${key}=${String(value)}`);
      }
    }
    return parts.length > 0 ? `[${parts.join(" ")}] ` : "";
  }

  child(bindings: Record<string, unknown>): Logger {
    return new ConsoleLogger(this.minLevel, { ...this.context, ...bindings });
  }

  debug(message: string, ...args: unknown[]): void {
    if (this.shouldLog("debug")) console.debug(`[DEBUG] ${this.formatContext()}${message}`, ...args);
  }
  info(message: string, ...args: unknown[]): void {
    if (this.shouldLog("info")) console.info(`[INFO] ${this.formatContext()}${message}`, ...args);
  }
  warn(message: string, ...args: unknown[]): void {
    if (this.shouldLog("warn")) console.warn(`[WARN] ${this.formatContext()}${message}`, ...args);
  }
  error(message: string, ...args: unknown[]): void {
    if (this.shouldLog("error")) console.error(`[ERROR] ${this.formatContext()}${message}`, ...args);
  }
}

const defaultLogger: Logger = new ConsoleLogger();

export function getLogger(): Logger {
  return defaultLogger;
}

