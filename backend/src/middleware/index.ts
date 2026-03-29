import type { Context } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { secureHeaders } from "hono/secure-headers";
import { bodyLimit } from "hono/body-limit";
import { rateLimiter } from "hono-rate-limiter";
import { env } from "../config/env";

export const loggerMiddleware = logger();

export const secureHeadersMiddleware = secureHeaders();

export const corsMiddleware = cors({
  origin: env.CORS_ORIGIN,
  allowMethods: ["GET", "POST", "OPTIONS"],
  allowHeaders: ["Content-Type", "Authorization"],
});

export const bodyLimitMiddleware = bodyLimit({
  maxSize: 10 * 1024 * 1024, // 10MB
  onError: (c) =>
    c.json({ success: false, error: "File too large (max 10MB)" }, 413),
});

const keyGenerator = (c: Context) => {
  const cfConnecting = c.req.header("cf-connecting-ip");
  const xRealIp = c.req.header("x-real-ip");
  const xForwardedFor = c.req.header("x-forwarded-for")?.split(",")[0]?.trim();
  return cfConnecting ?? xRealIp ?? xForwardedFor ?? `unknown-${Math.random()}`;
};

// Límite general: 60 requests/minuto por IP
export const generalLimiter = rateLimiter({
  windowMs: 60 * 1000,
  limit: 60,
  keyGenerator,
  message: { success: false, error: "Too many requests, try again in a minute" },
});

// Límite uploads: 5 requests/minuto por IP (POST con imagen)
export const uploadLimiter = rateLimiter({
  windowMs: 60 * 1000,
  limit: 5,
  keyGenerator,
  message: { success: false, error: "Upload limit reached (5/min), try again later" },
});
