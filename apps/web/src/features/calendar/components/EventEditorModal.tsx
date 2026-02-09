"use client";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useStore } from "@/app/providers/StoreProvider";
import { useSyncEngine } from "@/app/providers/SyncProvider";
import { useCalendars } from "@/features/calendar/hooks/useCalendars";
import { enqueueOperation, getDatabase } from "@offline-calendar/data-local";
import type { Component } from "@offline-calendar/domain";
import {
  executeCreateEvent,
  executeDeleteEvent,
  getEventDescription,
  getEventEnd,
  getEventLocation,
  getEventStart,
  getEventSummary,
  getEventUid,
  isAllDay,
  parseICalString,
  setEventDescription,
  setEventEnd,
  setEventLocation,
  setEventStart,
  setEventSummary,
  veventToICalString,
} from "@offline-calendar/domain";
import { getLogger } from "@offline-calendar/shared";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { ChevronDownIcon } from "lucide-react";
import { DateTime } from "luxon";
import { useEffect, useState } from "react";

const logger = getLogger().child({
  feature: "calendar",
  component: "EventEditorModal",
});

export interface EventEditorModalProps {
  vevent?: Component | null;
  eventId?: string | null; // UID of event to load
  calendarUrl: string;
  startDate?: DateTime;
  onClose: () => void;
}

