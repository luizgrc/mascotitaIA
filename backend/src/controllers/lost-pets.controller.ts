import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { db } from "../db/connection.js";
import { checkImageQuality, processForUpload } from "../services/image.service.js";
import { uploadImage, generateImageKey } from "../services/storage.service.js";
import { analyzeAndSaveFeatures } from "../services/ai.service.js";
import { calculateMatches } from "../services/matching.service.js";
import type { CreateLostPetInput } from "../schemas/index.js";

export async function createLostPet(c: Context, data: CreateLostPetInput) {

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
  const key = generateImageKey("lost-pet", `${data.user_id}-${Date.now()}`);
  const imageUrl = await uploadImage(processed, key);

  // 3. Insertar en BD
  const [result] = await db.query<any>(
    `INSERT INTO lost_pets
      (user_id, name, species, breed, color_primary, color_secondary, size,
       age_estimate, description, last_seen_lat, last_seen_lng, last_seen_area, image_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.user_id, data.name || null, data.species, data.breed || null,
      data.color_primary || null, data.color_secondary || null, data.size,
      data.age_estimate || null, data.description || null,
      data.last_seen_lat ?? null, data.last_seen_lng ?? null,
      data.last_seen_area || null, imageUrl,
    ]
  );

  const lostPetId = result.insertId;

  // 4. Análisis IA en background (no bloquea la respuesta)
  analyzeAndSaveFeatures("lost_pet", lostPetId, processed)
    .then(() => calculateMatches(lostPetId))
    .catch((err) => console.error("[AI background] lost_pet", lostPetId, err));

  return c.json({ success: true, data: { id: lostPetId, image_url: imageUrl } }, 201);
}

export async function getLostPets(c: Context) {
  const [rows] = await db.query<any[]>(
    `SELECT lp.*, af.ai_description, af.confidence
     FROM lost_pets lp
     LEFT JOIN ai_features af ON af.entity_type = 'lost_pet' AND af.entity_id = lp.id
     WHERE lp.status = 'active'
     ORDER BY lp.created_at DESC
     LIMIT 50`
  );
  return c.json({ success: true, data: rows });
}

export async function getLostPetById(c: Context) {
  const id = Number(c.req.param("id"));

  if (!id || isNaN(id)) {
    throw new HTTPException(400, { message: "Invalid id" });
  }

  const [rows] = await db.query<any[]>(
    `SELECT lp.*, af.ai_species, af.ai_breed, af.ai_colors, af.ai_size,
            af.ai_markings, af.ai_description, af.confidence, af.quality_score
     FROM lost_pets lp
     LEFT JOIN ai_features af ON af.entity_type = 'lost_pet' AND af.entity_id = lp.id
     WHERE lp.id = ?`,
    [id]
  );

  if (!rows.length) {
    throw new HTTPException(404, { message: "Lost pet not found" });
  }

  return c.json({ success: true, data: rows[0] });
}
