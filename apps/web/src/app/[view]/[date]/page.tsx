"use client";

import { CalendarGrid } from "@/features/calendar/components/CalendarGrid";
import { CalendarList } from "@/features/calendar/components/CalendarList";
import { EventEditorModal } from "@/features/calendar/components/EventEditorModal";
import { useCalendars } from "@/features/calendar/hooks/useCalendars";
import { useClearLocal } from "@/features/calendar/hooks/useClearLocal";
import { useForceSync } from "@/features/calendar/hooks/useForceSync";
import { ViewStateProvider, useViewState } from "@/features/calendar/state/viewState";
import { DateTime } from "luxon";
import { Suspense, useState } from "react";

function CalendarPage() {
  const { state, setSelectedDate, setViewMode, setOpenEditorEventId } =
    useViewState();
  const { data: calendars = [] } = useCalendars();
  const forceSync = useForceSync();
  const clearLocal = useClearLocal();
  const [showNewEventModal, setShowNewEventModal] = useState(false);

  const defaultCalendarUrl = calendars[0]?.url || "";

  // Navigation helpers
  const navigateDate = (direction: "prev" | "next") => {
    const increment = direction === "next" ? 1 : -1;
    let newDate: DateTime;

    switch (state.viewMode) {
      case "month":
        newDate = state.selectedDate.plus({ months: increment });
        break;
      case "week":
        newDate = state.selectedDate.plus({ weeks: increment });
        break;
      case "day":
        newDate = state.selectedDate.plus({ days: increment });
        break;
    }

    setSelectedDate(newDate);
  };

  // Format current date range for display
  const getDateRangeLabel = () => {
    switch (state.viewMode) {
      case "month":
        return state.selectedDate.toLocaleString({ month: "long", year: "numeric" });
      case "week": {
        const weekStart = state.selectedDate.startOf("week");
        const weekEnd = state.selectedDate.endOf("week");
        if (weekStart.month === weekEnd.month) {
          return `${weekStart.toLocaleString({ month: "long", day: "numeric" })} - ${weekEnd.toLocaleString({ day: "numeric", year: "numeric" })}`;
        }
        return `${weekStart.toLocaleString({ month: "short", day: "numeric" })} - ${weekEnd.toLocaleString({ month: "short", day: "numeric", year: "numeric" })}`;
      }
      case "day":
        return state.selectedDate.toLocaleString({ weekday: "long", month: "long", day: "numeric", year: "numeric" });
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Offline Calendar</h1>
          <div className="flex items-center space-x-4">
            <button
              onClick={forceSync}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              Sync Now
            </button>
            <button
              onClick={clearLocal}
              className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
            >
              Clear Local
            </button>
            <button
              onClick={() => setShowNewEventModal(true)}
              className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
            >
              New Event
            </button>
          </div>
        </div>
        <div className="mt-4 flex items-center space-x-4">
          <select
            value={state.viewMode}
            onChange={(e) => setViewMode(e.target.value as "month" | "week" | "day")}
            className="px-3 py-2 border border-gray-300 rounded-md"
          >
            <option value="month">Month</option>
            <option value="week">Week</option>
            <option value="day">Day</option>
          </select>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => navigateDate("prev")}
              className="px-3 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
              aria-label="Previous"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
            </button>
            <button
              onClick={() => navigateDate("next")}
              className="px-3 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
              aria-label="Next"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </button>
          </div>
          <div className="flex-1 text-center font-semibold text-lg">
            {getDateRangeLabel()}
          </div>
          <button
            onClick={() => setSelectedDate(DateTime.now())}
            className="px-3 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
          >
            Today
          </button>
        </div>
      </header>

      <div className="flex">
        <CalendarList />
        <main className="flex-1 p-6">
          <CalendarGrid />
        </main>
      </div>

      {showNewEventModal && (
        <EventEditorModal
          calendarUrl={defaultCalendarUrl}
          startDate={state.selectedDate}
          onClose={() => setShowNewEventModal(false)}
        />
      )}

      {state.openEditorEventId && (
        <EventEditorModal
          vevent={null} // TODO: Load event by ID
          calendarUrl={defaultCalendarUrl}
          onClose={() => setOpenEditorEventId(null)}
        />
      )}
    </div>
  );
}

export default function CalendarViewPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gray-50 flex items-center justify-center">Loading...</div>}>
      <ViewStateProvider>
        <CalendarPage />
      </ViewStateProvider>
    </Suspense>
  );
}
