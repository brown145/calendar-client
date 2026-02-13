"use client";

import { useStore } from "@/app/providers/StoreProvider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { appendCalendarToOrder } from "@offline-calendar/data-local";
import type { CalDAVCalendar } from "@offline-calendar/domain";
import { useEffect, useState, type CSSProperties } from "react";
import { Pencil, Plus } from "lucide-react";
import { useCalendarColors } from "../hooks/useCalendarColors";
import { useCalendars } from "../hooks/useCalendars";
import { useForceSync } from "../hooks/useForceSync";
import { useViewState } from "../state/viewState";

interface CalendarListProps {
  className?: string;
}

export function CalendarList({ className }: CalendarListProps) {
  const { data: calendars = [], isLoading } = useCalendars();
  const { state, setSelectedCalendars } = useViewState();
  const repository = useStore();
  const forceSync = useForceSync();
  const calendarColors = useCalendarColors(calendars);

  const [addOpen, setAddOpen] = useState(false);
  const [newCalendarName, setNewCalendarName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [renamingUrl, setRenamingUrl] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  useEffect(() => {
    if (!isLoading && calendars.length > 0) {
      const validCalendarUrls = calendars.map((c) => c.url);
      if (state.selectedCalendars.length === 0) {
        setSelectedCalendars(validCalendarUrls);
      } else {
        const validSelectedCalendars = state.selectedCalendars.filter((url) =>
          validCalendarUrls.includes(url)
        );
        if (validSelectedCalendars.length !== state.selectedCalendars.length) {
          setSelectedCalendars(validSelectedCalendars);
        }
      }
    }
  }, [isLoading, calendars, state.selectedCalendars, setSelectedCalendars]);

  const handleToggleCalendar = (calendarUrl: string) => {
    if (state.selectedCalendars.includes(calendarUrl)) {
      setSelectedCalendars(state.selectedCalendars.filter((url) => url !== calendarUrl));
    } else {
      setSelectedCalendars([...state.selectedCalendars, calendarUrl]);
    }
  };

  const handleAddCalendar = async () => {
    const name = newCalendarName.trim() || "Calendar";
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch("/api/calendars", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: name }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok) {
        setCreateError(data.error ?? "Failed to create calendar");
        return;
      }
      if (data.url) {
        await appendCalendarToOrder(data.url);
        setAddOpen(false);
        setNewCalendarName("");
        await forceSync();
      }
    } finally {
      setCreating(false);
    }
  };

  const startRename = (cal: CalDAVCalendar) => {
    setRenamingUrl(cal.url);
    setRenameValue(cal.displayName);
  };

  const cancelRename = () => {
    setRenamingUrl(null);
    setRenameValue("");
  };

  const submitRename = async () => {
    if (!renamingUrl || !renameValue.trim()) {
      cancelRename();
      return;
    }
    try {
      const res = await fetch("/api/calendars", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: renamingUrl, displayName: renameValue.trim() }),
      });
      if (!res.ok) {
        cancelRename();
        return;
      }
      const cal = calendars.find((c) => c.url === renamingUrl);
      if (cal) {
        await repository.updateCalendar({ ...cal, displayName: renameValue.trim() });
      }
    } finally {
      cancelRename();
    }
  };

  if (isLoading) {
    return (
      <div className={cn("space-y-1 p-1", className)}>
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="flex items-center gap-2 rounded-md px-2 py-1.5">
            <Skeleton className="h-4 w-4 shrink-0 rounded-sm" />
            <Skeleton className="h-4 w-32" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={cn("space-y-1", className)}>
      {calendars.length === 0 ? (
        <div className="p-2 text-sm text-muted-foreground">No calendars found</div>
      ) : (
        calendars.map((calendar) => (
          <div
            key={calendar.url}
            className="group flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-sidebar-accent hover:text-sidebar-accent-foreground group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
          >
            <Checkbox
              checked={state.selectedCalendars.includes(calendar.url)}
              onCheckedChange={() => handleToggleCalendar(calendar.url)}
              className="group-data-[collapsible=icon]:hidden data-[state=checked]:bg-[var(--calendar-color)] data-[state=checked]:border-[var(--calendar-color)] data-[state=checked]:text-white shrink-0"
              style={
                {
                  borderColor: calendarColors.get(calendar.url) || "var(--primary)",
                  "--calendar-color": calendarColors.get(calendar.url) || "var(--primary)",
                } as CSSProperties
              }
            />
            {renamingUrl === calendar.url ? (
              <Input
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onBlur={submitRename}
                onKeyDown={(e) => {
                  if (e.key === "Enter") submitRename();
                  if (e.key === "Escape") cancelRename();
                }}
                className="h-7 flex-1 text-sm group-data-[collapsible=icon]:hidden"
                autoFocus
              />
            ) : (
              <div className="group/calname flex min-w-0 flex-1 items-center gap-2 group-data-[collapsible=icon]:hidden">
                <span className="min-w-0 flex-1 truncate">{calendar.displayName}</span>
                <button
                  type="button"
                  onClick={() => startRename(calendar)}
                  className="shrink-0 rounded p-0.5 opacity-0 hover:opacity-100 group-hover/calname:opacity-100"
                  aria-label={`Rename ${calendar.displayName}`}
                  title="Rename calendar"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        ))
      )}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="mt-1 w-full justify-start gap-2 text-muted-foreground group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:w-9 group-data-[collapsible=icon]:px-0"
          >
            <Plus className="h-4 w-4" />
            <span className="group-data-[collapsible=icon]:hidden">Add calendar</span>
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add calendar</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <label htmlFor="new-calendar-name" className="text-sm font-medium">
              Name
            </label>
            <Input
              id="new-calendar-name"
              value={newCalendarName}
              onChange={(e) => setNewCalendarName(e.target.value)}
              placeholder="e.g. Work"
              onKeyDown={(e) => e.key === "Enter" && handleAddCalendar()}
            />
            {createError && <p className="text-sm text-destructive">{createError}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)} disabled={creating}>
              Cancel
            </Button>
            <Button onClick={handleAddCalendar} disabled={creating}>
              {creating ? "Creating…" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
