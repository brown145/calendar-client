"use client";

import { EventEditorModal } from "@/features/calendar/components/EventEditorModal";
import type { CalendarEventLike } from "@/features/calendar/components/events";
import { useCalendarColors } from "@/features/calendar/hooks/useCalendarColors";
import { useCalendars } from "@/features/calendar/hooks/useCalendars";
import { useEventsRange } from "@/features/calendar/hooks/useEventsRange";
import { useViewState } from "@/features/calendar/state/viewState";
import { getRangeForViewMode } from "@/features/calendar/utils/date";
import { useCallback, useMemo, useState } from "react";
import { DaysGridView } from "./DaysGridView";
import { EventListView } from "./EventListView";
import { MonthGridView } from "./MonthGridView";
import { YearGridView } from "./YearGridView";

export function CalendarView() {
  const { state } = useViewState();
  const { data: calendars = [] } = useCalendars();
  const calendarColors = useCalendarColors(calendars);

  const { start: startDate, end: endDate } = useMemo(
    () => getRangeForViewMode(state.viewMode, state.selectedDate),
    [state.viewMode, state.selectedDate],
  );

  const { data: events = [], isLoading } = useEventsRange(startDate, endDate);

  const filteredEvents = useMemo(() => {
    if (state.selectedCalendars.length === 0) {
      return [];
    }
    return events.filter((event) =>
      state.selectedCalendars.includes(event.calendarId),
    ) as CalendarEventLike[];
  }, [events, state.selectedCalendars]);

  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  const handleEventClick = useCallback((event: CalendarEventLike) => {
    setSelectedEventId(event.id);
  }, []);

  const handleDateClick = useCallback(() => {
    // Reserved for click-to-create interactions.
  }, []);

  const displayEvents = isLoading ? [] : filteredEvents;

  const selectedEvent = selectedEventId
    ? filteredEvents.find((event) => event.id === selectedEventId)
    : null;
  const selectedEventCalendarUrl =
    selectedEvent?.calendarId ?? calendars[0]?.url ?? "";

  return (
    <>
      {state.viewMode === "year" && (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <YearGridView
            year={state.selectedDate.year}
            events={displayEvents}
            selectedDate={state.selectedDate}
            calendarColors={calendarColors}
            onEventClick={handleEventClick}
          />
        </div>
      )}
      {state.viewMode === "month" && (
        <div
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
          data-id="calendar-month-view"
        >
          <MonthGridView
            startDate={startDate}
            endDate={endDate}
            events={displayEvents}
            calendarColors={calendarColors}
            currentMonth={state.selectedDate}
            onEventClick={handleEventClick}
            onDateClick={handleDateClick}
          />
        </div>
      )}
      {(state.viewMode === "week" ||
        state.viewMode === "4-day" ||
        state.viewMode === "day") && (
        <div
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
          data-id="calendar-hour-view"
        >
          <DaysGridView
            startDate={startDate}
            endDate={endDate}
            events={displayEvents}
            calendarColors={calendarColors}
            onEventClick={handleEventClick}
            eventLayoutMode="columnOverlap"
            gutters={true}
          />
        </div>
      )}
      {state.viewMode === "schedule" && (
        <div
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
          data-id="calendar-event-list-view"
        >
          <EventListView
            startDate={startDate}
            endDate={endDate}
            events={displayEvents}
            calendarColors={calendarColors}
            onEventClick={handleEventClick}
          />
        </div>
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
