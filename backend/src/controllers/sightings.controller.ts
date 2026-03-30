import type { Context } from "hono";
import { uploadImage, generateImageKey } from "../services/storage.service.js";
import { saveAiFeatures } from "../services/ai.service.js";
import { processPetIntake } from "../services/pet-intake.service.js";
import { calculateMatchesForSighting } from "../services/matching.service.js";
import { insertSighting, getActiveSightings } from "../services/sightings.service.js";
import type { CreateSightingInput } from "../schemas/index.js";
import { appLogger, ErrorCode } from "../errors/index.js";

export async function createSighting(c: Context, data: CreateSightingInput) {

  // 1. Validar imagen y obtener resultado de IA (quality check + process + AI analysis)
  const { processed, ai } = await processPetIntake(data.image, data.validation_token);

  // 2. Upload a R2 — solo si la IA confirmó que es una mascota válida
  const key = generateImageKey("sighting", Date.now());
  const imageUrl = await uploadImage(processed, key);

  // 4. Insertar en BD
  const sightingId = await insertSighting({
    reporter_name: data.reporter_name || null,
    reporter_phone: data.reporter_phone || null,
    species: data.species ?? ai.species,
    breed: data.breed || ai.breed || null,
    color_primary: data.color_primary || ai.colors[0] || null,
    color_secondary: data.color_secondary || ai.colors[1] || null,
    size: data.size ?? ai.size,
    description: data.description || null,
    seen_lat: data.seen_lat ?? null,
    seen_lng: data.seen_lng ?? null,
    seen_area: data.seen_area || null,
    image_url: imageUrl,
  });

  // 5. Persistir features IA + matching en background (ya tenemos el análisis)
  saveAiFeatures("sighting", sightingId, ai)
    .then(() => calculateMatchesForSighting(sightingId))
    .catch((err) => appLogger.error(ErrorCode.AI_ANALYSIS, `sighting:${sightingId}`, err));

  return c.json({ success: true, data: { id: sightingId, image_url: imageUrl } }, 201);
}

export async function getSightings(c: Context) {
  const { limit, offset } = c.req.valid("query");
  const rows = await getActiveSightings(limit, offset);
  return c.json({ success: true, data: rows });
}
