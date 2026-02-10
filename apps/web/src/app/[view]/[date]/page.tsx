"use client";

import { CalendarView } from "@/components/calendar/CalendarView";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Calendar as MiniCalendar } from "@/components/ui/calendar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { CalendarList } from "@/features/calendar/components/CalendarList";
import { EventEditorModal } from "@/features/calendar/components/EventEditorModal";
import { useCalendars } from "@/features/calendar/hooks/useCalendars";
import { useClearLocal } from "@/features/calendar/hooks/useClearLocal";
import { useForceSync } from "@/features/calendar/hooks/useForceSync";
import {
  ViewStateProvider,
  useViewState,
} from "@/features/calendar/state/viewState";
import { cn } from "@/lib/utils";
import {
  ChevronLeft,
  ChevronRight,
  LogOut,
  Plus,
  RefreshCw,
  Settings,
  Trash2,
} from "lucide-react";
import { DateTime } from "luxon";
import { Suspense, useEffect, useRef, useState } from "react";

function CalendarPage() {
  const { state, setSelectedDate, setViewMode, setOpenEditorEventId } =
    useViewState();
  const { data: calendars = [], isLoading: isCalendarsLoading } =
    useCalendars();
  const forceSync = useForceSync();
  const clearLocal = useClearLocal();
  const [showNewEventModal, setShowNewEventModal] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("dark");
  const [showUserMenu, setShowUserMenu] = useState(false);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  const defaultCalendarUrl = calendars[0]?.url || "";

  useEffect(() => {
    const storedTheme = window.localStorage.getItem("theme");
    const initialTheme =
      storedTheme === "dark" || storedTheme === "light" ? storedTheme : "dark";

    document.documentElement.classList.toggle("dark", initialTheme === "dark");
    setTheme(initialTheme);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!userMenuRef.current) {
        return;
      }

      if (!userMenuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const setAppTheme = (nextTheme: "light" | "dark") => {
    setTheme(nextTheme);
    document.documentElement.classList.toggle("dark", nextTheme === "dark");
    window.localStorage.setItem("theme", nextTheme);
  };

  // Navigation helpers
  const navigateDate = (direction: "prev" | "next") => {
    const increment = direction === "next" ? 1 : -1;
    let newDate: DateTime;

    switch (state.viewMode) {
      case "month":
        newDate = state.selectedDate.plus({ months: increment });
        break;
      case "week":
        newDate = state.selectedDate.plus({ weeks: increment });
        break;
      case "day":
        newDate = state.selectedDate.plus({ days: increment });
        break;
    }

    setSelectedDate(newDate);
  };

  // Format current date range for display
  const getDateRangeLabel = () => {
    switch (state.viewMode) {
      case "month":
        return state.selectedDate.toLocaleString({
          month: "long",
          year: "numeric",
        });
      case "week": {
        const weekStart = state.selectedDate.startOf("week");
        const weekEnd = state.selectedDate.endOf("week");
        if (weekStart.month === weekEnd.month) {
          return `${weekStart.toLocaleString({ month: "long", day: "numeric" })} - ${weekEnd.toLocaleString({ day: "numeric", year: "numeric" })}`;
        }
        return `${weekStart.toLocaleString({ month: "short", day: "numeric" })} - ${weekEnd.toLocaleString({ month: "short", day: "numeric", year: "numeric" })}`;
      }
      case "day":
        return state.selectedDate.toLocaleString({
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
        });
    }
  };

  return (
    <>
      <SidebarProvider>
        <Sidebar
          variant="inset"
          collapsible="icon"
          data-calendar-loading={isCalendarsLoading ? "true" : "false"}
        >
          <SidebarHeader className="group-data-[collapsible=icon]:items-center">
            <div className="flex h-9 items-center px-2 py-0.5 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
              <div className="text-2xl font-semibold tracking-tight group-data-[collapsible=icon]:hidden">
                Calendar
              </div>
              <SidebarTrigger className="ml-auto h-9 w-9 shrink-0 rounded-md bg-sidebar-accent text-sidebar-foreground shadow-sm hover:bg-sidebar-accent/80 hover:text-sidebar-foreground group-data-[collapsible=icon]:ml-0 group-data-[collapsible=icon]:mx-auto" />
            </div>
            <Button
              onClick={() => setShowNewEventModal(true)}
              className="mx-2 h-10 gap-2 font-bold group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:h-9 group-data-[collapsible=icon]:w-9 group-data-[collapsible=icon]:p-0"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span className="group-data-[collapsible=icon]:hidden">
                New Event
              </span>
            </Button>
            <div className="rounded-xl px-1 py-2 group-data-[collapsible=icon]:hidden">
              <MiniCalendar
                mode="single"
                selected={state.selectedDate.toJSDate()}
                onSelect={(date) => {
                  if (!date) {
                    return;
                  }
                  setSelectedDate(DateTime.fromJSDate(date));
                }}
                className="w-full rounded-lg bg-transparent p-0"
                classNames={{
                  nav: "absolute right-1 top-0 flex items-center gap-1",
                  month_caption:
                    "flex h-8 w-full items-center justify-start px-2 pr-16",
                  caption_label:
                    "text-sm font-semibold text-sidebar-foreground",
                }}
              />
            </div>
          </SidebarHeader>
          <SidebarContent>
            {isCalendarsLoading ? (
              <SidebarGroup className="group-data-[collapsible=icon]:hidden">
                <SidebarGroupLabel className="text-sm font-semibold text-sidebar-foreground">
                  Calendars
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <div className="space-y-1 p-1">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <div
                        key={index}
                        className="flex items-center gap-2 rounded-md px-2 py-1.5"
                      >
                        <Skeleton className="h-4 w-4 shrink-0 rounded-sm" />
                        <Skeleton className="h-4 w-32" />
                      </div>
                    ))}
                  </div>
                </SidebarGroupContent>
              </SidebarGroup>
            ) : (
              <SidebarGroup className="group-data-[collapsible=icon]:hidden">
                <SidebarGroupLabel className="text-sm font-semibold text-sidebar-foreground">
                  Calendars
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <CalendarList />
                </SidebarGroupContent>
              </SidebarGroup>
            )}
          </SidebarContent>
          <SidebarFooter>
            <div
              ref={userMenuRef}
              className="relative w-full group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center"
            >
              <Button
                variant="ghost"
                className="w-full justify-start gap-2 rounded-lg group-data-[collapsible=icon]:h-9 group-data-[collapsible=icon]:w-9 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0"
                onClick={() => setShowUserMenu((open) => !open)}
              >
                <Avatar className="h-6 w-6">
                  <AvatarFallback className="text-[10px] font-medium">
                    SB
                  </AvatarFallback>
                </Avatar>
                <span className="group-data-[collapsible=icon]:hidden">
                  Settings
                </span>
              </Button>
              <div
                className={cn(
                  "absolute bottom-full left-0 z-20 mb-2 w-[18.5rem] rounded-2xl border border-sidebar-border bg-popover p-3 shadow-lg",
                  showUserMenu ? "block" : "hidden",
                )}
              >
                <div className="space-y-2 pb-2 text-muted-foreground">
                  <div className="flex items-center gap-2 px-2 text-sm">
                    <Avatar className="h-6 w-6">
                      <AvatarFallback className="text-[10px] font-medium">
                        SB
                      </AvatarFallback>
                    </Avatar>
                    <span>scott@getclockwise.com</span>
                  </div>
                  <div className="flex items-center gap-2 px-2 text-sm">
                    <Settings className="h-4 w-4" />
                    <span>Clockwise</span>
                  </div>
                </div>
                <div className="my-2 h-px bg-border" />
                <div className="space-y-1">
                  <div className="flex items-center justify-between rounded-md px-2 py-2 text-sm hover:bg-accent hover:text-accent-foreground">
                    <div className="flex items-center gap-2">
                      <Settings className="h-4 w-4" />
                      <span>Dark mode</span>
                    </div>
                    <Switch
                      checked={theme === "dark"}
                      onCheckedChange={(checked) =>
                        setAppTheme(checked ? "dark" : "light")
                      }
                      aria-label="Toggle dark mode"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      forceSync();
                      setShowUserMenu(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                  >
                    <RefreshCw className="h-4 w-4" />
                    <span>Sync Now</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearLocal();
                      setShowUserMenu(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Clear Local</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowUserMenu(false)}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Log out</span>
                  </button>
                </div>
              </div>
            </div>
          </SidebarFooter>
        </Sidebar>
        <SidebarInset className="border-l border-border md:peer-data-[variant=inset]:mt-0 md:peer-data-[variant=inset]:mr-0 md:peer-data-[variant=inset]:ml-0 md:peer-data-[variant=inset]:mb-2 md:peer-data-[variant=inset]:rounded-none md:peer-data-[variant=inset]:rounded-bl-xl md:peer-data-[variant=inset]:shadow-none">
          <header className="px-4 py-3 sm:px-6">
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <div className="flex items-center gap-2">
                <Button
                  onClick={() => setSelectedDate(DateTime.now())}
                  variant="outline"
                  className="h-9 px-4"
                >
                  Today
                </Button>
                <Button
                  onClick={() => navigateDate("prev")}
                  variant="outline"
                  size="icon"
                  aria-label="Previous"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  onClick={() => navigateDate("next")}
                  variant="outline"
                  size="icon"
                  aria-label="Next"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
              <div className="text-center text-base font-semibold">
                {getDateRangeLabel()}
              </div>
              <div className="flex justify-end">
                <Select
                  value={state.viewMode}
                  onValueChange={(value) =>
                    setViewMode(value as "month" | "week" | "day")
                  }
                >
                  <SelectTrigger className="h-9 w-[140px] bg-background">
                    <SelectValue placeholder="View" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="month">Month</SelectItem>
                    <SelectItem value="week">Week</SelectItem>
                    <SelectItem value="day">Day</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </header>
          <div className="flex-1 px-6 py-2">
            <CalendarView />
          </div>
        </SidebarInset>
      </SidebarProvider>
      {showNewEventModal && (
        <EventEditorModal
          calendarUrl={defaultCalendarUrl}
          startDate={state.selectedDate}
          onClose={() => setShowNewEventModal(false)}
        />
      )}

      {state.openEditorEventId && (
        <EventEditorModal
          vevent={null} // TODO: Load event by ID
          calendarUrl={defaultCalendarUrl}
          onClose={() => setOpenEditorEventId(null)}
        />
      )}
    </>
  );
}

export default function CalendarViewPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background">
          Loading...
        </div>
      }
    >
      <ViewStateProvider>
        <CalendarPage />
      </ViewStateProvider>
    </Suspense>
  );
}
