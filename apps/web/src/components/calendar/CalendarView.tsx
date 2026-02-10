"use client";

import type { EventLike } from "@offline-calendar/ui";
import { useCallback, useMemo, useState } from "react";
import { useCalendarColors } from "@/features/calendar/hooks/useCalendarColors";
import { useCalendars } from "@/features/calendar/hooks/useCalendars";
import { useEventsRange } from "@/features/calendar/hooks/useEventsRange";
import { useViewState } from "@/features/calendar/state/viewState";
import { EventEditorModal } from "@/features/calendar/components/EventEditorModal";
import { CalendarDayViewPlaceholder } from "./CalendarDayViewPlaceholder";
import { CalendarMonthView } from "./CalendarMonthView";
import { CalendarWeekViewPlaceholder } from "./CalendarWeekViewPlaceholder";

export function CalendarView() {
  const { state } = useViewState();
  const { data: calendars = [] } = useCalendars();
  const calendarColors = useCalendarColors(calendars);

  const startDate = useMemo(() => {
    const baseDate = state.selectedDate;
    switch (state.viewMode) {
      case "month":
        return baseDate.startOf("month").startOf("week");
      case "week":
        return baseDate.startOf("week");
      case "day":
        return baseDate.startOf("day");
    }
  }, [state.viewMode, state.selectedDate]);

  const endDate = useMemo(() => {
    const baseDate = state.selectedDate;
    switch (state.viewMode) {
      case "month":
        return baseDate.endOf("month").endOf("week");
      case "week":
        return baseDate.endOf("week");
      case "day":
        return baseDate.endOf("day");
    }
  }, [state.viewMode, state.selectedDate]);

  const { data: events = [], isLoading } = useEventsRange(startDate, endDate);

  const filteredEvents = useMemo(() => {
    if (state.selectedCalendars.length === 0) {
      return [];
    }
    return events.filter((event) =>
      state.selectedCalendars.includes(event.calendarId),
    );
  }, [events, state.selectedCalendars]);

  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  const handleEventClick = useCallback((event: EventLike) => {
    setSelectedEventId(event.id);
  }, []);

  const handleDateClick = useCallback(() => {
    // Reserved for click-to-create interactions.
  }, []);
  const monthEvents = state.viewMode === "month" && isLoading ? [] : filteredEvents;

  const selectedEvent = selectedEventId
    ? filteredEvents.find((event) => event.id === selectedEventId)
    : null;
  const selectedEventCalendarUrl =
    selectedEvent?.calendarId || calendars[0]?.url || "";

  return (
    <>
      {state.viewMode === "month" && (
        <CalendarMonthView
          startDate={startDate}
          endDate={endDate}
          events={monthEvents}
          calendarColors={calendarColors}
          currentMonth={state.selectedDate}
          onEventClick={handleEventClick}
          onDateClick={handleDateClick}
        />
      )}
      {state.viewMode === "week" && (
        <CalendarWeekViewPlaceholder selectedDate={state.selectedDate} />
      )}
      {state.viewMode === "day" && (
        <CalendarDayViewPlaceholder selectedDate={state.selectedDate} />
      )}
      {selectedEventId && (
        <EventEditorModal
          eventId={selectedEventId}
          calendarUrl={selectedEventCalendarUrl}
          onClose={() => setSelectedEventId(null)}
        />
      )}
    </>
  );
}
