"use client";

import { ScrollArea } from "@/components/ui/scroll-area";
import type { CalendarEventLike } from "@/features/calendar/components/events";
import { AllDayEventBar } from "@/features/calendar/components/events";
import { getDaysInRange } from "@/features/calendar/utils/date";
import {
  computeHourGridLayout,
  groupAllDayVsTimed,
  type HourGridSlot,
} from "@/features/calendar/utils/events";
import { cn } from "@/lib/utils";
import { DateTime } from "luxon";
import { Fragment, useEffect, useRef, useState } from "react";
import { HourGridTimedBlock } from "./HourGridTimedBlock";

const HOURS_VISIBLE = 24;
const PX_PER_HOUR = 60;
const TIMED_AREA_HEIGHT = HOURS_VISIBLE * PX_PER_HOUR;
const DAY_GUTTER_WIDTH_PX = 24;
/** Hours we show labels for: 1–12 am (noon), 1–11 pm (omit 12am at start of day only) */
const LABEL_HOURS = [
  ...Array.from({ length: 12 }, (_, i) => i + 1),
  ...Array.from({ length: 11 }, (_, i) => i + 13),
];

import type { EventLayoutMode } from "@/features/calendar/utils/events";

export interface HourGridLayoutProps {
  startDate: DateTime;
  endDate: DateTime;
  events: CalendarEventLike[];
  calendarColors: Map<string, string>;
  onEventClick?: (event: CalendarEventLike) => void;
  eventLayoutMode?: EventLayoutMode;
  gutters?: boolean;
  columnPadding?: boolean;
}

