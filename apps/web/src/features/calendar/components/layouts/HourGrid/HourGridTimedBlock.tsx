"use client";

import { HourGridEventBlock } from "@/features/calendar/components/events";
import type { CalendarEventLike } from "@/features/calendar/components/events";
import type { HourGridSlot } from "@/features/calendar/utils/events";

interface HourGridTimedBlockProps {
  event: CalendarEventLike;
  slot: HourGridSlot;
  calendarColors: Map<string, string>;
  onEventClick?: (event: CalendarEventLike) => void;
}

export function HourGridTimedBlock({
  event,
  slot,
  calendarColors,
  onEventClick,
}: HourGridTimedBlockProps) {
  const color = event.calendarId
    ? calendarColors.get(event.calendarId)
    : undefined;
  return (
    <HourGridEventBlock
      event={event}
      slot={slot}
      color={color}
      onClick={() => onEventClick?.(event)}
    />
  );
}
