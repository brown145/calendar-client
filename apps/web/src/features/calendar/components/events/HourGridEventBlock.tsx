"use client";

import type { HourGridSlot } from "@/features/calendar/utils/events";
import { cn } from "@/lib/utils";
import { DateTime } from "luxon";
import type { CalendarEventLike, EventStatus, PartStat } from "./types";

const RAIL_WIDTH_PX = 4;
const STRIPE_BAND_WIDTH_PX = 4;
const MAX_STRIPES = 3;

/** RSVP-based visual treatment: solid, striped, declined (faded+strikethrough), or needs-action (todo style) */
function resolvePartstatStyle(partstat: PartStat | undefined): {
  solidFill: boolean;
  striped: boolean;
  declined: boolean;
  needsAction: boolean;
  strikethrough: boolean;
  textTodo: boolean;
} {
  if (!partstat) {
    return {
      solidFill: false,
      striped: false,
      declined: false,
      needsAction: false,
      strikethrough: false,
      textTodo: false,
    };
  }
  switch (partstat) {
    case "ACCEPTED":
      return {
        solidFill: true,
        striped: false,
        declined: false,
        needsAction: false,
        strikethrough: false,
        textTodo: false,
      };
    case "TENTATIVE":
      return {
        solidFill: false,
        striped: true,
        declined: false,
        needsAction: false,
        strikethrough: false,
        textTodo: false,
      };
    case "DECLINED":
      return {
        solidFill: false,
        striped: false,
        declined: true,
        needsAction: false,
        strikethrough: true,
        textTodo: false,
      };
    case "NEEDS-ACTION":
      return {
        solidFill: false,
        striped: false,
        declined: false,
        needsAction: true,
        strikethrough: false,
        textTodo: true,
      };
    default:
      return {
        solidFill: false,
        striped: false,
        declined: false,
        needsAction: false,
        strikethrough: false,
        textTodo: false,
      };
  }
}

export type DisplayVariant = "singleLine" | "multiLine";
export type VerticalSpacing = "full" | "none";

export interface HourGridEventBlockProps {
  event: CalendarEventLike;
  slot: HourGridSlot;
  /** Primary calendar color (rail + default background tint). */
  color?: string;
  /** Optional stripes for multi-calendar overlap (max 3); rendered to the right of the rail. */
  stripes?: string[];
  /** Display variant: single line (compact) or stacked lines. */
  displayVariant?: DisplayVariant;
  /** Vertical padding: full (py-1) or none (py-0). */
  verticalSpacing?: VerticalSpacing;
  /** Override event status for styling (border, rail, strikethrough). */
  eventStatus?: EventStatus;
  /** When true, use muted palette (grayscale/deemphasis). */
  deemphasis?: boolean;
  /** When true, reduce opacity for ghosted look. */
  fade?: boolean;
  onClick?: () => void;
  className?: string;
  /** When set, position via transform (GPU-friendly) using pixel dimensions. */
  columnWidthPx?: number;
  columnHeightPx?: number;
}

function useResolvedStatus(
  event: CalendarEventLike,
  override?: EventStatus,
): EventStatus {
  return override ?? event.status ?? "confirmed";
}

function useStrikethrough(
  event: CalendarEventLike,
  status: EventStatus,
): boolean {
  if (status === "past") return true;
  const c = event.completion;
  if (c && "completed" in c && c.completed) return true;
  if (c && "accepted" in c && c.accepted) return true;
  return false;
}

function useStripes(stripes?: string[]): string[] {
  if (!stripes?.length) return [];
  return stripes.slice(0, MAX_STRIPES);
}

/** Inset of colored layer from base so the white base shows as a border (gCal-style overlap separation). */
const BASE_BORDER_INSET_PX = 1;

/**
 * Rectangular block for timed events in the HourGrid.
 * Structure: Container → Base (white) → Foreground (colored background + Rail, Stripes, Content).
 * The base layer provides (1) a visible "extra" border when events overlap, (2) a surface for transparent
 * colored layer so fade/deemphasis can show through.
 * Position and size come from the layout slot (top, height, left, width in 0-1).
 * When columnWidthPx/columnHeightPx are provided, uses transform for position (GPU-friendly).
 */
