"use client";

import { DateTime } from "luxon";

interface CalendarWeekViewPlaceholderProps {
  selectedDate: DateTime;
}

export function CalendarWeekViewPlaceholder({
  selectedDate,
}: CalendarWeekViewPlaceholderProps) {
  const weekStart = selectedDate.startOf("week");
  const weekEnd = selectedDate.endOf("week");

  return (
    <div className="rounded-lg border border-dashed border-border bg-muted/20 p-10 text-center">
      <h2 className="text-lg font-semibold text-foreground">Week View Coming Soon</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Placeholder for week layout ({weekStart.toFormat("LLL d")} -{" "}
        {weekEnd.toFormat("LLL d, yyyy")}).
      </p>
    </div>
  );
}
