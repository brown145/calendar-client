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
import { useForceSync } from "@/features/calendar/hooks/useForceSync";
import {
  useViewState,
  ViewStateProvider,
  type ViewMode,
} from "@/features/calendar/state/viewState";
import {
  getDateRangeLabel as getDateRangeLabelUtil,
  getNextDate,
  getPrevDate,
  getWeekdayShortLabel,
  WEEK_STARTS_ON,
} from "@/features/calendar/utils/date";
import { cn } from "@/lib/utils";
import {
  ChevronLeft,
  ChevronRight,
  LogOut,
  Plus,
  RefreshCw,
  Settings,
} from "lucide-react";
import { DateTime } from "luxon";
import { Suspense, useEffect, useRef, useState } from "react";

function CalendarPage() {
  const { state, setSelectedDate, setViewMode, setOpenEditorEventId } =
    useViewState();
  const { data: calendars = [], isLoading: isCalendarsLoading } =
    useCalendars();
  const forceSync = useForceSync();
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

  const navigateDate = (direction: "prev" | "next") => {
    const newDate =
      direction === "next"
        ? getNextDate(state.viewMode, state.selectedDate)
        : getPrevDate(state.viewMode, state.selectedDate);
    setSelectedDate(newDate);
  };

  const dateRangeLabel = getDateRangeLabelUtil(
    state.viewMode,
    state.selectedDate,
  );

  return (
    <>
      <SidebarProvider className="h-svh max-h-svh overflow-hidden">
        <Sidebar
          variant="inset"
          collapsible="icon"
          data-calendar-loading={isCalendarsLoading ? "true" : "false"}
        >
          <SidebarHeader className="group-data-[collapsible=icon]:items-center">
            <div className="flex h-8 items-center px-1.5 py-0.5 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
              <div className="text-2xl font-light tracking-tight group-data-[collapsible=icon]:hidden">
                <span className="font-normal">My</span>
                <span className="font-light text-gray-500">Calendar</span>
              </div>
              <SidebarTrigger className="ml-auto h-8 w-8 shrink-0 rounded-md bg-transparent text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground group-data-[collapsible=icon]:ml-0 group-data-[collapsible=icon]:mx-auto" />
            </div>
            <Button
              onClick={() => setShowNewEventModal(true)}
              className="mx-1.5 h-8 font-medium group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:h-8 group-data-[collapsible=icon]:w-8 group-data-[collapsible=icon]:p-0"
            >
              <span className="group-data-[collapsible=icon]:hidden">
                New Event
              </span>
              <Plus className="h-4 w-4 shrink-0 group-data-[collapsible=icon]:block hidden" />
            </Button>
            <div className="rounded-lg px-1 py-1.5 group-data-[collapsible=icon]:hidden">
              <MiniCalendar
                mode="single"
                weekStartsOn={WEEK_STARTS_ON}
                fixedWeeks
                formatters={{ formatWeekdayName: getWeekdayShortLabel }}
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
                <SidebarGroupLabel className="text-xs font-medium text-muted-foreground">
                  Calendars
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <div className="space-y-0.5 p-0.5">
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
                <SidebarGroupLabel className="text-xs font-medium text-muted-foreground">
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
        <SidebarInset className="min-h-0 overflow-hidden md:peer-data-[variant=inset]:m-0 md:peer-data-[variant=inset]:rounded-tl-xl md:peer-data-[variant=inset]:rounded-bl-xl md:peer-data-[variant=inset]:shadow-none">
          <header className="px-2.5 py-2">
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <div className="flex items-center gap-1.5">
                <Button
                  onClick={() => setSelectedDate(DateTime.now())}
                  variant="outline"
                  className="h-8"
                >
                  Today
                </Button>
                <Button
                  onClick={() => navigateDate("prev")}
                  variant="ghost"
                  size="icon"
                  aria-label="Previous"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  onClick={() => navigateDate("next")}
                  variant="ghost"
                  size="icon"
                  aria-label="Next"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
              <div className="text-center text-base font-semibold">
                {dateRangeLabel}
              </div>
              <div className="flex justify-end">
                <Select
                  value={state.viewMode}
                  onValueChange={(value) => setViewMode(value as ViewMode)}
                >
                  <SelectTrigger className="h-8 w-[130px] bg-background">
                    <SelectValue placeholder="View" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="year">Year</SelectItem>
                    <SelectItem value="month">Month</SelectItem>
                    <SelectItem value="week">Week</SelectItem>
                    <SelectItem value="4-day">4-Day</SelectItem>
                    <SelectItem value="day">Day</SelectItem>
                    <SelectItem value="schedule">Schedule</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </header>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-2.5 pb-0">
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
