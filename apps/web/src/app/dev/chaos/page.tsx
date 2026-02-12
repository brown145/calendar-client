"use client";

import { useStore } from "@/app/providers/StoreProvider";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useCalendars } from "@/features/calendar/hooks/useCalendars";
import { useClearLocal } from "@/features/calendar/hooks/useClearLocal";
import { cn } from "@/lib/utils";
import { getDatabase, removeEventByDay } from "@offline-calendar/data-local";
import {
  executeCreateEvent,
  executeUpdateEvent,
  generateId,
  getEventEnd,
  getEventStart,
  getEventSummary,
  getEventUid,
  parseICalString,
  veventToICalString,
} from "@offline-calendar/domain";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { DateTime } from "luxon";
import { useCallback, useEffect, useRef, useState } from "react";

const MIN_INTERVAL_MS = 100;
const MAX_INTERVAL_MS = 3000;
const INTERVAL_STEP_MS = 50;
const DEFAULT_INTERVAL_MS = 1000;
const TICK_UPDATE_MS = 50;

/** Slider has one step per INTERVAL_STEP_MS from MIN to MAX, plus one "Never" at the end (index SLIDER_NEVER_INDEX) */
const SLIDER_STEP_COUNT =
  Math.round((MAX_INTERVAL_MS - MIN_INTERVAL_MS) / INTERVAL_STEP_MS) + 1;
const SLIDER_NEVER_INDEX = SLIDER_STEP_COUNT - 1;

const TIME_RANGES = ["day", "week", "month"] as const;
type TimeRange = (typeof TIME_RANGES)[number];

interface SimulatorInstance {
  id: string;
  timeRange: TimeRange;
  /** Interval in ms, or null for "Never" (paused) */
  intervalMs: number | null;
  /** When true, create action POSTs to apps/api (simulate another user/browser); otherwise use local IndexedDB */
  createViaApi: boolean;
}

const CHAOS_TITLES = [
  "Chaos Event",
  "Random Meeting",
  "Stress Test",
  "Sync Check",
  "Event XYX",
  "Dev Fixture",
  "Simulated",
];

const EVENT_CLASSES = ["PUBLIC", "PRIVATE", "CONFIDENTIAL"] as const;
const TRANSP_VALUES = ["OPAQUE", "TRANSPARENT"] as const;

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomChoice<T>(arr: T[]): T {
  return arr[randomInt(0, arr.length - 1)]!;
}

function getRangeForTimeRange(timeRange: TimeRange): {
  start: DateTime;
  end: DateTime;
} {
  const now = DateTime.now();
  switch (timeRange) {
    case "day":
      return {
        start: now.startOf("day"),
        end: now.endOf("day"),
      };
    case "week":
      return {
        start: now.startOf("week"),
        end: now.endOf("week"),
      };
    case "month":
      return {
        start: now.startOf("month"),
        end: now.endOf("month"),
      };
  }
}

export interface LogEntry {
  id: string;
  timestamp: string;
  message: string;
}

