import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { createLostPet, getLostPets, getLostPetById } from "../controllers/lost-pets.controller.js";
import { createLostPetSchema } from "../schemas/index.js";

export const lostPetsRouter = new Hono();

lostPetsRouter.get("/", getLostPets);
lostPetsRouter.get("/:id", getLostPetById);
lostPetsRouter.post(
  "/",
  zValidator("form", createLostPetSchema, (result, c) => {
    if (!result.success) {
      const message = result.error.issues[0]?.message ?? "Invalid input";
      return c.json({ success: false, error: message }, 400);
    }
  }),
  createLostPet
);
