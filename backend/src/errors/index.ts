import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";

// ─── Catálogo de códigos de error ────────────────────────────────────────────

export const ErrorCode = {
  // Base de datos
  DB_CONNECTION: "DB_CONNECTION",
  DB_QUERY:      "DB_QUERY",

  // Imágenes
  IMAGE_REQUIRED: "IMAGE_REQUIRED",
  IMAGE_QUALITY:  "IMAGE_QUALITY",
  STORAGE_UPLOAD: "STORAGE_UPLOAD",

  // IA
  AI_ANALYSIS:    "AI_ANALYSIS",
  IMAGE_NOT_PET:  "IMAGE_NOT_PET",
  IMAGE_NOT_REAL: "IMAGE_NOT_REAL",

  // Dominio
  NOT_FOUND:  "NOT_FOUND",
  VALIDATION: "VALIDATION",

  // HTTP
  RATE_LIMITED: "RATE_LIMITED",
  INTERNAL:     "INTERNAL",
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

// ─── AppError — HTTPException con código de error ────────────────────────────

export class AppError extends HTTPException {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, status: ContentfulStatusCode, message: string) {
    super(status, { message });
    this.code = code;
  }
}

// ─── Logger estructurado ─────────────────────────────────────────────────────

function extractMessage(err: unknown): string {
  if (err instanceof Error) return err.message || err.constructor.name;
  return String(err);
}

function hasCode(err: unknown): err is { code: string } {
  return err != null && typeof err === "object" && "code" in err;
}

function extractCode(err: unknown): string {
  if (hasCode(err)) {
    return String(err.code);
  }
  return "";
}

function pad(str: string, len: number) {
  return str.padEnd(len);
}

export const appLogger = {
  error(code: ErrorCode, context: string, err?: unknown) {
    const ts = new Date().toISOString();
    const errCode = err ? extractCode(err) : "";
    const msg = err ? extractMessage(err) : "";
    const detail = errCode ? `${errCode} — ${msg}` : msg;
    console.error(`[${ts}] ERROR ${pad(code, 16)} | ${context}${detail ? ` | ${detail}` : ""}`);
  },

  warn(code: ErrorCode, context: string, message: string) {
    const ts = new Date().toISOString();
    console.warn(`[${ts}] WARN  ${pad(code, 16)} | ${context} | ${message}`);
  },

  info(context: string, message: string) {
    const ts = new Date().toISOString();
    console.log(`[${ts}] INFO  ${"".padEnd(16)} | ${context} | ${message}`);
  },
};