function getEventsForDay(
  day: DateTime,
  events: CalendarEventLike[],
): CalendarEventLike[] {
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

function sortSlotsByRenderOrder(slots: HourGridSlot[]): HourGridSlot[] {
  return [...slots].sort(
    (a, b) => (a.renderOrder ?? 0) - (b.renderOrder ?? 0) || a.top - b.top,
  );
}

/** Nested grid matching day columns + optional gutters. Vertical lines are drawn by border-r on actual gutter cells (header, all-day, body) for consistent sizing and visibility with backgrounds. */
function VerticalGridLinesLayer({
  daysLength,
  gutters,
  timedAreaHeight,
}: {
  daysLength: number;
  gutters: boolean;
  timedAreaHeight: number;
}) {
  const gridCols = gutters
    ? `repeat(${daysLength}, minmax(0, 1fr) ${DAY_GUTTER_WIDTH_PX}px)`
    : `repeat(${daysLength}, minmax(0, 1fr))`;
  const cellCount = gutters ? daysLength * 2 : daysLength;
  return (
    <div
      data-id="hour-grid-vertical-lines"
      aria-hidden
      className="pointer-events-none relative z-0 col-start-2 col-end-[-1] row-start-1 grid min-h-full w-full"
      style={{
        gridTemplateColumns: gridCols,
        minHeight: timedAreaHeight,
      }}
    >
      {Array.from({ length: cellCount }, (_, i) => (
        <div
          key={i}
          data-id={`hour-grid-vertical-line-cell-${i}`}
          className="min-h-full min-w-0"
        />
      ))}
    </div>
  );
}

const TIME_COLUMN_WIDTH_PX = 60;
const NOW_BALL_SIZE_PX = 8;

/** Current time marker: ball near time dial, 1px line full width, 3px line on current day only. */
function CurrentTimeIndicatorLayer({
  days,
  startDate,
  endDate,
  gutters,
  timedAreaHeight,
}: {
  days: DateTime[];
  startDate: DateTime;
  endDate: DateTime;
  gutters: boolean;
  timedAreaHeight: number;
}) {
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState(() => DateTime.now());
  useEffect(() => {
    setMounted(true);
  }, []);
  useEffect(() => {
    if (!mounted) return;
    const interval = setInterval(() => setNow(DateTime.now()), 60_000);
    return () => clearInterval(interval);
  }, [mounted]);

  if (!mounted) return null;

  const todayStart = now.startOf("day");
  const rangeStart = startDate.startOf("day").toMillis();
  const rangeEnd = endDate.endOf("day").toMillis();
  const todayMs = todayStart.toMillis();
  const inRange = todayMs >= rangeStart && todayMs <= rangeEnd;
  const dayIndex = inRange
    ? days.findIndex((d) => d.toISODate() === todayStart.toISODate())
    : -1;

  if (!inRange || dayIndex < 0) return null;

  const topPercent =
    ((now.hour + now.minute / 60 + now.second / 3600) / 24) * 100;
  const contentGridCols = gutters
    ? `repeat(${days.length}, minmax(0, 1fr) ${DAY_GUTTER_WIDTH_PX}px)`
    : `repeat(${days.length}, minmax(0, 1fr))`;
  const fullGridCols = `${TIME_COLUMN_WIDTH_PX}px ${contentGridCols}`;
  const contentCellCount = gutters ? days.length * 2 : days.length;
  const nowColumnStart = gutters ? dayIndex * 2 : dayIndex;
  const nowColumnSpan = gutters ? 2 : 1;

  return (
    <div
      data-id="hour-grid-now-line"
      aria-hidden
      className="pointer-events-none relative z-10 col-start-1 col-end-[-1] row-start-1 grid w-full"
      style={{
        gridTemplateColumns: fullGridCols,
        minHeight: timedAreaHeight,
      }}
    >
      {/* 1) Ball with center on the time-column edge (where the horizontal line starts) */}
      <div className="relative min-h-full">
        <div
          data-id="hour-grid-now-ball"
          className="absolute right-0 translate-x-1/2 -translate-y-1/2 rounded-full bg-primary"
          style={{
            top: `${topPercent}%`,
            width: NOW_BALL_SIZE_PX,
            height: NOW_BALL_SIZE_PX,
          }}
        />
      </div>

      {/* 2) and 3): 1px full-width line + 3px line on current day only */}
      <div
        className="relative min-h-full"
        style={{ gridColumn: "2 / -1" }}
      >
        {/* 2) 1px bar full width — centered at topPercent so ball and 3px bar align */}
        <div
          data-id="hour-grid-now-line-full"
          className="absolute left-0 right-0 -translate-y-1/2 bg-primary"
          style={{ top: `${topPercent}%`, height: 1 }}
        />
        {/* 3) 3px bar on current day only — nested grid to align with day columns */}
        <div
          className="grid h-full w-full min-h-full"
          style={{ gridTemplateColumns: contentGridCols }}
        >
          {Array.from({ length: contentCellCount }, (_, i) => {
            if (i === nowColumnStart) {
              return (
                <div
                  key={i}
                  className="relative min-h-full"
                  data-id="hour-grid-now-line-current-day"
                  style={{ gridColumn: `span ${nowColumnSpan}` }}
                >
                  <div
                    className="absolute left-0 right-0 -translate-y-1/2 bg-primary"
                    style={{
                      top: `${topPercent}%`,
                      height: 3,
                    }}
                  />
                </div>
              );
            }
            if (i > nowColumnStart && i < nowColumnStart + nowColumnSpan) {
              return <Fragment key={i} />;
            }
            return <div key={i} className="min-h-full" />;
          })}
        </div>
      </div>
    </div>
  );
}

interface DayColumnProps {
  day: DateTime;
  dayIndex: number;
  events: CalendarEventLike[];
  calendarColors: Map<string, string>;
  onEventClick?: (event: CalendarEventLike) => void;
  eventLayoutMode: EventLayoutMode;
  columnPadding: boolean;
  timedAreaHeight: number;
  /** Explicit grid placement so this column lands in the correct track (not in a gutter). */
  gridColumn: number;
  gridRow: number;
}

function DayColumn({
  day,
  dayIndex,
  events,
  calendarColors,
  onEventClick,
  eventLayoutMode,
  columnPadding,
  timedAreaHeight,
  gridColumn,
  gridRow,
}: DayColumnProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () =>
      setSize({ width: el.offsetWidth, height: el.offsetHeight });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    update();
    return () => ro.disconnect();
  }, []);

  const dayEvents = getEventsForDay(day, events);
  const { timed: timedEvents } = groupAllDayVsTimed(dayEvents);
  const dayStart = day.startOf("day");
  const dayEnd = day.endOf("day");
  const slots = computeHourGridLayout(timedEvents, dayStart, dayEnd, {
    mode: eventLayoutMode,
    columnPadding,
  });
  const sortedSlots = sortSlotsByRenderOrder(slots);
  const eventById = new Map(timedEvents.map((e) => [e.id, e]));

  return (
    <div
      ref={ref}
      data-id={`hour-grid-day-column-${dayIndex}`}
      className="relative z-10"
      style={{
        minHeight: timedAreaHeight,
        gridColumn,
        gridRow,
      }}
    >
      {sortedSlots.map((slot) => {
        const event = eventById.get(slot.eventId);
        if (!event) return null;
        return (
          <HourGridTimedBlock
            key={event.id}
            event={event}
            slot={slot}
            calendarColors={calendarColors}
            onEventClick={onEventClick}
            columnWidthPx={size.width}
            columnHeightPx={size.height}
          />
        );
      })}
    </div>
  );
}

