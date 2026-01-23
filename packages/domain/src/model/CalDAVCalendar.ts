import { z } from "zod";

/**
 * CalDAV Calendar model
 * Represents a CalDAV collection (calendar)
 */
export const CalDAVCalendarSchema = z.object({
  url: z.string(), // CalDAV collection URL
  displayName: z.string(),
  color: z.string().optional(),
  syncToken: z.string().optional(), // For incremental sync
  ctag: z.string().optional(), // Collection tag
  description: z.string().optional(),
});

export type CalDAVCalendar = z.infer<typeof CalDAVCalendarSchema>;

/**
 * Create a new CalDAV calendar
 */
export function createCalDAVCalendar(
  url: string,
  displayName: string,
  options?: {
    color?: string;
    description?: string;
  }
): CalDAVCalendar {
  return {
    url,
    displayName,
    color: options?.color,
    description: options?.description,
  };
}
