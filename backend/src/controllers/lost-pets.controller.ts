import type { Context } from "hono";
import { uploadImage, generateImageKey } from "../services/storage.service.js";
import { saveAiFeatures } from "../services/ai.service.js";
import { getValidation } from "../services/validation-store.js";
import { processForUpload } from "../services/image.service.js";
import { calculateMatches } from "../services/matching.service.js";
import { insertLostPet, getActiveLostPets, getLostPetById as getLostPetByIdFromService, searchActiveLostPets } from "../services/lost-pets.service.js";
import type { CreateLostPetInput, SearchLostPetsInput } from "../schemas/index.js";
import { AppError, ErrorCode, appLogger } from "../errors/index.js";

export async function createLostPet(c: Context, data: CreateLostPetInput) {

  // 1. Verificar token de validación — requerido
  const validation = getValidation(data.validation_token);
  if (!validation) {
    throw new AppError(ErrorCode.VALIDATION, 400, "Token de validación inválido o expirado. Validá la imagen primero.");
  }

  // 2. Procesar imagen y subir a R2
  const buffer = Buffer.from(await data.image.arrayBuffer());
  const processed = await processForUpload(buffer);
  const key = generateImageKey("lost-pet", `${data.user_id}-${Date.now()}`);
  const imageUrl = await uploadImage(processed, key);

  // 3. Insertar en BD
  const lostPetId = await insertLostPet({
    user_id: data.user_id,
    name: data.name || null,
    species: data.species,
    breed: data.breed || null,
    color_primary: data.color_primary || null,
    color_secondary: data.color_secondary || null,
    size: data.size,
    age_estimate: data.age_estimate || null,
    description: data.description || null,
    last_seen_lat: data.last_seen_lat ?? null,
    last_seen_lng: data.last_seen_lng ?? null,
    last_seen_area: data.last_seen_area || null,
    image_url: imageUrl,
  });

  // 4. Persistir features IA (con la descripción del token) + matches en background
  const aiFromToken = {
    is_real_photo: true,
    quality_score: 100,
    quality_issues: [] as string[],
    species: validation.species ?? data.species,
    breed: validation.breed ?? data.breed ?? "unknown",
    colors: validation.colors ?? [data.color_primary, data.color_secondary].filter(Boolean) as string[],
    size: validation.size ?? data.size,
    markings: "",
    description: validation.description,
    confidence: 100,
  };

  saveAiFeatures("lost_pet", lostPetId, aiFromToken)
    .then(() => calculateMatches(lostPetId))
    .catch((err) => appLogger.error(ErrorCode.AI_ANALYSIS, `lost_pet:${lostPetId}`, err));

  return c.json({ success: true, data: { id: lostPetId, image_url: imageUrl } }, 201);
}

export async function getLostPets(c: Context) {
  const { limit, offset } = c.req.valid("query");
  const rows = await getActiveLostPets(limit, offset);
  return c.json({ success: true, data: rows });
}

export async function searchLostPets(c: Context, data: SearchLostPetsInput) {
  const rows = await searchActiveLostPets(data.q, data.limit, data.offset);
  return c.json({ success: true, data: rows, query: data.q });
}

export async function getLostPetById(c: Context) {
  const id = Number(c.req.param("id"));

  if (!id || isNaN(id)) {
    throw new AppError(ErrorCode.VALIDATION, 400, "Invalid id");
  }

  const pet = await getLostPetByIdFromService(id);

  if (!pet) {
    throw new AppError(ErrorCode.NOT_FOUND, 404, "Lost pet not found");
  }

  return c.json({ success: true, data: pet });
}
