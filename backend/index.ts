import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { db } from "./src/db/connection";
import { lostPetsRouter } from "./src/routes/lost-pets.routes";
import { sightingsRouter } from "./src/routes/sightings.routes";
import { matchesRouter } from "./src/routes/matches.routes";
import {
  loggerMiddleware,
  secureHeadersMiddleware,
  corsMiddleware,
  bodyLimitMiddleware,
  generalLimiter,
} from "./src/middleware/index";

const app = new Hono();

// Middleware stack — orden importa
app.use("*", loggerMiddleware);
app.use("*", secureHeadersMiddleware);
app.use("*", corsMiddleware);
app.use("/api/*", generalLimiter);
app.use("/api/*", bodyLimitMiddleware);

// Error handler global
app.onError((err, c) => {
  if (err instanceof HTTPException) return err.getResponse();
  console.error("[ERROR]", err);
  return c.json({ success: false, error: "Internal Server Error" }, 500);
});

app.notFound((c) => c.json({ success: false, error: "Route not found" }, 404));

app.get("/health", async (c) => {
  try {
    await db.query("SELECT 1");
    return c.json({ status: "ok", db: "connected" });
  } catch {
    return c.json({ status: "error", db: "disconnected" }, 500);
  }
});

app.route("/api/lost-pets", lostPetsRouter);
app.route("/api/sightings", sightingsRouter);
app.route("/api/matches", matchesRouter);

export default {
  port: Number(process.env.PORT ?? 3000),
  fetch: app.fetch,
};
