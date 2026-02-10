"use client";

import { DateTime } from "luxon";
import { useCallback, useEffect, useRef, useState } from "react";
import { DayGridEventChip } from "@/features/calendar/components/events";
import type { CalendarEventLike } from "@/features/calendar/components/events";
import { cn } from "@/lib/utils";

/** Fallback height (px) per event row when we can't measure (no events or not yet laid out). */
const FALLBACK_ROW_HEIGHT_PX = 28;
/** Gap between event rows (matches space-y-1). */
const ROW_GAP_PX = 4;
/** Debounce delay for resize recalculation (ms). */
const RESIZE_DEBOUNCE_MS = 150;

interface MonthGridDayCellProps {
  day: DateTime;
  events: CalendarEventLike[];
  calendarColors: Map<string, string>;
  currentMonth: DateTime;
  onEventClick?: (event: CalendarEventLike) => void;
  onDateClick?: (date: DateTime) => void;
  /** Index in the flat grid (0-based); used for border styling. */
  cellIndex: number;
  /** Total number of day cells (used to detect last row for border styling). */
  totalDays: number;
}

function getEventsForDay(day: DateTime, events: CalendarEventLike[]): CalendarEventLike[] {
  const dayStart = day.startOf("day");
  const dayEnd = day.endOf("day");
  return events.filter((event) => {
    const eventStart = DateTime.fromISO(event.start);
    const eventEnd = DateTime.fromISO(event.end);
    return (
      (eventStart >= dayStart && eventStart <= dayEnd) ||
      (eventEnd >= dayStart && eventEnd <= dayEnd) ||
      (eventStart <= dayStart && eventEnd >= dayEnd)
    );
  });
}

function computeMaxVisible(container: HTMLDivElement): number {
  const availableHeight = container.clientHeight;
  const firstChild = container.firstElementChild as HTMLElement | null;
  const rowHeight =
    (firstChild ? firstChild.offsetHeight + ROW_GAP_PX : FALLBACK_ROW_HEIGHT_PX + ROW_GAP_PX);
  if (rowHeight <= 0) return 0;
  return Math.max(0, Math.floor(availableHeight / rowHeight));
}

export function MonthGridDayCell({
  day,
  events,
  calendarColors,
  currentMonth,
  onEventClick,
  onDateClick,
  cellIndex,
  totalDays,
}: MonthGridDayCellProps) {
  const dayEvents = getEventsForDay(day, events);
  const isToday = day.hasSame(DateTime.now(), "day");
  const isCurrentMonth = day.hasSame(currentMonth, "month");
  const isFirstInRow = cellIndex % 7 === 0;
  const isLastRow = cellIndex >= totalDays - 7;

  const eventsContainerRef = useRef<HTMLDivElement>(null);
  const [maxVisible, setMaxVisible] = useState(() => 3);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const updateMaxVisible = useCallback(() => {
    const el = eventsContainerRef.current;
    if (!el) return;
    const next = computeMaxVisible(el);
    setMaxVisible((prev) => (next !== prev ? next : prev));
  }, []);

  useEffect(() => {
    const el = eventsContainerRef.current;
    if (!el) return;

    const scheduleUpdate = () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        debounceRef.current = null;
        updateMaxVisible();
      }, RESIZE_DEBOUNCE_MS);
    };

    const observer = new ResizeObserver(scheduleUpdate);
    observer.observe(el);
    updateMaxVisible();

    return () => {
      observer.disconnect();
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [updateMaxVisible, dayEvents.length]);

  /* Show as many events as fit; "X more" is a single compact line so it often fits in remaining space. */
  const visible = dayEvents.slice(0, maxVisible);
  const moreCount = dayEvents.length - maxVisible;

  return (
    <div
      data-id={`month-grid-day-cell-${cellIndex}`}
      role="button"
      tabIndex={0}
      onClick={() => onDateClick?.(day)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onDateClick?.(day);
        }
      }}
      className={cn(
        "flex min-h-0 flex-col cursor-pointer bg-transparent p-2 transition-colors hover:bg-muted/30",
        !isLastRow && "border-b border-border",
        isFirstInRow ? "" : "border-l border-border"
      )}
    >
      <div
        className={cn(
          "text-sm font-medium mb-1 flex-shrink-0",
          isToday
            ? "flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground"
            : isCurrentMonth
              ? "text-foreground"
              : "text-muted-foreground"
        )}
      >
        {day.day}
      </div>
      <div
        ref={eventsContainerRef}
        className="min-h-0 flex-1 space-y-1 overflow-hidden"
      >
        {visible.map((event) => (
          <span key={event.id} onClick={(e) => e.stopPropagation()}>
            <DayGridEventChip
              event={event}
              circleVariant="filled"
              backgroundVariant="transparent"
              color={event.calendarId ? calendarColors.get(event.calendarId) : undefined}
              onClick={() => onEventClick?.(event)}
            />
          </span>
        ))}
        {moreCount > 0 && (
          <div className="text-xs text-muted-foreground">
            {moreCount} more
          </div>
        )}
      </div>
    </div>
  );
}
