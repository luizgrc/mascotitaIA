import { z } from "zod";

const envSchema = z.object({
  // Critical — required, no defaults
  R2_ACCOUNT_ID: z.string().min(1),
  R2_ACCESS_KEY_ID: z.string().min(1),
  R2_SECRET_ACCESS_KEY: z.string().min(1),
  R2_BUCKET_NAME: z.string().min(1),
  R2_PUBLIC_URL: z.string().min(1),
  DB_HOST: z.string().min(1),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().min(1),
  DB_NAME: z.string().min(1),

  // AI — at least one required
  GEMINI_API_KEY: z.string().optional(),
  OPENROUTER_API_KEY: z.string().optional(),

  // Optional — with defaults
  PORT: z.coerce.number().int().positive().default(3000),
  CORS_ORIGIN: z.string().default("*"),
  DB_PORT: z.coerce.number().int().positive().default(3306),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error("❌ Invalid environment variables:");
  console.error(result.error.flatten().fieldErrors);
  process.exit(1);
}

// Validate at least one AI provider is configured
if (!result.data.GEMINI_API_KEY && !result.data.OPENROUTER_API_KEY) {
  console.error("❌ At least one AI provider required: GEMINI_API_KEY or OPENROUTER_API_KEY");
  process.exit(1);
}

export const env = result.data;
export type Env = typeof env;
