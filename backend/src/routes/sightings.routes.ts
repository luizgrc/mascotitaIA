import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { createSighting, getSightings } from "../controllers/sightings.controller.js";
import { createSightingSchema, paginationSchema } from "../schemas/index.js";
import { uploadLimiter } from "../middleware/index.js";

export const sightingsRouter = new Hono();

sightingsRouter.get("/", zValidator("query", paginationSchema), getSightings);
sightingsRouter.post(
  "/",
  uploadLimiter,
  zValidator("form", createSightingSchema, (result, c) => {
    if (!result.success) {
      const message = result.error.issues[0]?.message ?? "Invalid input";
      return c.json({ success: false, error: message }, 400);
    }
  }),
  (c) => createSighting(c, c.req.valid("form"))
);
