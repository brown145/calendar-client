"use client";

import { CalendarGrid as UICalendarGrid } from "@offline-calendar/ui";
import { useCallback, useMemo, useState } from "react";
import { useCalendarColors } from "../hooks/useCalendarColors";
import { useCalendars } from "../hooks/useCalendars";
import { useEventsRange } from "../hooks/useEventsRange";
import { useViewState } from "../state/viewState";
import { EventEditorModal } from "./EventEditorModal";

export function CalendarGrid() {
  const { state } = useViewState();
  const { data: calendars = [] } = useCalendars();
  // Assign colors to all calendars for stable color assignment
  const calendarColors = useCalendarColors(calendars);
  
  // Calculate date range based on view mode - memoized to prevent infinite loops
  // Use serialized date in dependencies to avoid issues with new DateTime object references
  const selectedDateKey = state.selectedDate.toISODate() ?? "";
  const startDate = useMemo(() => {
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const baseDate = state.selectedDate;
    switch (state.viewMode) {
      case "month":
        return baseDate.startOf("month").startOf("week");
      case "week":
        return baseDate.startOf("week");
      case "day":
        return baseDate.startOf("day");
    }
  }, [state.viewMode, selectedDateKey]);

  const endDate = useMemo(() => {
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const baseDate = state.selectedDate;
    switch (state.viewMode) {
      case "month":
        return baseDate.endOf("month").endOf("week");
      case "week":
        return baseDate.endOf("week");
      case "day":
        return baseDate.endOf("day");
    }
  }, [state.viewMode, selectedDateKey]);

  const { data: events = [], isLoading } = useEventsRange(startDate, endDate);

  // Filter events by selected calendars - only show events from visible calendars
  // state.selectedCalendars contains calendar URLs
  const filteredEvents = useMemo(() => {
    if (state.selectedCalendars.length === 0) {
      return [];
    }
    return events.filter((event) => state.selectedCalendars.includes(event.calendarId));
  }, [events, state.selectedCalendars]);

  // State to track selected event for modal
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  // Memoize callbacks to prevent unnecessary re-renders
  // Must be called before any conditional returns to follow Rules of Hooks
  const handleEventClick = useCallback((event: any) => {
    setSelectedEventId(event.id);
  }, []);

  const handleDateClick = useCallback(() => {
    // Date click handler - can be extended later
  }, []);

  if (isLoading) {
    return <div className="p-8 text-center">Loading calendar...</div>;
  }

  // Find the calendar URL for the selected event
  const selectedEvent = selectedEventId ? filteredEvents.find(e => e.id === selectedEventId) : null;
  const selectedEventCalendarUrl = selectedEvent?.calendarId || calendars[0]?.url || "";

  return (
    <>
      <UICalendarGrid
        startDate={startDate}
        endDate={endDate}
        events={filteredEvents}
        viewMode={state.viewMode}
        calendarColors={calendarColors}
        currentMonth={state.selectedDate}
        onEventClick={handleEventClick}
        onDateClick={handleDateClick}
      />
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