export function HourGridEventBlock({
  event,
  slot,
  color = "var(--primary)",
  stripes: stripesProp,
  displayVariant = "multiLine",
  verticalSpacing = "full",
  eventStatus: eventStatusOverride,
  deemphasis = false,
  fade = false,
  onClick,
  className,
  columnWidthPx,
  columnHeightPx,
}: HourGridEventBlockProps) {
  const start = DateTime.fromISO(event.start);
  const end = DateTime.fromISO(event.end);
  const timeStr = `${start.toLocaleString(DateTime.TIME_SIMPLE)} - ${end.toLocaleString(DateTime.TIME_SIMPLE)}`;
  const title = event.title || "Untitled";
  const subtitle = event.subtitle ?? timeStr;
  const detail = event.detail;

  const status = useResolvedStatus(event, eventStatusOverride);
  const partstatStyle = resolvePartstatStyle(event.partstat);
  const strikethroughFromStatus = useStrikethrough(event, status);
  const strikethrough = partstatStyle.strikethrough || strikethroughFromStatus;
  const stripeColors = useStripes(stripesProp);

  const useTransform =
    columnWidthPx != null &&
    columnHeightPx != null &&
    columnWidthPx > 0 &&
    columnHeightPx > 0;

  const floatOffset = slot.floatOffset ?? 0;
  const leftWithOffset = slot.left + floatOffset;
  const widthAfterCascade = slot.width - floatOffset;

  const baseStyle = useTransform
    ? {
        left: 0,
        top: 0,
        width: `${Math.max(0, widthAfterCascade) * 100}%`,
        height: `${slot.height * 100}%`,
        transform: `translate3d(${leftWithOffset * columnWidthPx}px, ${slot.top * columnHeightPx}px, 0)`,
      }
    : {
        top: `${slot.top * 100}%`,
        height: `${slot.height * 100}%`,
        left: `${slot.left * 100}%`,
        width: `${slot.width * 100}%`,
      };

  const isFree = event.transp === "TRANSPARENT";
  const isDashed =
    status === "past" || status === "scheduled" || status === "unconfirmed";
  const railStripedByStatus = status === "tentative";
  const railStriped = partstatStyle.striped || railStripedByStatus;
  const railTransparent = isDashed || partstatStyle.needsAction;
  const isEmphasized = status === "emphasized" || partstatStyle.solidFill;
  const isDeclined = partstatStyle.declined;
  const isNeedsAction = partstatStyle.needsAction;

  const bgColor = isEmphasized && !isFree ? color : undefined;
  const bgTint =
    !isEmphasized && color && !isDeclined && !isNeedsAction && !isFree
      ? resolveCalendarBgTint(color)
      : undefined;
  const bgWhite = isDeclined || isNeedsAction || isFree;

  return (
    <button
      type="button"
      data-id="hour-grid-event-block"
      data-event-id={event.id}
      onClick={onClick}
      className={cn(
        "absolute left-0 top-0 min-w-0 overflow-hidden rounded-md text-left text-xs transition-opacity hover:opacity-90",
        className,
      )}
      style={baseStyle}
      title={
        detail ? `${title} - ${subtitle} - ${detail}` : `${title} - ${subtitle}`
      }
    >
      {/* Base layer: white (or theme background) so overlaps show a clear border and fade/deemphasis can show through */}
      <div
        className="absolute inset-0 rounded-md bg-white dark:bg-background"
        aria-hidden
      />
      {/* Foreground: colored background + rail + content; inset so base shows as border */}
      <div
        className={cn(
          "absolute flex min-w-0 overflow-hidden rounded-md",
          isFree && "border border-dashed bg-white dark:bg-background",
          !isFree && isDashed
            ? "border border-dashed border-border"
            : !isFree && "border border-black/10 dark:border-white/10",
          (deemphasis || isDeclined) && !isFree && "grayscale opacity-80",
          (fade || isDeclined) && !isFree && "opacity-40",
          isNeedsAction &&
            !isFree &&
            "bg-white dark:bg-background border-border",
        )}
        style={{
          inset: BASE_BORDER_INSET_PX,
          borderRadius: "calc(0.375rem - 1px)",
          ...(isFree && {
            borderWidth: 1.5,
            borderLeftWidth: 0,
            borderColor: color ?? "var(--border)",
          }),
          backgroundColor: isFree
            ? undefined
            : bgWhite
              ? "transparent"
              : (bgColor ?? bgTint ?? "var(--muted)"),
          backgroundImage:
            railStriped && !bgWhite
              ? `repeating-linear-gradient(-45deg, ${color}, ${color} 2px, transparent 2px, transparent 4px)`
              : undefined,
          color: isFree
            ? "var(--foreground)"
            : isNeedsAction
              ? "var(--destructive)"
              : isEmphasized
                ? "white"
                : "var(--foreground)",
        }}
      >
        {/* Rail (left edge accent) */}
        <div
          className={cn(
            "flex-shrink-0 rounded-l-md",
            railTransparent && "bg-transparent",
            railStriped && "opacity-90",
          )}
          style={{
            width: RAIL_WIDTH_PX,
            minWidth: RAIL_WIDTH_PX,
            backgroundColor: railTransparent ? "transparent" : color,
            backgroundImage:
              railStriped && !railTransparent
                ? `repeating-linear-gradient(-45deg, ${color}, ${color} 2px, transparent 2px, transparent 4px)`
                : undefined,
          }}
        />

        {/* Stripes (multi-calendar overlap bands) */}
        {stripeColors.length > 0 && (
          <div className="flex flex-shrink-0 gap-px rounded-none">
            {stripeColors.map((c, i) => (
              <div
                key={i}
                className="rounded-none"
                style={{
                  width: STRIPE_BAND_WIDTH_PX,
                  minWidth: STRIPE_BAND_WIDTH_PX,
                  backgroundColor: c,
                }}
              />
            ))}
          </div>
        )}

        {/* Content */}
        <div className="flex min-w-0 flex-1 items-start gap-1.5 overflow-hidden pl-1.5 pr-1">
          {/* Completion/response icon or todo indicator */}
          {isNeedsAction ? (
            <span
              className={cn(
                "mt-0.5 flex-shrink-0 text-[10px] leading-none text-destructive",
                verticalSpacing === "full" ? "py-1" : "py-0",
              )}
              aria-hidden
            >
              todo
            </span>
          ) : (
            event.completion != null && (
              <span
                className={cn(
                  "mt-0.5 flex-shrink-0 text-[10px] leading-none",
                  verticalSpacing === "full" ? "py-1" : "py-0",
                )}
              >
                {"completed" in event.completion && event.completion.completed
                  ? "✓"
                  : "accepted" in event.completion && event.completion.accepted
                    ? "✓"
                    : "○"}
              </span>
            )
          )}
          <div
            className={cn(
              "min-w-0 flex-1",
              displayVariant === "singleLine" &&
                "flex items-center gap-1 truncate",
            )}
          >
            {displayVariant === "singleLine" ? (
              <>
                <span
                  className={cn(
                    "font-medium truncate",
                    strikethrough && "line-through opacity-80",
                  )}
                >
                  {title}
                </span>
                {subtitle && (
                  <span
                    className={cn(
                      "truncate opacity-90",
                      isNeedsAction && "text-destructive",
                    )}
                  >
                    {subtitle}
                  </span>
                )}
                {detail && (
                  <span className="truncate opacity-75">{detail}</span>
                )}
              </>
            ) : (
              <>
                <div
                  className={cn(
                    "font-medium leading-tight",
                    strikethrough && "line-through opacity-80",
                  )}
                  style={{ fontSize: "12px" }}
                >
                  {title}
                </div>
                {subtitle && (
                  <div
                    className={cn(
                      "leading-tight opacity-90",
                      isNeedsAction && "text-destructive",
                    )}
                    style={{ fontSize: "11px" }}
                  >
                    {subtitle}
                  </div>
                )}
                {detail && (
                  <div
                    className="leading-tight opacity-75"
                    style={{ fontSize: "11px" }}
                  >
                    {detail}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </button>
  );
}

/** For var(--calendar-N) use the theme's -bg variable; otherwise tint the hex with alpha. */
function resolveCalendarBgTint(color: string): string {
  const calendarVar = color.match(/^var\((--calendar-\d+)\)$/);
  if (calendarVar) return `var(${calendarVar[1]}-bg)`;
  return hexToRgba(color, 0.14);
}

function hexToRgba(hex: string, alpha: number): string {
  if (hex.startsWith("var(")) return hex;
  const match = hex.replace(/^#/, "").match(/.{2}/g);
  if (!match) return hex;
  const [r, g, b] = match.map((x) => parseInt(x, 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
