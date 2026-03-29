import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { createLostPet, getLostPets, getLostPetById } from "../controllers/lost-pets.controller.js";
import { createLostPetSchema, paginationSchema } from "../schemas/index.js";
import { uploadLimiter } from "../middleware/index.js";

export const lostPetsRouter = new Hono();

lostPetsRouter.get("/", zValidator("query", paginationSchema), getLostPets);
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
