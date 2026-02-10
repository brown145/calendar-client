"use client";

import type { DateTime } from "luxon";
import { EventListLayout } from "@/features/calendar/components/layouts/EventList";
import type { CalendarEventLike } from "@/features/calendar/components/events";

export interface EventListViewProps {
  startDate: DateTime;
  endDate: DateTime;
  events: CalendarEventLike[];
  calendarColors: Map<string, string>;
  onEventClick?: (event: CalendarEventLike) => void;
}

export function EventListView({
  startDate,
  endDate,
  events,
  calendarColors,
  onEventClick,
}: EventListViewProps) {
  return (
    <EventListLayout
      startDate={startDate}
      endDate={endDate}
      events={events}
      calendarColors={calendarColors}
      onEventClick={onEventClick}
    />
  );
}
