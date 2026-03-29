import type { Context } from "hono";
import { db } from "../db/connection.js";
import { checkImageQuality, processForUpload } from "../services/image.service.js";
import { uploadImage, generateImageKey } from "../services/storage.service.js";
import { analyzeAndSaveFeatures } from "../services/ai.service.js";
import { calculateMatchesForSighting } from "../services/matching.service.js";
import type { CreateSightingInput } from "../schemas/index.js";

export async function createSighting(c: Context, data: CreateSightingInput) {

  // 1. Quality check
  const buffer = Buffer.from(await data.image.arrayBuffer());
  const quality = await checkImageQuality(buffer);

  if (!quality.valid) {
    return c.json({
      success: false,
      error: "Image quality too low",
      quality_score: quality.score,
      quality_issues: quality.issues,
    }, 422);
  }

  // 2. Procesar imagen y subir a R2
  const processed = await processForUpload(buffer);
  const key = generateImageKey("sighting", Date.now());
  const imageUrl = await uploadImage(processed, key);

  // 3. Insertar en BD
  const [result] = await db.query<any>(
    `INSERT INTO sightings
      (reporter_name, reporter_phone, species, breed, color_primary, color_secondary,
       size, description, seen_lat, seen_lng, seen_area, image_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.reporter_name || null, data.reporter_phone || null,
      data.species, data.breed || null,
      data.color_primary || null, data.color_secondary || null,
      data.size, data.description || null,
      data.seen_lat ?? null, data.seen_lng ?? null,
      data.seen_area || null, imageUrl,
    ]
  );

  const sightingId = result.insertId;

  // 4. Análisis IA en background + matching eficiente (2 queries, no N)
  analyzeAndSaveFeatures("sighting", sightingId, processed)
    .then(() => calculateMatchesForSighting(sightingId))
    .catch((err) => console.error("[AI background] sighting", sightingId, err));

  return c.json({ success: true, data: { id: sightingId, image_url: imageUrl } }, 201);
}

export async function getSightings(c: Context) {
  const [rows] = await db.query<any[]>(
    `SELECT s.*, af.ai_description, af.confidence
     FROM sightings s
     LEFT JOIN ai_features af ON af.entity_type = 'sighting' AND af.entity_id = s.id
     ORDER BY s.created_at DESC
     LIMIT 50`
  );
  return c.json({ success: true, data: rows });
}
