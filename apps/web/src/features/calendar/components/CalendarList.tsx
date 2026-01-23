"use client";

import { useEffect } from "react";
import { useCalendarColors } from "../hooks/useCalendarColors";
import { useCalendars } from "../hooks/useCalendars";
import { useViewState } from "../state/viewState";

export function CalendarList() {
  const { data: calendars = [], isLoading } = useCalendars();
  const { state, setSelectedCalendars } = useViewState();
  // Assign colors to all calendars for stable color assignment
  const calendarColors = useCalendarColors(calendars);

  // Initialize selectedCalendars with all calendars when first loaded (default to all visible)
  // Also filter out any invalid calendar URLs that no longer exist
  useEffect(() => {
    if (!isLoading && calendars.length > 0) {
      const validCalendarUrls = calendars.map((c) => c.url);
      
      // If no calendars are selected, initialize all to visible
      if (state.selectedCalendars.length === 0) {
        setSelectedCalendars(validCalendarUrls);
      } else {
        // Filter out any selected calendar URLs that no longer exist
        const validSelectedCalendars = state.selectedCalendars.filter((url) =>
          validCalendarUrls.includes(url)
        );
        if (validSelectedCalendars.length !== state.selectedCalendars.length) {
          setSelectedCalendars(validSelectedCalendars);
        }
      }
    }
  }, [isLoading, calendars, state.selectedCalendars, setSelectedCalendars]);


  const handleToggleCalendar = (calendarUrl: string) => {
    if (state.selectedCalendars.includes(calendarUrl)) {
      setSelectedCalendars(
        state.selectedCalendars.filter((url) => url !== calendarUrl)
      );
    } else {
      setSelectedCalendars([...state.selectedCalendars, calendarUrl]);
    }
  };

  if (isLoading) {
    return <div className="p-4">Loading calendars...</div>;
  }

  return (
    <div className="p-4 border-r border-gray-200">
      <h2 className="text-lg font-semibold mb-4">Calendars</h2>
      <div className="space-y-2">
        {calendars.length === 0 ? (
          <div className="text-sm text-gray-500">No calendars found</div>
        ) : (
          calendars.map((calendar) => (
            <label
              key={calendar.url}
              className="flex items-center space-x-2 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={state.selectedCalendars.includes(calendar.url)}
                onChange={() => handleToggleCalendar(calendar.url)}
                className="rounded"
              />
              <span
                className="w-4 h-4 rounded inline-block mr-2"
                style={{
                  backgroundColor: calendarColors.get(calendar.url) || "#3b82f6",
                }}
              />
              <span>{calendar.displayName}</span>
            </label>
          ))
        )}
      </div>
    </div>
  );
}
