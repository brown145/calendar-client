"use client";

import type { DateTime } from "luxon";
import { YearGridLayout } from "@/features/calendar/components/layouts/YearGrid";
import type { CalendarEventLike } from "@/features/calendar/components/events";

export interface YearGridViewProps {
  year: number;
  events: CalendarEventLike[];
  selectedDate: DateTime;
  onMonthClick?: (month: DateTime) => void;
}

export function YearGridView({
  year,
  events,
  selectedDate,
  onMonthClick,
}: YearGridViewProps) {
  return (
    <YearGridLayout
      year={year}
      events={events}
      selectedDate={selectedDate}
      onMonthClick={onMonthClick}
    />
  );
}
