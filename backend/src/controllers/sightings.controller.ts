import type { Context } from "hono";
import { uploadImage, generateImageKey } from "../services/storage.service.js";
import { saveAiFeatures } from "../services/ai.service.js";
import { getValidation } from "../services/validation-store.js";
import { processForUpload } from "../services/image.service.js";
import { calculateMatchesForSighting } from "../services/matching.service.js";
import { insertSighting, getActiveSightings } from "../services/sightings.service.js";
import type { CreateSightingInput } from "../schemas/index.js";
import { AppError, appLogger, ErrorCode } from "../errors/index.js";

export async function createSighting(c: Context, data: CreateSightingInput) {

  // 1. Verificar token de validación — requerido
  const validation = getValidation(data.validation_token);
  if (!validation) {
    throw new AppError(ErrorCode.VALIDATION, 400, "Token de validación inválido o expirado. Validá la imagen primero.");
  }

  // 2. Procesar imagen y subir a R2
  const buffer = Buffer.from(await data.image.arrayBuffer());
  const processed = await processForUpload(buffer);
  const key = generateImageKey("sighting", Date.now());
  const imageUrl = await uploadImage(processed, key);

  // 3. Insertar en BD
  const sightingId = await insertSighting({
    reporter_name: data.reporter_name || null,
    reporter_phone: data.reporter_phone || null,
    species: data.species ?? "perro",
    breed: data.breed || null,
    color_primary: data.color_primary || null,
    color_secondary: data.color_secondary || null,
    size: data.size ?? "medium",
    description: data.description || null,
    seen_lat: data.seen_lat ?? null,
    seen_lng: data.seen_lng ?? null,
    seen_area: data.seen_area || null,
    image_url: imageUrl,
  });

  // 4. Persistir features IA (con descripción del token) + matching en background
  const aiFromToken = {
    is_real_photo: true,
    quality_score: 100,
    quality_issues: [] as string[],
    species: data.species ?? "perro",
    breed: data.breed ?? "unknown",
    colors: [data.color_primary, data.color_secondary].filter(Boolean) as string[],
    size: data.size ?? "medium",
    markings: "",
    description: validation.description,
    confidence: 100,
  };

  saveAiFeatures("sighting", sightingId, aiFromToken)
    .then(() => calculateMatchesForSighting(sightingId))
    .catch((err) => appLogger.error(ErrorCode.AI_ANALYSIS, `sighting:${sightingId}`, err));

  return c.json({ success: true, data: { id: sightingId, image_url: imageUrl } }, 201);
}

export async function getSightings(c: Context) {
  const { limit, offset } = c.req.valid("query");
  const rows = await getActiveSightings(limit, offset);
  return c.json({ success: true, data: rows });
}