export default function ChaosPage() {
  const repository = useStore();
  const queryClient = useQueryClient();
  const { data: calendars = [] } = useCalendars();
  const clearLocal = useClearLocal();
  const [instances, setInstances] = useState<SimulatorInstance[]>([]);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const lastTickAtRef = useRef<Record<string, number>>({});
  const logEndRef = useRef<HTMLDivElement>(null);

  const appendLog = useCallback((message: string) => {
    const now = DateTime.now();
    const timestamp = now.toFormat("MM/dd/yy HH:mm:ss");
    setLog((prev) => [
      ...prev.slice(-499),
      { id: `${Date.now()}-${Math.random()}`, timestamp, message },
    ]);
  }, []);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [log]);

  const runChaosTick = useCallback(
    async (instance: SimulatorInstance) => {
      if (calendars.length === 0) return;
      const calendar = randomChoice(calendars);
      const calendarUrl = calendar.url;
      const { start: rangeStart, end: rangeEnd } = getRangeForTimeRange(
        instance.timeRange,
      );

      const action = randomChoice<"create" | "delete" | "update">([
        "create",
        "delete",
        "update",
      ]);

      try {
        if (action === "create") {
          const durationMinutes = randomInt(15, 120);
          const rangeDuration = rangeEnd.diff(rangeStart).as("minutes");
          const maxStart = Math.max(0, rangeDuration - durationMinutes);
          const startMinutes = randomInt(0, Math.floor(maxStart));
          const start = rangeStart.plus({ minutes: startMinutes });
          const end = start.plus({ minutes: durationMinutes });
          const title = `${randomChoice(CHAOS_TITLES)} ${randomInt(1000, 9999)}`;

          const allDay = Math.random() > 0.7;
          const eventClass = randomChoice([...EVENT_CLASSES]);
          const transp = randomChoice([...TRANSP_VALUES]);

          if (instance.createViaApi) {
            const result = executeCreateEvent({
              calendarUrl,
              title,
              start,
              end,
              allDay,
              class: eventClass,
              transp,
            });
            if (!result.success || !result.vevent) return;
            const vevent = result.vevent;
            const uid = getEventUid(vevent);
            const icalData = veventToICalString(vevent);
            const opId = generateId();
            const idempotencyKey = `${uid}-create-${Date.now()}`;
            try {
              const res = await fetch("/api/sync/push", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  operations: [
                    {
                      id: opId,
                      entityType: "event",
                      entityId: uid,
                      operation: "create",
                      payload: icalData,
                      idempotencyKey,
                      calendarUrl,
                    },
                  ],
                }),
              });
              const data = (await res.json()) as {
                success?: boolean;
                processed?: string[];
                failed?: Array<{ operationId: string; error: string }>;
                error?: string;
              };
              if (res.ok && data.processed?.includes(opId)) {
                appendLog(`${title} Created (via sync push)`);
                queryClient.invalidateQueries({ queryKey: ["events"] });
              } else {
                const err =
                  data.failed?.[0]?.error ??
                  data.error ??
                  `${res.status}: ${res.statusText}`;
                throw new Error(err);
              }
            } catch (fetchErr) {
              const msg =
                fetchErr instanceof Error ? fetchErr.message : String(fetchErr);
              if (
                msg === "Failed to fetch" ||
                msg.includes("CONNECTION_REFUSED") ||
                msg.includes("NetworkError")
              ) {
                throw new Error(
                  "Sync push failed. Check CalDAV config (CALDAV_URL, CALDAV_USERNAME, CALDAV_PASSWORD) and that the CalDAV server is running.",
                );
              }
              throw fetchErr;
            }
          } else {
            const result = executeCreateEvent({
              calendarUrl,
              title,
              start,
              end,
              allDay,
              class: eventClass,
              transp,
            });
            if (result.success && result.vevent) {
              await repository.createEvent(result.vevent, calendarUrl);
              appendLog(`${getEventSummary(result.vevent)} Created`);
              queryClient.invalidateQueries({ queryKey: ["events"] });
            }
          }
        } else if (action === "delete" || action === "update") {
          const calendarEvents =
            await repository.getEventsByCalendar(calendarUrl);
          const inRange = calendarEvents.filter((e) => {
            const start = getEventStart(e);
            const end = getEventEnd(e);
            return start < rangeEnd && end > rangeStart;
          });
          if (inRange.length === 0) return;
          const vevent = randomChoice(inRange);
          const uid = getEventUid(vevent);

          if (action === "delete") {
            const db = getDatabase();
            const record = await db.events.get(uid);
            if (record) {
              await db.events.delete(uid);
              await removeEventByDay(db, uid);
              appendLog(`${getEventSummary(vevent)} Deleted`);
              queryClient.invalidateQueries({ queryKey: ["events"] });
            }
          } else {
            const db = getDatabase();
            const record = await db.events.get(uid);
            if (!record) return;
            // Re-parse so we have a proper ical.js Component with clone() (prototype can be lost when passing through repository)
            const veventFromDb = parseICalString(record.icalData);
            const changeTitle = Math.random() > 0.5;
            const changeTime = !changeTitle || Math.random() > 0.5;
            const changeMeta = Math.random() > 0.5;
            const updates: {
              title?: string;
              start?: DateTime;
              end?: DateTime;
              allDay?: boolean;
              class?: (typeof EVENT_CLASSES)[number];
              transp?: (typeof TRANSP_VALUES)[number];
            } = {};
            if (changeTitle) {
              updates.title = `${randomChoice(CHAOS_TITLES)} ${randomInt(100, 999)}`;
            }
            if (changeTime) {
              const oldStart = getEventStart(veventFromDb);
              const oldEnd = getEventEnd(veventFromDb);
              const duration = oldEnd.diff(oldStart).as("minutes");
              const rangeDuration = rangeEnd.diff(rangeStart).as("minutes");
              const maxStart = Math.max(0, rangeDuration - duration);
              const startMinutes = randomInt(0, Math.floor(maxStart));
              updates.start = rangeStart.plus({ minutes: startMinutes });
              updates.end = updates.start.plus({ minutes: duration });
            }
            if (changeMeta) {
              updates.allDay = Math.random() > 0.7;
              updates.class = randomChoice([...EVENT_CLASSES]);
              updates.transp = randomChoice([...TRANSP_VALUES]);
            }
            const hasAnyUpdate =
              updates.title !== undefined ||
              updates.start !== undefined ||
              updates.allDay !== undefined ||
              updates.class !== undefined ||
              updates.transp !== undefined;
            if (!hasAnyUpdate) {
              updates.title = `${randomChoice(CHAOS_TITLES)} ${randomInt(100, 999)}`;
            }
            const result = executeUpdateEvent({
              vevent: veventFromDb,
              updates: {
                ...(updates.title && { title: updates.title }),
                ...(updates.start && { start: updates.start }),
                ...(updates.end && { end: updates.end }),
                ...(updates.allDay !== undefined && { allDay: updates.allDay }),
                ...(updates.class && { class: updates.class }),
                ...(updates.transp && { transp: updates.transp }),
              },
            });
            if (result.success && result.vevent) {
              const url = record.url ?? record.calendarUrl;
              await repository.updateEvent(result.vevent, url);
              appendLog(`${getEventSummary(result.vevent)} Updated`);
              queryClient.invalidateQueries({ queryKey: ["events"] });
            }
          }
        }
      } catch (err) {
        appendLog(
          `Error (${action}): ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    },
    [calendars, repository, appendLog, queryClient],
  );

  // Update "now" for progress bars and drive per-instance ticks
  useEffect(() => {
    if (instances.length === 0) return;
    const interval = setInterval(() => {
      const t = Date.now();
      setNow(t);
      instances.forEach((instance) => {
        if (instance.intervalMs === null) return; // Never (paused)
        const interval = instance.intervalMs;
        const last = lastTickAtRef.current[instance.id] ?? t;
        if (t - last >= interval) {
          lastTickAtRef.current[instance.id] = t;
          runChaosTick(instance);
        }
      });
    }, TICK_UPDATE_MS);
    return () => clearInterval(interval);
  }, [instances, runChaosTick]);

  const addInstance = () => {
    const id = `inst-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    lastTickAtRef.current[id] = Date.now();
    setInstances((prev) => [
      ...prev,
      {
        id,
        timeRange: "week",
        intervalMs: DEFAULT_INTERVAL_MS,
        createViaApi: false,
      },
    ]);
  };

  const removeInstance = (id: string) => {
    setInstances((prev) => prev.filter((i) => i.id !== id));
  };

  const updateInstance = (
    id: string,
    patch: Partial<
      Pick<SimulatorInstance, "timeRange" | "intervalMs" | "createViaApi">
    >,
  ) => {
    setInstances((prev) =>
      prev.map((i) => (i.id === id ? { ...i, ...patch } : i)),
    );
  };

  const getProgressPercent = useCallback(
    (inst: SimulatorInstance) => {
      if (inst.intervalMs === null) return 0; // Paused
      const last = lastTickAtRef.current[inst.id] ?? now;
      const elapsed = now - last;
      return Math.min(100, (elapsed / inst.intervalMs) * 100);
    },
    [now],
  );

  const intervalToSliderValue = (intervalMs: number | null | undefined) => {
    if (intervalMs === null) return SLIDER_NEVER_INDEX;
    const idx = Math.round(
      ((intervalMs ?? DEFAULT_INTERVAL_MS) - MIN_INTERVAL_MS) /
        INTERVAL_STEP_MS,
    );
    return Math.min(idx, SLIDER_NEVER_INDEX - 1);
  };

  const sliderValueToInterval = (value: number): number | null =>
    value >= SLIDER_NEVER_INDEX
      ? null
      : MIN_INTERVAL_MS + value * INTERVAL_STEP_MS;

  return (
    <div className="flex h-screen flex-col bg-background">
      <header className="flex items-start justify-between gap-4 border-b border-border px-4 py-3">
        <div>
          <h1 className="text-lg font-semibold text-foreground">
            Chaos simulation
          </h1>
          <p className="text-sm text-muted-foreground">
            It's a cruel and random world, but the chaos is all so beautiful.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => clearLocal()}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Local
          </Button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        <div className="flex w-80 shrink-0 flex-col border-r border-border">
          <ScrollArea className="h-full min-h-0 flex-1">
            <div className="flex flex-col gap-4 p-4">
              {calendars.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Add at least one calendar in the main app to simulate events.
                </p>
              )}
              {instances.map((inst) => (
                <div
                  key={inst.id}
                  className="flex flex-col rounded-lg border border-border bg-card overflow-hidden"
                >
                  <Progress
                    value={getProgressPercent(inst)}
                    className="h-1 rounded-none shrink-0"
                  />
                  <div className="flex flex-col gap-2 px-3 pt-3 pb-2">
                    <div className="flex items-center gap-3 min-h-9">
                      <label
                        className="text-xs text-muted-foreground whitespace-nowrap w-[6.5rem] shrink-0"
                        htmlFor={`create-via-${inst.id}`}
                      >
                        Locally create
                      </label>
                      <Switch
                        id={`create-via-${inst.id}`}
                        checked={!(inst.createViaApi ?? false)}
                        onCheckedChange={(checked) =>
                          updateInstance(inst.id, {
                            createViaApi: !checked,
                          })
                        }
                        className="shrink-0"
                      />
                    </div>
                    <div className="flex items-center gap-3 min-h-9">
                      <span className="text-xs text-muted-foreground whitespace-nowrap w-[6.5rem] shrink-0">
                        Every (
                        {inst.intervalMs === null
                          ? "Never"
                          : `${inst.intervalMs}ms`}
                        )
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={SLIDER_NEVER_INDEX}
                        step={1}
                        value={intervalToSliderValue(inst.intervalMs)}
                        onChange={(e) =>
                          updateInstance(inst.id, {
                            intervalMs: sliderValueToInterval(
                              Number(e.target.value),
                            ),
                          })
                        }
                        className="flex-1 h-2 rounded-full appearance-none bg-muted accent-primary min-w-0"
                      />
                    </div>
                    <div className="flex items-center gap-3 min-h-9">
                      <span className="text-xs text-muted-foreground whitespace-nowrap w-[6.5rem] shrink-0">
                        Within current
                      </span>
                      <Select
                        value={inst.timeRange}
                        onValueChange={(v) =>
                          updateInstance(inst.id, {
                            timeRange: v as TimeRange,
                          })
                        }
                      >
                        <SelectTrigger className="h-9 flex-1 min-w-0 bg-muted/30 border-border font-normal">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TIME_RANGES.map((tr) => (
                            <SelectItem key={tr} value={tr}>
                              {tr.charAt(0).toUpperCase() + tr.slice(1)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="flex justify-start px-3 pb-2">
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      className="gap-1.5"
                      onClick={() => removeInstance(inst.id)}
                      aria-label="Remove simulator"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={addInstance}
              >
                <Plus className="mr-2 h-4 w-4" />
                New
              </Button>
            </div>
          </ScrollArea>
        </div>

        <div className="flex-1 flex flex-col min-w-0">
          <div className="border-b border-border px-4 py-2 text-sm font-medium text-muted-foreground shrink-0">
            Event log
          </div>
          <ScrollArea className={cn("flex-1 min-h-0 bg-muted/30")}>
            <div className="p-4 font-mono text-sm">
              {log.length === 0 && (
                <p className="text-muted-foreground">
                  Add a simulator to see events here.
                </p>
              )}
              {log.map((entry) => (
                <div
                  key={entry.id}
                  className="text-foreground/90"
                >{`${entry.timestamp} - ${entry.message}`}</div>
              ))}
              <div ref={logEndRef} />
            </div>
          </ScrollArea>
        </div>
      </div>
    </div>
  );
}
