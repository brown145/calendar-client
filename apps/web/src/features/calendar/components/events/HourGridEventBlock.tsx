"use client";

import { DateTime } from "luxon";
import { cn } from "@/lib/utils";
import type { CalendarEventLike } from "./types";
import type { HourGridSlot } from "@/features/calendar/utils/events";

export interface HourGridEventBlockProps {
  event: CalendarEventLike;
  slot: HourGridSlot;
  color?: string;
  onClick?: () => void;
  className?: string;
}

/**
 * Rectangular block for timed events in the HourGrid.
 * Position and size come from the layout slot (top, height, left, width in 0-1).
 */
export function HourGridEventBlock({
  event,
  slot,
  color = "var(--primary)",
  onClick,
  className,
}: HourGridEventBlockProps) {
  const start = DateTime.fromISO(event.start);
  const end = DateTime.fromISO(event.end);
  const timeStr = `${start.toLocaleString(DateTime.TIME_SIMPLE)} - ${end.toLocaleString(DateTime.TIME_SIMPLE)}`;

  return (
    <button
      type="button"
      data-id="hour-grid-event-block"
      data-event-id={event.id}
      onClick={onClick}
      className={cn(
        "absolute left-0 top-0 min-w-0 overflow-hidden rounded border border-black/10 px-1.5 py-0.5 text-left text-xs transition-opacity hover:opacity-90 dark:border-white/10",
        className
      )}
      style={{
        backgroundColor: color,
        color: "white",
        top: `${slot.top * 100}%`,
        height: `${slot.height * 100}%`,
        left: `${slot.left * 100}%`,
        width: `${slot.width * 100}%`,
      }}
      title={`${event.title} - ${timeStr}`}
    >
      <div className="truncate font-medium">{event.title}</div>
      <div className="truncate opacity-90">{timeStr}</div>
    </button>
  );
}
