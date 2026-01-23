"use client";

import { DateTime } from "luxon";
import { useEffect, useState } from "react";
import { useStore } from "@/app/providers/StoreProvider";
import type { Component } from "@offline-calendar/domain";
import { veventsToUIEvents, type UIEvent } from "../utils/icalAdapter";
import { getDatabase } from "@offline-calendar/data-local";

export function useEventsRange(start: DateTime, end: DateTime) {
  const repository = useStore();
  const [events, setEvents] = useState<UIEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Initial load
    repository.getEventsInRange(start, end).then(async (vevents: Component[]) => {
      // Build calendar URL map from database
      const db = getDatabase();
      const allEvents = await db.events.toArray();
      const calendarUrlMap = new Map<string, string>();
      for (const record of allEvents) {
        calendarUrlMap.set(record.uid, record.calendarUrl);
      }
      
      const uiEvents = veventsToUIEvents(vevents, calendarUrlMap);
      setEvents(uiEvents);
      setIsLoading(false);
    });

    // Subscribe to event changes
    const unsubscribe = repository.subscribeToEventsInRange(
      start,
      end,
      async (vevents: Component[]) => {
        // Build calendar URL map from database
        const db = getDatabase();
        const allEvents = await db.events.toArray();
        const calendarUrlMap = new Map<string, string>();
        for (const record of allEvents) {
          calendarUrlMap.set(record.uid, record.calendarUrl);
        }
        
        const uiEvents = veventsToUIEvents(vevents, calendarUrlMap);
        setEvents(uiEvents);
        setIsLoading(false);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [repository, start, end]);

  return { data: events, isLoading };
}
