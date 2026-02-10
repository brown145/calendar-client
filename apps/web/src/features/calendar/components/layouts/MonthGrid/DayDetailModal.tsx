"use client";

import { DateTime } from "luxon";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DayGridEventChip } from "@/features/calendar/components/events";
import type { CalendarEventLike } from "@/features/calendar/components/events";

export interface DayDetailModalProps {
  date: DateTime | null;
  events: CalendarEventLike[];
  calendarColors: Map<string, string>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEventClick?: (event: CalendarEventLike) => void;
}

export function DayDetailModal({
  date,
  events,
  calendarColors,
  open,
  onOpenChange,
  onEventClick,
}: DayDetailModalProps) {
  if (!date) return null;

  const dayStart = date.startOf("day");
  const dayEnd = date.endOf("day");
  const dayEvents = events.filter((event) => {
    const eventStart = DateTime.fromISO(event.start);
    const eventEnd = DateTime.fromISO(event.end);
    return (
      (eventStart >= dayStart && eventStart <= dayEnd) ||
      (eventEnd >= dayStart && eventEnd <= dayEnd) ||
      (eventStart <= dayStart && eventEnd >= dayEnd)
    );
  });

  const allDayEvents = dayEvents.filter((e) => e.allDay);
  const timedEvents = dayEvents.filter((e) => !e.allDay);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="uppercase text-muted-foreground">
              {date.toFormat("EEE")}
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
              aria-hidden
            >
              {date.day}
            </span>
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          {allDayEvents.map((event) => (
            <DayGridEventChip
              key={event.id}
              event={event}
              circleVariant="filled"
              backgroundVariant="transparent"
              color={event.calendarId ? calendarColors.get(event.calendarId) : undefined}
              onClick={() => onEventClick?.(event)}
            />
          ))}
          {timedEvents.map((event) => (
            <DayGridEventChip
              key={event.id}
              event={event}
              circleVariant="filled"
              backgroundVariant="transparent"
              color={event.calendarId ? calendarColors.get(event.calendarId) : undefined}
              onClick={() => onEventClick?.(event)}
            />
          ))}
          {dayEvents.length === 0 && (
            <p className="text-sm text-muted-foreground">No events</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
