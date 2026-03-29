import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { secureHeaders } from "hono/secure-headers";
import { bodyLimit } from "hono/body-limit";

export const loggerMiddleware = logger();

export const secureHeadersMiddleware = secureHeaders();

export const corsMiddleware = cors({
  origin: process.env.CORS_ORIGIN ?? "*",
  allowMethods: ["GET", "POST", "OPTIONS"],
  allowHeaders: ["Content-Type", "Authorization"],
});

export const bodyLimitMiddleware = bodyLimit({
  maxSize: 10 * 1024 * 1024, // 10MB
  onError: (c) =>
    c.json({ success: false, error: "File too large (max 10MB)" }, 413),
});