export function EventEditorModal({
  vevent: initialVevent,
  eventId,
  calendarUrl: initialCalendarUrl,
  startDate,
  onClose,
}: EventEditorModalProps) {
  const repository = useStore();
  const queryClient = useQueryClient();
  const { data: calendars = [] } = useCalendars();

  // Get sync engine - may throw if not initialized yet
  let syncEngine: ReturnType<typeof useSyncEngine> | null = null;
  try {
    syncEngine = useSyncEngine();
  } catch {
    // Sync engine not available yet, that's okay - it will sync on next poll
    // The hook throws if used outside SyncProvider, but we're inside it, so this
    // just means the engine hasn't initialized yet
  }

  // State for loaded event
  const [vevent, setVevent] = useState<Component | null>(initialVevent || null);
  const [eventUrl, setEventUrl] = useState<string | undefined>(undefined);
  const [isLoadingEvent, setIsLoadingEvent] = useState(false);

  // Extract properties from iCal Component
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [start, setStart] = useState<DateTime>(DateTime.now());
  const [end, setEnd] = useState<DateTime>(DateTime.now().plus({ hours: 1 }));
  const [allDay, setAllDay] = useState(false);
  const [location, setLocation] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedCalendarUrl, setSelectedCalendarUrl] = useState(
    initialCalendarUrl || calendars[0]?.url || "",
  );
  const [startPickerOpen, setStartPickerOpen] = useState(false);
  const [endPickerOpen, setEndPickerOpen] = useState(false);

  const setDatePart = (current: DateTime, date?: Date) => {
    if (!date) {
      return current;
    }

    return current.set({
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
    });
  };

  const setTimePart = (current: DateTime, timeValue: string) => {
    const [hours, minutes] = timeValue.split(":").map(Number);
    return current.set({ hour: hours, minute: minutes, second: 0, millisecond: 0 });
  };

  // Update selected calendar when calendars load or initialCalendarUrl changes
  useEffect(() => {
    if (calendars.length > 0) {
      // If initialCalendarUrl is provided and exists in calendars, use it
      if (
        initialCalendarUrl &&
        calendars.some((cal) => cal.url === initialCalendarUrl)
      ) {
        setSelectedCalendarUrl(initialCalendarUrl);
      } else {
        // Use functional update to check current state without including it in deps
        setSelectedCalendarUrl((current) => {
          // If current selection is valid, keep it; otherwise use first calendar
          const currentCalendarExists = calendars.some(
            (cal) => cal.url === current,
          );
          return currentCalendarExists ? current : calendars[0].url;
        });
      }
    }
  }, [calendars, initialCalendarUrl]);

  // Load event data when eventId is provided
  useEffect(() => {
    if (eventId && !initialVevent) {
      setIsLoadingEvent(true);
      repository
        .getEvent(eventId)
        .then(async (loadedVevent) => {
          if (loadedVevent) {
            setVevent(loadedVevent);

            // Load event URL from database
            const db = getDatabase();
            const record = await db.events.get(eventId);
            if (record?.url) {
              setEventUrl(record.url);
            }
          }
        })
        .catch((error) => {
          logger.error("Failed to load event", { error, eventId });
        })
        .finally(() => {
          setIsLoadingEvent(false);
        });
    }
  }, [eventId, initialVevent, repository]);

  // Initialize state from vevent
  useEffect(() => {
    if (vevent) {
      try {
        setTitle(getEventSummary(vevent));
        setDescription(getEventDescription(vevent) || "");
        setStart(getEventStart(vevent));
        setEnd(getEventEnd(vevent));
        setAllDay(isAllDay(vevent));
        setLocation(getEventLocation(vevent) || "");
      } catch (error) {
        logger.error("Failed to extract event properties", { error });
      }
    } else if (startDate) {
      setStart(startDate);
      setEnd(startDate.plus({ hours: 1 }));
    }
  }, [vevent, startDate]);

  const handleSave = async () => {
    // Validate DateTime objects are valid
    if (!start.isValid || !end.isValid) {
      logger.error("Invalid date/time values", {
        start: { isValid: start.isValid, reason: start.invalidReason },
        end: { isValid: end.isValid, reason: end.invalidReason },
      });
      return;
    }

    setIsSaving(true);
    try {
      if (vevent && eventId) {
        // Always reload the vevent fresh from repository to ensure we have a proper Component instance
        // React state can lose the prototype chain, so we need a fresh instance with clone() method
        // console.log(">> EventEditorModal :: handleSave :: reloading vevent from repository", { eventId });

        // Get the iCal string from database and re-parse to ensure we have a proper Component instance
        const db = getDatabase();
        const record = await db.events.get(eventId);

        if (!record) {
          logger.error("Event not found in database", { eventId });
          setIsSaving(false);
          return;
        }

        // Parse the iCal string to get Component data
        // Since Components from getFirstSubcomponent may lose prototype methods,
        // we'll manually update the Component without using clone()
        let veventToUpdate: Component;
        try {
          veventToUpdate = parseICalString(record.icalData);
        } catch (parseError) {
          logger.error("Failed to parse iCal string", {
            error: parseError,
            eventId,
          });
          setIsSaving(false);
          return;
        }

        // Manually update the Component properties instead of using executeUpdateEvent
        // This avoids the clone() requirement which may not be available
        try {
          // Update title
          if (title !== undefined) {
            setEventSummary(veventToUpdate, title);
          }

          // Update description
          if (description !== undefined) {
            setEventDescription(veventToUpdate, description || undefined);
          }

          // Update location
          if (location !== undefined) {
            setEventLocation(veventToUpdate, location || undefined);
          }

          // Update start and end times
          if (start && start.isValid) {
            setEventStart(veventToUpdate, start, allDay);
          }

          if (end && end.isValid) {
            setEventEnd(veventToUpdate, end, allDay);
          } else if (start && start.isValid) {
            // If only start changed, maintain duration
            const oldStart = getEventStart(veventToUpdate);
            const oldEnd = getEventEnd(veventToUpdate);
            const duration = oldEnd.diff(oldStart);
            const newEnd = start.plus(duration);
            setEventEnd(veventToUpdate, newEnd, allDay);
          }

          // Update DTSTAMP
          const ICAL = require("ical.js") as any;
          const dtstampTime = ICAL.Time.fromJSDate(new Date());
          veventToUpdate.updatePropertyWithValue("dtstamp", dtstampTime);

          // Validate date range
          const finalStart = getEventStart(veventToUpdate);
          const finalEnd = getEventEnd(veventToUpdate);
          if (finalEnd <= finalStart) {
            logger.error("End time must be after start time");
            setIsSaving(false);
            return;
          }
        } catch (updateError) {
          logger.error("Failed to update Component properties", {
            error: updateError,
          });
          setIsSaving(false);
          return;
        }

        // Save to local database first - this must succeed
        const updatedVevent = await repository.updateEvent(
          veventToUpdate,
          "", // URL will be set by sync
          undefined, // ETag
        );

        // console.log(">> EventEditorModal :: handleSave :: event saved to local database", { uid: getEventUid(updatedVevent) });

        // Convert to iCal string for outbox
        const icalData = veventToICalString(updatedVevent);
        const uid = getEventUid(updatedVevent);

        // Retrieve existing event record to get URL and ETag (reuse db from above)
        const existingRecord = await db.events.get(uid);

        // Get URL - use stored URL if available, otherwise construct from calendarUrl
        let eventUrl: string | undefined = undefined;
        if (existingRecord?.url && existingRecord.url.trim() !== "") {
          // Use stored URL
          eventUrl = existingRecord.url;
        } else if (existingRecord?.calendarUrl) {
          // Construct URL from calendarUrl and UID (for events that were created but URL not yet set)
          const normalizedCalendarUrl = existingRecord.calendarUrl.endsWith("/")
            ? existingRecord.calendarUrl
            : `${existingRecord.calendarUrl}/`;
          eventUrl = `${normalizedCalendarUrl}${uid}.ics`;
        }

        if (!eventUrl) {
        }

        // Enqueue sync operation - wrap in try-catch so local save isn't affected
        try {
          await enqueueOperation({
            entityType: "event",
            entityId: uid,
            operation: "update",
            payload: icalData,
            idempotencyKey: `${uid}-update-${Date.now()}`,
            url: eventUrl,
            etag: existingRecord?.etag,
          });

          // Trigger sync immediately
          if (syncEngine) {
            syncEngine.forceSync().catch((error) => {
              logger.error("Failed to trigger sync", { error });
            });
          }
        } catch (syncError) {
          logger.error("Failed to enqueue sync operation", {
            error: syncError,
          });
          // Continue anyway - local save succeeded
        }
      } else {
        // Validate calendar is selected
        if (!selectedCalendarUrl) {
          logger.error("No calendar selected");
          setIsSaving(false);
          return;
        }

        // Create new event
        const command = executeCreateEvent({
          calendarUrl: selectedCalendarUrl,
          title,
          start,
          end,
          description: description || undefined,
          allDay,
          location: location || undefined,
        });

        if (!command.success) {
          logger.error("Validation errors", { errors: command.errors });
          setIsSaving(false);
          return;
        }

        // Save to local database first - this must succeed
        const newVevent = await repository.createEvent(
          command.vevent!,
          selectedCalendarUrl,
        );

        // Convert to iCal string for outbox
        const icalData = veventToICalString(newVevent);
        const uid = getEventUid(newVevent);

        // Enqueue sync operation - wrap in try-catch so local save isn't affected
        try {
          await enqueueOperation({
            entityType: "event",
            entityId: uid,
            operation: "create",
            payload: icalData,
            idempotencyKey: `${uid}-create-${Date.now()}`,
            calendarUrl: selectedCalendarUrl,
          });

          // Trigger sync immediately to push the new event
          if (syncEngine) {
            syncEngine.forceSync().catch((error) => {
              logger.error("Failed to trigger sync", { error });
            });
          }
        } catch (syncError) {
          logger.error("Failed to enqueue sync operation", {
            error: syncError,
          });
          // Continue anyway - local save succeeded
        }
      }

      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["calendars"] });

      onClose();
    } catch (error) {
      logger.error("Failed to save event", { error });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!vevent) {
      logger.error("No event to delete");
      return;
    }

    // Confirm deletion
    if (!confirm("Are you sure you want to delete this event?")) {
      return;
    }

    setIsDeleting(true);
    try {
      // Get event URL and record from database
      const db = getDatabase();
      const record = eventId ? await db.events.get(eventId) : null;

      if (!record) {
        logger.error("Event not found in database", { eventId });
        setIsDeleting(false);
        return;
      }

      const urlToDelete = eventUrl || record.url;

      // Validate delete command
      const command = executeDeleteEvent({
        vevent,
        url: urlToDelete,
      });

      if (!command.success) {
        logger.error("Delete validation failed", { errors: ["Unknown error"] });
        setIsDeleting(false);
        return;
      }

      // Delete from local database
      // If we have a URL, use repository.deleteEvent (which looks up by URL)
      // Otherwise, delete directly from database by UID (for events that haven't been synced yet)
      if (urlToDelete) {
        await repository.deleteEvent(urlToDelete);
      } else if (eventId) {
        // Delete directly from database by UID for events without URLs
        const uidToDelete = eventId; // TypeScript: eventId is checked above
        await db.events.delete(uidToDelete);
        const { removeEventByDay } =
          await import("@offline-calendar/data-local/src/repo/materializers");
        await removeEventByDay(db, uidToDelete);
      } else {
        logger.error("No eventId or URL available for delete");
        setIsDeleting(false);
        return;
      }

      // Enqueue delete operation only if we have a URL
      // Events without URLs haven't been synced yet, so no need to enqueue
      if (urlToDelete) {
        await enqueueOperation({
          entityType: "event",
          entityId: urlToDelete,
          operation: "delete",
          payload: "", // Empty payload for deletes
          idempotencyKey: `${eventId}-delete-${Date.now()}`,
        });

        // Trigger sync immediately for synced events
        if (syncEngine) {
          syncEngine.forceSync().catch((error) => {
            logger.error("Failed to trigger sync", { error });
          });
        }
      }

      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["calendars"] });

      onClose();
    } catch (error) {
      logger.error("Failed to delete event", { error });
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoadingEvent) {
    return (
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="w-full max-w-md border-border bg-card p-6 text-card-foreground">
          <DialogHeader>
            <DialogTitle>Loading Event</DialogTitle>
            <DialogDescription>Please wait while we load the event.</DialogDescription>
          </DialogHeader>
          <div className="text-center">Loading event...</div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-full max-w-md border-border bg-card p-6 text-card-foreground">
        <DialogHeader className="mb-2">
          <DialogTitle>{vevent ? "Edit Event" : "New Event"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {!vevent && calendars.length > 1 && (
            <div>
              <label className="mb-1 block text-sm font-medium">
                Calendar
              </label>
              <Select
                value={selectedCalendarUrl}
                onValueChange={setSelectedCalendarUrl}
              >
                <SelectTrigger className="h-10">
                  <SelectValue placeholder="Select calendar" />
                </SelectTrigger>
                <SelectContent>
                  {calendars.map((calendar) => (
                    <SelectItem key={calendar.url} value={calendar.url}>
                      {calendar.displayName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="event-title">
              Title
            </label>
            <Input
              id="event-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-10"
              placeholder="Event title"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="event-description">
              Description
            </label>
            <Textarea
              id="event-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-[88px]"
              rows={3}
            />
          </div>

          <div className="flex items-center gap-2">
            <Checkbox
              id="event-all-day"
              checked={allDay}
              onCheckedChange={(checked) => setAllDay(checked === true)}
            />
            <label htmlFor="event-all-day" className="text-sm font-medium">All day</label>
          </div>

          {!allDay && (
            <>
              <div>
                <label className="mb-1 block text-sm font-medium">
                  Start
                </label>
                <div className="flex gap-2">
                  <Popover open={startPickerOpen} onOpenChange={setStartPickerOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-10 flex-1 justify-between font-normal"
                      >
                        {format(start.toJSDate(), "PPP")}
                        <ChevronDownIcon className="h-4 w-4" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto overflow-hidden p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={start.toJSDate()}
                        captionLayout="dropdown"
                        defaultMonth={start.toJSDate()}
                        onSelect={(date) => {
                          setStart(setDatePart(start, date));
                          setStartPickerOpen(false);
                        }}
                      />
                    </PopoverContent>
                  </Popover>
                  <Input
                    type="time"
                    value={start.toFormat("HH:mm:ss")}
                    onChange={(e) => setStart(setTimePart(start, e.target.value))}
                    step="1"
                    className="h-10 w-36 bg-background appearance-none [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  End
                </label>
                <div className="flex gap-2">
                  <Popover open={endPickerOpen} onOpenChange={setEndPickerOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-10 flex-1 justify-between font-normal"
                      >
                        {format(end.toJSDate(), "PPP")}
                        <ChevronDownIcon className="h-4 w-4" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto overflow-hidden p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={end.toJSDate()}
                        captionLayout="dropdown"
                        defaultMonth={end.toJSDate()}
                        onSelect={(date) => {
                          setEnd(setDatePart(end, date));
                          setEndPickerOpen(false);
                        }}
                      />
                    </PopoverContent>
                  </Popover>
                  <Input
                    type="time"
                    value={end.toFormat("HH:mm:ss")}
                    onChange={(e) => setEnd(setTimePart(end, e.target.value))}
                    step="1"
                    className="h-10 w-36 bg-background appearance-none [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="event-location">
              Location
            </label>
            <Input
              id="event-location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="h-10"
              placeholder="Event location"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-between">
          <div>
            {vevent && (
              <Button
                type="button"
                variant="destructive"
                onClick={handleDelete}
                disabled={isDeleting || isSaving}
              >
                {isDeleting ? "Deleting..." : "Delete"}
              </Button>
            )}
          </div>
          <div className="flex space-x-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSave}
              disabled={isSaving || isDeleting || !title}
            >
              {isSaving ? "Saving..." : "Save"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
