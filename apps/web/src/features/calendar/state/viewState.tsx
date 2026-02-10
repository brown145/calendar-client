"use client";

import { getLogger } from "@offline-calendar/shared";
import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import { DateTime } from "luxon";
import { useParams, useRouter, usePathname } from "next/navigation";

const logger = getLogger().child({ feature: "calendar", component: "ViewStateProvider" });

export type ViewMode =
  | "year"
  | "month"
  | "week"
  | "4-day"
  | "day"
  | "schedule";

// URL state (in path params)
export interface URLState {
  selectedDate: DateTime;
  viewMode: ViewMode;
}

// Component state (not in URL)
export interface ComponentState {
  selectedCalendars: string[];
  selection: string | null; // Selected event ID
  openEditorEventId: string | null; // Event being edited
}

// Combined state for convenience
export interface ViewState extends URLState, ComponentState {}

interface ViewStateContextValue {
  state: ViewState;
  setSelectedDate: (date: DateTime) => void;
  setViewMode: (mode: ViewMode) => void;
  setSelectedCalendars: (calendarIds: string[]) => void;
  setSelection: (eventId: string | null) => void;
  setOpenEditorEventId: (eventId: string | null) => void;
}

const ViewStateContext = createContext<ViewStateContextValue | null>(null);

export function ViewStateProvider({ children }: { children: ReactNode }) {
  const params = useParams();
  const router = useRouter();
  const pathname = usePathname();

  // Parse URL params
  const viewParam = params.view as string;
  const dateParam = params.date as string;

  const parseViewMode = (view: string): ViewMode => {
    const valid: ViewMode[] = [
      "year",
      "month",
      "week",
      "4-day",
      "day",
      "schedule",
    ];
    return valid.includes(view as ViewMode) ? (view as ViewMode) : "month";
  };

  // Initialize URL state from path params
  const [urlState, setUrlState] = useState<URLState>(() => {
    const viewMode = parseViewMode(viewParam);

    const selectedDate = dateParam
      ? DateTime.fromISO(dateParam)
      : DateTime.now();

    return {
      selectedDate: selectedDate.isValid ? selectedDate : DateTime.now(),
      viewMode,
    };
  });

  // Load selectedCalendars from sessionStorage on init
  const loadSelectedCalendarsFromStorage = (): string[] => {
    if (typeof window === "undefined") return [];
    try {
      const stored = sessionStorage.getItem("selectedCalendars");
      if (stored) {
        const parsed = JSON.parse(stored);
        return Array.isArray(parsed) ? parsed : [];
      }
    } catch (error) {
      logger.error("Error loading selected calendars from storage", { error });
    }
    return [];
  };

  // Component state (not in URL)
  const [componentState, setComponentState] = useState<ComponentState>(() => ({
    selectedCalendars: loadSelectedCalendarsFromStorage(),
    selection: null,
    openEditorEventId: null,
  }));

  // Sync URL state when path params change
  useEffect(() => {
    const viewMode = parseViewMode(viewParam);

    const selectedDate = dateParam
      ? DateTime.fromISO(dateParam)
      : DateTime.now();

    if (selectedDate.isValid) {
      setUrlState({
        selectedDate,
        viewMode,
      });
    }
  }, [viewParam, dateParam]);

  // Navigate when URL state changes
  const navigateToRoute = useCallback((date: DateTime, mode: ViewMode) => {
    const dateStr = date.toISODate() ?? "";
    const newPath = `/${mode}/${dateStr}`;
    if (pathname !== newPath) {
      router.push(newPath);
    }
  }, [pathname, router]);

  const setSelectedDate = useCallback((date: DateTime) => {
    navigateToRoute(date, urlState.viewMode);
  }, [navigateToRoute, urlState.viewMode]);

  const setViewMode = useCallback((mode: ViewMode) => {
    navigateToRoute(urlState.selectedDate, mode);
  }, [navigateToRoute, urlState.selectedDate]);

  const setSelectedCalendars = useCallback((calendarIds: string[]) => {
    setComponentState((prev) => ({ ...prev, selectedCalendars: calendarIds }));
    // Persist to sessionStorage
    try {
      if (typeof window !== "undefined") {
        sessionStorage.setItem("selectedCalendars", JSON.stringify(calendarIds));
      }
    } catch (error) {
      logger.error("Error saving selected calendars to sessionStorage", { error });
    }
  }, []);

  const setSelection = useCallback((eventId: string | null) => {
    setComponentState((prev) => ({ ...prev, selection: eventId }));
  }, []);

  const setOpenEditorEventId = useCallback((eventId: string | null) => {
    setComponentState((prev) => ({ ...prev, openEditorEventId: eventId }));
  }, []);

  const value: ViewStateContextValue = {
    state: {
      ...urlState,
      ...componentState,
    },
    setSelectedDate,
    setViewMode,
    setSelectedCalendars,
    setSelection,
    setOpenEditorEventId,
  };

  return (
    <ViewStateContext.Provider value={value}>
      {children}
    </ViewStateContext.Provider>
  );
}

export function useViewState(): ViewStateContextValue {
  const context = useContext(ViewStateContext);
  if (!context) {
    throw new Error("useViewState must be used within ViewStateProvider");
  }
  return context;
}