export function HourGridLayout({
  startDate,
  endDate,
  events,
  calendarColors,
  onEventClick,
  eventLayoutMode = "column",
  gutters = false,
  columnPadding = false,
}: HourGridLayoutProps) {
  const days = getDaysInRange(startDate, endDate);
  const offsetMinutes = DateTime.now().offset;
  const timeZoneLabel = `GMT${offsetMinutes >= 0 ? "+" : "-"}${Math.abs(Math.trunc(offsetMinutes / 60)).toString().padStart(2, "0")}`;

  /** Single grid: header, all-day, and scroll body share the same column tracks so borders align exactly. */
  const gridColsTimed = gutters
    ? `60px repeat(${days.length}, minmax(0, 1fr) ${DAY_GUTTER_WIDTH_PX}px)`
    : `60px repeat(${days.length}, minmax(0, 1fr))`;

  return (
    <div
      data-id="hour-grid"
      className="box-border grid min-h-0 overflow-hidden rounded-lg bg-background"
      style={{
        gridTemplateColumns: gridColsTimed,
        gridTemplateRows: "auto auto minmax(0, 1fr)",
        height: "100%",
      }}
    >
      {/* Row 1: header — same column tracks and border logic as body (day cell + gutter cell when gutters; border-r on gutter only) */}
      <div
        data-id="hour-grid-header-time-cell"
        className="box-border border-b border-r border-border bg-muted/50 p-0"
      />
      {days.map((day, dayIndex) => (
        <Fragment key={day.toISODate() ?? ""}>
          <div
            data-id={`hour-grid-header-day-${dayIndex}`}
            className={cn(
              "box-border border-b border-border bg-muted/50 p-2 text-center text-sm font-semibold",
              !gutters && dayIndex > 0 && "border-l border-border",
            )}
            style={gutters ? { gridColumn: 2 + dayIndex * 2 } : { gridColumn: 2 + dayIndex }}
          >
            <div className="text-muted-foreground">{day.toFormat("EEE")}</div>
            <div>{day.toFormat("d")}</div>
          </div>
          {gutters && (
            <div
              data-id={`hour-grid-header-gutter-${dayIndex}`}
              className={cn(
                "box-border border-b border-border bg-muted/50",
                dayIndex < days.length - 1 && "border-r border-border",
              )}
              style={{ gridColumn: 3 + dayIndex * 2 }}
              aria-hidden
            />
          )}
        </Fragment>
      ))}

      {/* Row 2: all-day — same column tracks and border logic as body (day cell + gutter cell when gutters; border-r on gutter only) */}
      <div
        data-id="hour-grid-all-day-time-cell"
        className="box-border border-b border-r border-t border-border bg-background p-1 text-xs text-muted-foreground"
      >
        {timeZoneLabel}
      </div>
      {days.map((day, dayIndex) => {
        const dayEvents = getEventsForDay(day, events);
        const { allDay: allDayEvents } = groupAllDayVsTimed(dayEvents);
        return (
          <Fragment key={day.toISODate() ?? ""}>
            <div
              data-id={`hour-grid-all-day-day-${dayIndex}`}
              className={cn(
                "box-border min-h-[36px] border-b border-t border-border bg-background",
                !gutters && dayIndex > 0 && "border-l border-border",
              )}
              style={gutters ? { gridColumn: 2 + dayIndex * 2 } : { gridColumn: 2 + dayIndex }}
            >
              <AllDayEventBar
                events={allDayEvents}
                calendarColors={calendarColors}
                onEventClick={onEventClick}
                className="min-h-0 border-0 bg-transparent"
              />
            </div>
            {gutters && (
              <div
                data-id={`hour-grid-all-day-gutter-${dayIndex}`}
                className={cn(
                  "box-border min-h-[36px] border-b border-t border-border bg-background",
                  dayIndex < days.length - 1 && "border-r border-border",
                )}
                style={{ gridColumn: 3 + dayIndex * 2 }}
                aria-hidden
              />
            )}
          </Fragment>
        );
      })}

      {/* Row 3: scroll area spans all columns; min-w-0 so cell doesn't overflow and cause 1px column misalignment with header/all-day */}
      <ScrollArea
        data-id="hour-grid-scroll"
        className="min-h-0 min-w-0"
        style={{ gridColumn: "1 / -1", gridRow: 3 }}
        viewportClassName="[scrollbar-gutter:stable] min-w-0"
      >
        <div
          data-id="hour-grid-timed"
          className="box-border grid h-full min-h-0 min-w-0 max-w-full"
          style={{
            gridTemplateColumns: gridColsTimed,
            minHeight: TIMED_AREA_HEIGHT,
          }}
        >
          {/* Layer: horizontal grid lines (solid hour + dashed half-hour); 100% width so header/body columns align */}
          <div
            data-id="hour-grid-horizontal-lines"
            aria-hidden
            className="pointer-events-none relative z-0 col-start-2 col-end-[-1] row-start-1"
            style={{ minHeight: TIMED_AREA_HEIGHT }}
          >
            {Array.from({ length: HOURS_VISIBLE }, (_, i) => (
              <div
                key={`hour-${i}`}
                data-id={`hour-grid-hour-line-${i}`}
                className="absolute left-0 right-0 border-t border-border/50"
                style={{ top: `${((i + 1) / 24) * 100}%` }}
              />
            ))}
            {Array.from({ length: HOURS_VISIBLE }, (_, i) => (
              <div
                key={`half-${i}`}
                data-id={`hour-grid-half-hour-line-${i}`}
                className="absolute left-0 right-0 border-t border-dashed border-border/30"
                style={{ top: `${((i + 0.5) / 24) * 100}%` }}
              />
            ))}
          </div>

          {/* Layer: vertical grid lines, full-height day boundaries */}
          <VerticalGridLinesLayer
            daysLength={days.length}
            gutters={gutters}
            timedAreaHeight={TIMED_AREA_HEIGHT}
          />

          {/* Time column: labels + hour ticks; inner border line so right edge stays visible when background is set */}
          <div
            data-id="hour-grid-time-column"
            className="box-border relative z-10 col-start-1 row-start-1"
            style={{ minHeight: TIMED_AREA_HEIGHT }}
          >
            <div
              aria-hidden
              className="absolute right-0 top-0 z-10 h-full w-px bg-border"
              data-id="hour-grid-time-column-border"
            />
            {/* Hour ticks at right edge of time column, aligned with horizontal grid lines */}
            {Array.from({ length: HOURS_VISIBLE }, (_, i) => (
              <div
                key={`tick-${i}`}
                data-id={`hour-grid-time-tick-${i}`}
                className="absolute right-0 h-px w-1 border-t border-border/50"
                style={{ top: `${((i + 1) / 24) * 100}%` }}
              />
            ))}
            {LABEL_HOURS.map((i) => (
              <div
                key={i}
                data-id={`hour-grid-hour-label-${i}`}
                className="absolute right-2 -translate-y-1/2 text-right text-xs text-muted-foreground leading-none"
                style={{ top: `${(i / 24) * 100}%` }}
              >
                {i < 12 ? `${i} am` : i === 12 ? "12 pm" : `${i - 12} pm`}
              </div>
            ))}
          </div>

          {/* Day columns with timed events; explicit column placement so they land in day tracks not gutters */}
          {days.map((day, dayIndex) => (
            <Fragment key={day.toISODate() ?? ""}>
              <DayColumn
                day={day}
                dayIndex={dayIndex}
                events={events}
                calendarColors={calendarColors}
                onEventClick={onEventClick}
                eventLayoutMode={eventLayoutMode}
                columnPadding={columnPadding}
                timedAreaHeight={TIMED_AREA_HEIGHT}
                gridColumn={gutters ? 2 + dayIndex * 2 : 2 + dayIndex}
                gridRow={1}
              />
              {gutters && (
                <div
                  data-id={`hour-grid-day-gutter-${dayIndex}`}
                  className={cn(
                    "box-border relative row-start-1",
                    dayIndex < days.length - 1 && "border-r border-border",
                  )}
                  style={{
                    minHeight: TIMED_AREA_HEIGHT,
                    gridColumn: 3 + dayIndex * 2,
                    gridRow: 1,
                  }}
                  aria-hidden
                />
              )}
            </Fragment>
          ))}

          {/* Layer: current-time indicator — last so it paints on top of grid lines and day events */}
          <CurrentTimeIndicatorLayer
            days={days}
            startDate={startDate}
            endDate={endDate}
            gutters={gutters}
            timedAreaHeight={TIMED_AREA_HEIGHT}
          />
        </div>
      </ScrollArea>
    </div>
  );
}
