import express from "express";
import cors from "cors";
import { getLogger } from "./log/logger";
import { JsonStore } from "./store/jsonStore";
import { IdempotencyCache } from "./idempotency/idempotencyCache";
import { failureSimulation } from "./middleware/failureSimulation";
import { setupSyncRoutes } from "./routes/sync";
import { setupEventRoutes } from "./routes/events";

const logger = getLogger().child({ feature: "api", component: "server" });

const app = express();
const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3334;

// Middleware
app.use(cors());
app.use(express.json());
app.use(failureSimulation);

// Initialize JSON file store
// Data file: data.json (editable while server is running)
// Seed file: data.seed.json (run 'npm run seed' to generate)
const store = new JsonStore();
const idempotencyCache = new IdempotencyCache();

// Routes
app.get("/", (_req, res) => {
  res.json({ message: "Offline Calendar API", version: "0.1.0" });
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

setupSyncRoutes(app, store, idempotencyCache);
setupEventRoutes(app, store);

// Start server
app.listen(port, () => {
  logger.info("API server started", {
    port,
    calendars: store.getAllCalendars().length,
    events: store.getAllEvents().length,
  });
});
