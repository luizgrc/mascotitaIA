import { Hono } from "hono";
import { getMatches, triggerMatching } from "../controllers/matches.controller.js";

export const matchesRouter = new Hono();

matchesRouter.get("/:lostPetId", getMatches);
matchesRouter.post("/calculate", triggerMatching);
