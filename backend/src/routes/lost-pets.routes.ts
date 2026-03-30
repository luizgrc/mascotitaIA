import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { createLostPet, getLostPets, getLostPetById, searchLostPets } from "../controllers/lost-pets.controller.js";
import { createLostPetSchema, paginationSchema, searchLostPetsSchema } from "../schemas/index.js";
import { uploadLimiter } from "../middleware/index.js";

export const lostPetsRouter = new Hono();

lostPetsRouter.get("/", zValidator("query", paginationSchema), getLostPets);
lostPetsRouter.get(
  "/search",
  zValidator("query", searchLostPetsSchema, (result, c) => {
    if (!result.success) {
      const message = result.error.issues[0]?.message ?? "Invalid query";
      return c.json({ success: false, error: message }, 400);
    }
  }),
  (c) => searchLostPets(c, c.req.valid("query"))
);
lostPetsRouter.get("/:id", getLostPetById);
lostPetsRouter.post(
  "/",
  uploadLimiter,
  zValidator("form", createLostPetSchema, (result, c) => {
    if (!result.success) {
      const message = result.error.issues[0]?.message ?? "Invalid input";
      return c.json({ success: false, error: message }, 400);
    }
  }),
  (c) => createLostPet(c, c.req.valid("form"))
);
