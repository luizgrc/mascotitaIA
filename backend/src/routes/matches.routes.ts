import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { getMatches, triggerMatching } from "../controllers/matches.controller.js";
import { calculateMatchesSchema } from "../schemas/index.js";

export const matchesRouter = new Hono();

matchesRouter.get("/:lostPetId", getMatches);
matchesRouter.post(
  "/calculate",
  zValidator("json", calculateMatchesSchema, (result, c) => {
    if (!result.success) {
      const message = result.error.issues[0]?.message ?? "Invalid input";
      return c.json({ success: false, error: message }, 400);
    }
  }),
  triggerMatching
);
