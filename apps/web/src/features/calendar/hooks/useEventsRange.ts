"use client";

import { DateTime } from "luxon";
import { useEffect, useRef, useState } from "react";
import { useStore } from "@/app/providers/StoreProvider";
import type { Component } from "@offline-calendar/domain";
import { veventsToUIEvents, type UIEvent } from "../utils/icalAdapter";
import { getDatabase } from "@offline-calendar/data-local";

async function loadEventsInRange(
  vevents: Component[],
): Promise<UIEvent[]> {
  const db = getDatabase();
  const allEvents = await db.events.toArray();
  const calendarUrlMap = new Map<string, string>();
  for (const record of allEvents) {
    calendarUrlMap.set(record.uid, record.calendarUrl);
  }
  return veventsToUIEvents(vevents, calendarUrlMap);
}

export function useEventsRange(start: DateTime, end: DateTime) {
  const repository = useStore();
  const [events, setEvents] = useState<UIEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const rangeIdRef = useRef<string>("");
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    const rangeId = `${start.toISO()}-${end.toISO()}`;
    rangeIdRef.current = rangeId;

    const apply = (uiEvents: UIEvent[]) => {
      if (!isMountedRef.current || rangeIdRef.current !== rangeId) return;
      setEvents(uiEvents);
      setIsLoading(false);
    };

    repository.getEventsInRange(start, end).then((vevents: Component[]) => {
      loadEventsInRange(vevents).then(apply);
    });

    const unsubscribe = repository.subscribeToEventsInRange(
      start,
      end,
      (vevents: Component[]) => {
        loadEventsInRange(vevents).then(apply);
      },
    );

    return () => {
      isMountedRef.current = false;
      unsubscribe();
    };
  }, [repository, start, end]);

  return { data: events, isLoading };
}
