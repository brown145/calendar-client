import type { Express } from "express";
import type { Store } from "../store/store";

export function setupEventRoutes(app: Express, store: Store): void {
  // GET /events - List all events (for debugging)
  app.get("/events", (_req, res) => {
    const events = store.getAllEvents();
    res.json({ events });
  });

  // GET /events/:id - Get a specific event
  app.get("/events/:id", (req, res) => {
    const event = store.getEvent(req.params.id);
    if (!event) {
      res.status(404).json({ error: "Event not found" });
      return;
    }
    res.json({ event });
  });

  // POST /events - Create an event (for debugging)
  app.post("/events", (req, res) => {
    const body = req.body as Record<string, unknown> & {
      id: string;
      calendarId: string;
      title: string;
      start: string;
      end: string;
      allDay?: boolean;
      description?: string;
      location?: string;
      class?: "PUBLIC" | "PRIVATE" | "CONFIDENTIAL";
      transp?: "OPAQUE" | "TRANSPARENT";
      partstat?: "NEEDS-ACTION" | "ACCEPTED" | "DECLINED" | "TENTATIVE";
    };

    if (!body.id || !body.calendarId || !body.title || !body.start || !body.end) {
      res.status(400).json({ error: "Invalid event data" });
      return;
    }

    const now = new Date().toISOString();
    const event = {
      id: body.id,
      calendarId: body.calendarId,
      title: body.title,
      start: body.start,
      end: body.end,
      allDay: body.allDay ?? false,
      description: body.description,
      location: body.location,
      class: body.class,
      transp: body.transp,
      partstat: body.partstat,
      syncStatus: "pending" as const,
      createdAt: typeof body.createdAt === "string" ? body.createdAt : now,
      updatedAt: typeof body.updatedAt === "string" ? body.updatedAt : now,
    };

    store.createEvent(event);
    res.status(201).json({ event });
  });
}
