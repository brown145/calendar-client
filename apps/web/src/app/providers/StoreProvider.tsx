"use client";

import React, { createContext, useContext, useMemo } from "react";
import type { CalendarRepository } from "@offline-calendar/domain";
import { DexieCalendarRepository } from "@offline-calendar/data-local";

const StoreContext = createContext<CalendarRepository | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const repository = useMemo(() => new DexieCalendarRepository(), []);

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
