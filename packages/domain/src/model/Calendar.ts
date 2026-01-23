import { z } from "zod";

export const CalendarSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type Calendar = z.infer<typeof CalendarSchema>;

/**
 * Create a new calendar
 */
export function createCalendar(
  id: string,
  name: string
): Calendar {
  const now = new Date().toISOString();
  return {
    id,
    name,
    createdAt: now,
    updatedAt: now,
  };
}
