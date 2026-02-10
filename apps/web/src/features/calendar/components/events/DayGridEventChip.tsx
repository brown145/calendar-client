"use client";

import { DateTime } from "luxon";
import { cn } from "@/lib/utils";
import type { CalendarEventLike } from "./types";

export interface DayGridEventChipProps {
  event: CalendarEventLike;
  onClick?: () => void;
  className?: string;
  color?: string;
  /** Filled (solid) or unfilled (outline) circle before the text */
  circleVariant?: "filled" | "unfilled";
  /** Whether the chip has a filled background (e.g. pill) or transparent */
  backgroundVariant?: "filled" | "transparent";
  /** Optional time string to show (e.g. "7pm"). If not provided, derived from event for timed events. */
  timeLabel?: string;
}

export function DayGridEventChip({
  event,
  onClick,
  className,
  color = "var(--primary)",
  circleVariant = "filled",
  backgroundVariant = "transparent",
  timeLabel,
}: DayGridEventChipProps) {
  const start = DateTime.fromISO(event.start);
  const displayTime =
    timeLabel ??
    (event.allDay ? "All day" : start.toLocaleString(DateTime.TIME_SIMPLE));

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2 truncate rounded text-left text-xs transition-opacity hover:opacity-90",
        backgroundVariant === "filled" && "px-2 py-1",
        className
      )}
      style={
        backgroundVariant === "filled"
          ? { backgroundColor: "var(--muted)" }
          : undefined
      }
      title={`${event.title} - ${displayTime}`}
    >
      <span
        className={cn(
          "h-2 w-2 shrink-0 rounded-full",
          circleVariant === "unfilled" && "border-2 bg-transparent"
        )}
        style={{
          backgroundColor: circleVariant === "filled" ? color : "transparent",
          borderColor: circleVariant === "unfilled" ? color : undefined,
        }}
        aria-hidden
      />
      <span className="min-w-0 flex-1 truncate">
        {!event.allDay && (
          <span className="text-muted-foreground">{displayTime} </span>
        )}
        <span className="font-medium">{event.title}</span>
      </span>
    </button>
  );
}
