"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useEffect, type CSSProperties } from "react";
import { useCalendarColors } from "../hooks/useCalendarColors";
import { useCalendars } from "../hooks/useCalendars";
import { useViewState } from "../state/viewState";

interface CalendarListProps {
  className?: string;
}

export function CalendarList({ className }: CalendarListProps) {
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
    return (
      <div className={cn("space-y-1 p-1", className)}>
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="flex items-center gap-2 rounded-md px-2 py-1.5">
            <Skeleton className="h-4 w-4 shrink-0 rounded-sm" />
            <Skeleton className="h-4 w-32" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={cn("space-y-1", className)}>
      {calendars.length === 0 ? (
        <div className="p-2 text-sm text-muted-foreground">No calendars found</div>
      ) : (
        calendars.map((calendar) => (
          <label
            key={calendar.url}
            className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-sidebar-accent hover:text-sidebar-accent-foreground group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
          >
            <Checkbox
              checked={state.selectedCalendars.includes(calendar.url)}
              onCheckedChange={() => handleToggleCalendar(calendar.url)}
              className="group-data-[collapsible=icon]:hidden data-[state=checked]:bg-[var(--calendar-color)] data-[state=checked]:border-[var(--calendar-color)] data-[state=checked]:text-white"
              style={
                {
                  borderColor: calendarColors.get(calendar.url) || "var(--primary)",
                  "--calendar-color": calendarColors.get(calendar.url) || "var(--primary)",
                } as CSSProperties
              }
            />
            <span className="truncate group-data-[collapsible=icon]:hidden">{calendar.displayName}</span>
          </label>
        ))
      )}
    </div>
  );
}
