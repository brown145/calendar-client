"use client";

import { useStore } from "@/app/providers/StoreProvider";
import type { CalDAVCalendar } from "@offline-calendar/domain";
import { useEffect, useState } from "react";

export function useCalendars() {
  const repository = useStore();
  const [calendars, setCalendars] = useState<CalDAVCalendar[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Initial load
    repository.getAllCalendars().then((calendars) => {
      setCalendars(calendars);
      setIsLoading(false);
    });

    // Subscribe to calendar changes
    const unsubscribe = repository.subscribeToCalendars((calendars) => {
      setCalendars(calendars);
      setIsLoading(false);
    });

    return () => {
      unsubscribe();
    };
  }, [repository]);

  return { data: calendars, isLoading };
}

