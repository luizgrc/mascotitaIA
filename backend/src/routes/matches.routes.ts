import { Hono } from "hono";
import { getMatches } from "../controllers/matches.controller.js";

export const matchesRouter = new Hono();

matchesRouter.get("/:lostPetId", getMatches);
