"use client";

import { useStore } from "@/app/providers/StoreProvider";
import type { CalDAVCalendar } from "@offline-calendar/domain";
import { useEffect, useState } from "react";

let cachedCalendars: CalDAVCalendar[] | null = null;

export function useCalendars() {
  const repository = useStore();
  const [calendars, setCalendars] = useState<CalDAVCalendar[]>(
    () => cachedCalendars ?? [],
  );
  const [isLoading, setIsLoading] = useState(() => cachedCalendars === null);

  useEffect(() => {
    const apply = (next: CalDAVCalendar[]) => {
      cachedCalendars = next;
      setCalendars(next);
      setIsLoading(false);
    };

    repository.getAllCalendars().then(apply);

    const unsubscribe = repository.subscribeToCalendars(apply);

    return () => {
      unsubscribe();
    };
  }, [repository]);

  return { data: calendars, isLoading };
}

