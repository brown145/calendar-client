"use client";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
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
import type { ICalAttendee, ICalOrganizer } from "@offline-calendar/domain";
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
  getEventAttendees,
  getEventOrganizer,
  getEventPartstat,
  getEventConference,
  getEventCategories,
  getEventRrule,
  getEventClass,
  getEventTransp,
  getEventResources,
  parseICalString,
  setEventDescription,
  setEventEnd,
  setEventLocation,
  setEventStart,
  setEventSummary,
  setEventAttendees,
  setEventOrganizer,
  setEventConference,
  setEventCategories,
  setEventRrule,
  setEventClass,
  setEventTransp,
  setEventResources,
  veventToICalString,
} from "@offline-calendar/domain";
import { getLogger } from "@offline-calendar/shared";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { ChevronDownIcon, ChevronRightIcon } from "lucide-react";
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
  const [attendees, setAttendees] = useState<ICalAttendee[]>([]);
  const [organizer, setOrganizer] = useState<ICalOrganizer | undefined>(undefined);
  const [partstat, setPartstat] = useState<"NEEDS-ACTION" | "ACCEPTED" | "DECLINED" | "TENTATIVE">("NEEDS-ACTION");
  const [conferenceUri, setConferenceUri] = useState("");
  const [conferenceLabel, setConferenceLabel] = useState("");
  const [categoriesInput, setCategoriesInput] = useState("");
  const [rrulePreset, setRrulePreset] = useState<string>("none");
  const [visibility, setVisibility] = useState<"PUBLIC" | "PRIVATE" | "CONFIDENTIAL">("PUBLIC");
  const [showAs, setShowAs] = useState<"OPAQUE" | "TRANSPARENT">("OPAQUE");
  const [resourcesInput, setResourcesInput] = useState("");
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
        setAttendees(getEventAttendees(vevent));
        setOrganizer(getEventOrganizer(vevent));
        const p = getEventPartstat(vevent);
        setPartstat(p ?? "NEEDS-ACTION");
        const conf = getEventConference(vevent);
        setConferenceUri(conf?.uri ?? "");
        setConferenceLabel(conf?.label ?? "");
        setCategoriesInput(getEventCategories(vevent).join(", "));
        const rrule = getEventRrule(vevent);
        if (rrule) {
          if (rrule.includes("FREQ=DAILY")) setRrulePreset("daily");
          else if (rrule.includes("FREQ=WEEKLY")) setRrulePreset("weekly");
          else if (rrule.includes("FREQ=MONTHLY")) setRrulePreset("monthly");
          else if (rrule.includes("FREQ=YEARLY")) setRrulePreset("yearly");
          else setRrulePreset("custom");
        } else {
          setRrulePreset("none");
        }
        const c = getEventClass(vevent);
        setVisibility(c ?? "PUBLIC");
        setShowAs(getEventTransp(vevent));
        setResourcesInput(getEventResources(vevent).join(", "));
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

          // Update extended properties
          const normalizedAttendees = attendees
            .filter((a) => {
              const m = a.mailto.replace(/^mailto:/i, "").trim();
              return m.length > 0 && m.includes("@");
            })
            .map((a, i) => {
              const mailto = a.mailto.trim().toLowerCase().startsWith("mailto:") ? a.mailto.trim() : `mailto:${a.mailto.trim()}`;
              return { ...a, mailto, partstat: i === 0 ? partstat : a.partstat };
            });
          setEventAttendees(veventToUpdate, normalizedAttendees);
          setEventOrganizer(veventToUpdate, organizer);
          setEventConference(veventToUpdate, conferenceUri ? { uri: conferenceUri, label: conferenceLabel || undefined, feature: "VIDEO" } : undefined);
          setEventCategories(
            veventToUpdate,
            categoriesInput.trim() ? categoriesInput.split(",").map((s) => s.trim()).filter(Boolean) : [],
          );
          const rruleStr = rrulePreset === "none" ? undefined : rrulePreset === "daily" ? "FREQ=DAILY" : rrulePreset === "weekly" ? "FREQ=WEEKLY" : rrulePreset === "monthly" ? "FREQ=MONTHLY" : rrulePreset === "yearly" ? "FREQ=YEARLY" : undefined;
          setEventRrule(veventToUpdate, rruleStr);
          setEventClass(veventToUpdate, visibility);
          setEventTransp(veventToUpdate, showAs);
          setEventResources(veventToUpdate, resourcesInput.trim() ? resourcesInput.split(",").map((s) => s.trim()).filter(Boolean) : []);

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
        const rruleStr =
          rrulePreset === "none"
            ? undefined
            : rrulePreset === "daily"
              ? "FREQ=DAILY"
              : rrulePreset === "weekly"
                ? "FREQ=WEEKLY"
                : rrulePreset === "monthly"
                  ? "FREQ=MONTHLY"
                  : rrulePreset === "yearly"
                    ? "FREQ=YEARLY"
                    : undefined;
        const normalizedAttendeesCreate = attendees
          .filter((a) => {
            const m = a.mailto.replace(/^mailto:/i, "").trim();
            return m.length > 0 && m.includes("@");
          })
          .map((a, i) => {
            const mailto = a.mailto.trim().toLowerCase().startsWith("mailto:") ? a.mailto.trim() : `mailto:${a.mailto.trim()}`;
            return { ...a, mailto, partstat: i === 0 ? partstat : a.partstat };
          });
        const command = executeCreateEvent({
          calendarUrl: selectedCalendarUrl,
          title,
          start,
          end,
          description: description || undefined,
          allDay,
          location: location || undefined,
          attendees: normalizedAttendeesCreate.length > 0 ? normalizedAttendeesCreate : undefined,
          organizer,
          conference: conferenceUri ? { uri: conferenceUri, label: conferenceLabel || undefined, feature: "VIDEO" } : undefined,
          categories: categoriesInput.trim() ? categoriesInput.split(",").map((s) => s.trim()).filter(Boolean) : undefined,
          rrule: rruleStr,
          class: visibility,
          transp: showAs,
          resources: resourcesInput.trim() ? resourcesInput.split(",").map((s) => s.trim()).filter(Boolean) : undefined,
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
      <DialogContent className="flex max-h-[90vh] w-full max-w-md flex-col border-border bg-card p-6 text-card-foreground">
        <DialogHeader className="mb-2 shrink-0">
          <DialogTitle>{vevent ? "Edit Event" : "New Event"}</DialogTitle>
        </DialogHeader>

        <div className="min-h-0 space-y-4 overflow-y-auto">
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
              {!allDay && (
                <Input
                  type="time"
                  value={start.toFormat("HH:mm:ss")}
                  onChange={(e) => setStart(setTimePart(start, e.target.value))}
                  step="1"
                  className="h-10 w-36 bg-background appearance-none [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none"
                />
              )}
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
              {!allDay && (
                <Input
                  type="time"
                  value={end.toFormat("HH:mm:ss")}
                  onChange={(e) => setEnd(setTimePart(end, e.target.value))}
                  step="1"
                  className="h-10 w-36 bg-background appearance-none [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none"
                />
              )}
            </div>
          </div>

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

          <div>
            <label className="mb-1 block text-sm font-medium">Attendees</label>
            <div className="space-y-2">
              {attendees.map((a, i) => (
                <div key={i} className="flex gap-2 items-center">
                  <Input
                    type="email"
                    value={a.mailto.replace(/^mailto:/i, "")}
                    onChange={(e) => {
                      const v = e.target.value;
                      setAttendees((prev) =>
                        prev.map((p, j) => (j === i ? { ...p, mailto: v ? (v.includes("@") ? `mailto:${v}` : v) : p.mailto } : p)),
                      );
                    }}
                    className="h-9 flex-1"
                    placeholder="email@example.com"
                  />
                  <Input
                    type="text"
                    value={a.cn ?? ""}
                    onChange={(e) => {
                      setAttendees((prev) =>
                        prev.map((p, j) => (j === i ? { ...p, cn: e.target.value || undefined } : p)),
                      );
                    }}
                    className="h-9 w-24"
                    placeholder="Name"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-9 w-9 p-0"
                    onClick={() => setAttendees((prev) => prev.filter((_, j) => j !== i))}
                  >
                    ×
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setAttendees((prev) => [
                    ...prev,
                    { mailto: "", partstat: "NEEDS-ACTION" as const },
                  ])
                }
              >
                Add attendee
              </Button>
            </div>
          </div>

          {attendees.length > 0 && (
            <div>
              <label className="mb-1 block text-sm font-medium">My RSVP</label>
              <Select value={partstat} onValueChange={(v) => setPartstat(v as typeof partstat)}>
                <SelectTrigger className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NEEDS-ACTION">Needs Action</SelectItem>
                  <SelectItem value="ACCEPTED">Accepted</SelectItem>
                  <SelectItem value="TENTATIVE">Maybe</SelectItem>
                  <SelectItem value="DECLINED">Declined</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <Collapsible defaultOpen={false}>
            <CollapsibleTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                className="group flex w-full items-center gap-2 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
              >
                <ChevronRightIcon className="h-4 w-4 shrink-0 transition-transform duration-200 group-data-[state=open]:rotate-90" />
                More options
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium" htmlFor="event-conference">
                  Video conference
                </label>
                <div className="space-y-2">
                  <Input
                    id="event-conference"
                    type="url"
                    value={conferenceUri}
                    onChange={(e) => setConferenceUri(e.target.value)}
                    className="h-10"
                    placeholder="https://meet.example.com/..."
                  />
                  <Input
                    type="text"
                    value={conferenceLabel}
                    onChange={(e) => setConferenceLabel(e.target.value)}
                    className="h-10"
                    placeholder="Label (optional)"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">Visibility</label>
                <Select value={visibility} onValueChange={(v) => setVisibility(v as typeof visibility)}>
                  <SelectTrigger className="h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PUBLIC">Public</SelectItem>
                    <SelectItem value="PRIVATE">Private</SelectItem>
                    <SelectItem value="CONFIDENTIAL">Confidential</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">Show as</label>
                <Select value={showAs} onValueChange={(v) => setShowAs(v as typeof showAs)}>
                  <SelectTrigger className="h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="OPAQUE">Busy</SelectItem>
                    <SelectItem value="TRANSPARENT">Free</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium" htmlFor="event-rooms">
                  Rooms
                </label>
                <Input
                  id="event-rooms"
                  type="text"
                  value={resourcesInput}
                  onChange={(e) => setResourcesInput(e.target.value)}
                  className="h-10"
                  placeholder="Comma-separated rooms or resources"
                />
              </div>
            </CollapsibleContent>
          </Collapsible>

          <div>
            <label className="mb-1 block text-sm font-medium">Recurrence</label>
            <Select value={rrulePreset} onValueChange={setRrulePreset}>
              <SelectTrigger className="h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
                <SelectItem value="yearly">Yearly</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="event-categories">
              Categories
            </label>
            <Input
              id="event-categories"
              type="text"
              value={categoriesInput}
              onChange={(e) => setCategoriesInput(e.target.value)}
              className="h-10"
              placeholder="Comma-separated categories"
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
