"use client";

import { DateTime } from "luxon";
import { getDaysInRange } from "@/features/calendar/utils/date";
import { MonthGridDayCell } from "./MonthGridDayCell";
import type { CalendarEventLike } from "@/features/calendar/components/events";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Minimum height per week row so day cells have room and "N more" is less likely. */
const MIN_ROW_HEIGHT_PX = 120;

export interface MonthGridLayoutProps {
  startDate: DateTime;
  endDate: DateTime;
  events: CalendarEventLike[];
  calendarColors: Map<string, string>;
  currentMonth: DateTime;
  onEventClick?: (event: CalendarEventLike) => void;
  onDateClick?: (date: DateTime) => void;
}

export function MonthGridLayout({
  startDate,
  endDate,
  events,
  calendarColors,
  currentMonth,
  onEventClick,
  onDateClick,
}: MonthGridLayoutProps) {
  const days = getDaysInRange(startDate, endDate);
  const numWeeks = days.length / 7;

  return (
    <div
      data-id="month-grid"
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-lg border border-border bg-background"
    >
      {/* Fixed header: does not scroll; same 7-column grid for alignment */}
      <div
        data-id="month-grid-header"
        className="grid flex-shrink-0 grid-cols-7 border-b border-border bg-muted/50"
      >
        {WEEKDAY_LABELS.map((day, dayIndex) => (
          <div
            key={day}
            data-id={`month-grid-header-${dayIndex}`}
            className={cn(
              "p-2 text-center text-sm font-semibold tracking-wide text-foreground",
              dayIndex === 0 ? "" : "border-l border-border"
            )}
          >
            {day}
          </div>
        ))}
      </div>

      {/* Scrollable area: ScrollArea for shadcn scrollbar; global CSS + flex Viewport let the content fill so grid rows grow with 1fr. */}
      <ScrollArea data-id="month-grid-scroll" className="min-h-0 flex-1">
        <div
          data-id="month-grid-weeks-wrapper"
          className="flex min-h-0 flex-1 flex-col"
          style={{ minHeight: `max(100%, ${numWeeks * MIN_ROW_HEIGHT_PX}px)` }}
        >
          <div
            data-id="month-grid-weeks"
            className="grid min-h-0 flex-1 grid-cols-7 bg-transparent"
            style={{
              gridAutoRows: `minmax(${MIN_ROW_HEIGHT_PX}px, 1fr)`,
            }}
          >
            {days.map((day, index) => (
              <MonthGridDayCell
                key={day.toISODate() ?? index}
                day={day}
                events={events}
                calendarColors={calendarColors}
                currentMonth={currentMonth}
                onEventClick={onEventClick}
                onDateClick={onDateClick}
                cellIndex={index}
              />
            ))}
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
