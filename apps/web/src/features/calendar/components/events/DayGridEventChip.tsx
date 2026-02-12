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

/** Pastel background and dark text derived from accent color for pill chips. */
function chipStyles(color: string, backgroundVariant: "filled" | "transparent") {
  const accent = color || "var(--primary)";
  const pastel = `color-mix(in srgb, ${accent} 18%, white)`;
  const textDark = `color-mix(in srgb, ${accent} 75%, black)`;
  return {
    accent,
    pastel: backgroundVariant === "filled" ? pastel : "transparent",
    textColor: textDark,
  };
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

  const isDeclined = event.partstat === "DECLINED";
  const isNeedsAction = event.partstat === "NEEDS-ACTION";
  const isTentative = event.partstat === "TENTATIVE";

  const { accent, pastel, textColor } = chipStyles(color, backgroundVariant);
  const showBar = circleVariant === "filled";

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full min-h-[1.5rem] items-center truncate overflow-hidden rounded-md text-left text-xs font-medium transition-opacity hover:opacity-90",
        backgroundVariant === "filled" && "pl-0 pr-2 py-0.5",
        backgroundVariant === "transparent" && "pl-0 pr-1.5 py-0.5",
        isDeclined && "opacity-70 line-through",
        isNeedsAction && "text-destructive",
        isTentative && "border border-dashed border-border",
        className,
      )}
      style={{
        backgroundColor: isTentative
          ? "transparent"
          : pastel,
        ...(isTentative && {
          backgroundImage: `repeating-linear-gradient(-45deg, ${accent}, ${accent} 1px, transparent 1px, transparent 3px)`,
          backgroundSize: "4px 4px",
        }),
      }}
      title={`${event.title} - ${displayTime}`}
    >
      {showBar && (
        <span
          className="w-1 min-w-[4px] shrink-0 self-stretch"
          style={{ backgroundColor: accent }}
          aria-hidden
        />
      )}
      <span
        className={cn(
          "min-w-0 flex-1 truncate",
          backgroundVariant === "filled" && "pl-1.5",
          backgroundVariant === "transparent" && showBar && "pl-1.5",
        )}
        style={{
          color:
            isTentative
              ? undefined
              : backgroundVariant === "filled"
                ? textColor
                : undefined,
        }}
      >
        {!event.allDay && (
          <span className="opacity-80">{displayTime} </span>
        )}
        <span>{event.title}</span>
      </span>
    </button>
  );
}
