import { z } from "zod";

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

const imageField = z
  .custom<File>((v) => v instanceof File, "Image is required")
  .refine(
    (f) => ALLOWED_MIME_TYPES.includes(f.type),
    "Only JPEG, PNG, WebP, or HEIC images are allowed"
  );

const optNum = z
  .string()
  .transform((v) => (v ? Number(v) : undefined))
  .optional();

export const createLostPetSchema = z.object({
  image: imageField,
  user_id: z
    .string({ error: "user_id is required" })
    .transform(Number)
    .pipe(z.number().positive("user_id must be a positive number")),
  species: z.enum(["dog", "cat", "other"]),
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
});

export const createSightingSchema = z.object({
  image: imageField,
  species: z.enum(["dog", "cat", "other"]),
  size: z.enum(["small", "medium", "large"]),
  reporter_name: z.string().optional(),
  reporter_phone: z.string().optional(),
  breed: z.string().optional(),
  color_primary: z.string().optional(),
  color_secondary: z.string().optional(),
  description: z.string().optional(),
  seen_area: z.string().optional(),
  seen_lat: optNum,
  seen_lng: optNum,
});

export type CreateLostPetInput = z.infer<typeof createLostPetSchema>;
export type CreateSightingInput = z.infer<typeof createSightingSchema>;
