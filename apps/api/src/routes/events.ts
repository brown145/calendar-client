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
    const event = req.body as typeof req.body & {
      id: string;
      calendarId: string;
      title: string;
      start: string;
      end: string;
    };

    if (!event.id || !event.calendarId || !event.title || !event.start || !event.end) {
      res.status(400).json({ error: "Invalid event data" });
      return;
    }

    store.createEvent(event);
    res.status(201).json({ event });
  });
}
