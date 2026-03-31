import { z } from "zod";

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

const imageField = z
  .custom<File>((v) => v instanceof File, "Image is required")
  .refine(
    (f) => ALLOWED_MIME_TYPES.includes(f.type),
    "Only JPEG, PNG, WebP, or HEIC images are allowed"
  );

// Usado por POST /api/validate-image
export const validateImageSchema = z.object({
  image: imageField,
});

const optNum = z
  .string()
  .transform((v) => {
    if (!v || v === "") return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  })
  .optional();

export const createLostPetSchema = z.object({
  image: imageField,
  user_id: z
    .string({ error: "user_id is required" })
    .transform(Number)
    .pipe(z.number().positive("user_id must be a positive number")),
  species: z.enum(["perro", "gato", "otro"]),
  size: z.enum(["small", "medium", "large"]),
  name: z.string().optional(),
  breed: z.string().optional(),
  color_primary: z.string().optional(),
  color_secondary: z.string().optional(),
  age_estimate: z.string().optional(),
  description: z.string().optional(),
  last_seen_area: z.string().optional(),
  last_seen_lat: optNum,
  last_seen_lng: optNum,
  validation_token: z.string().min(1, "validation_token is required"),
});

export const createSightingSchema = z.object({
  image: imageField,
  species: z.enum(["perro", "gato", "otro"]).optional(),
  size: z.enum(["small", "medium", "large"]).optional(),
  reporter_name: z.string().optional(),
  reporter_phone: z.string().optional(),
  breed: z.string().optional(),
  color_primary: z.string().optional(),
  color_secondary: z.string().optional(),
  description: z.string().optional(),
  seen_area: z.string().optional(),
  seen_lat: optNum,
  seen_lng: optNum,
  validation_token: z.string().min(1, "validation_token is required"),
});

export const paginationSchema = z.object({
  limit: z.coerce.number().int().positive().max(100).optional().default(50),
  offset: z.coerce.number().int().nonnegative().optional().default(0),
});


export const searchLostPetsSchema = z.object({
  q: z.string().min(1, "Search query is required").max(200, "Query too long"),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
  offset: z.coerce.number().int().nonnegative().optional().default(0),
});

export type ValidateImageInput = z.infer<typeof validateImageSchema>;
export type CreateLostPetInput = z.infer<typeof createLostPetSchema>;
export type CreateSightingInput = z.infer<typeof createSightingSchema>;
export type PaginationInput = z.infer<typeof paginationSchema>;
export type SearchLostPetsInput = z.infer<typeof searchLostPetsSchema>;
