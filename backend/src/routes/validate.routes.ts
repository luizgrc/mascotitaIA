import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { uploadLimiter } from "../middleware/index.js";
import { validateImageSchema } from "../schemas/index.js";
import { validateImage, getValidationResult } from "../controllers/validate.controller.js";

export const validateRouter = new Hono();

validateRouter.post(
  "/validate-image",
  uploadLimiter,
  zValidator("form", validateImageSchema, (result, c) => {
    if (!result.success) {
      return c.json(
        { success: false, error: result.error.issues[0]?.message ?? "Invalid input" },
        400
      );
    }
  }),
  validateImage
);

validateRouter.get("/validations/:token", getValidationResult);
