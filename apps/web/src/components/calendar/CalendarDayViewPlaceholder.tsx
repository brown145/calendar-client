"use client";

import { DateTime } from "luxon";

interface CalendarDayViewPlaceholderProps {
  selectedDate: DateTime;
}

export function CalendarDayViewPlaceholder({
  selectedDate,
}: CalendarDayViewPlaceholderProps) {
  return (
    <div className="rounded-lg border border-dashed border-border bg-muted/20 p-10 text-center">
      <h2 className="text-lg font-semibold text-foreground">Day View Coming Soon</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Placeholder for {selectedDate.toLocaleString(DateTime.DATE_HUGE)}.
      </p>
    </div>
  );
}
