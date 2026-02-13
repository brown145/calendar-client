"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { CalendarRepository } from "@offline-calendar/domain";
import { DexieCalendarRepository, openDatabase } from "@offline-calendar/data-local";

const StoreContext = createContext<CalendarRepository | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [repository, setRepository] = useState<CalendarRepository | null>(null);

  useEffect(() => {
    openDatabase()
      .then(() => setRepository(new DexieCalendarRepository()))
      .catch((err) => {
        console.error(">> StoreProvider :: useEffect :: openDatabase failed", err);
      });
  }, []);

  if (repository === null) {
    return null;
  }

  return (
    <StoreContext.Provider value={repository}>{children}</StoreContext.Provider>
  );
}

export function useStore(): CalendarRepository {
  const store = useContext(StoreContext);
  if (!store) {
    throw new Error("useStore must be used within StoreProvider");
  }
  return store;
}
