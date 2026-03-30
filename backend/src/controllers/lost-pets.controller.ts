import type { Context } from "hono";
import { uploadImage, generateImageKey } from "../services/storage.service.js";
import { saveAiFeatures } from "../services/ai.service.js";
import { processPetIntake } from "../services/pet-intake.service.js";
import { calculateMatches } from "../services/matching.service.js";
import { insertLostPet, getActiveLostPets, getLostPetById as getLostPetByIdFromService, searchActiveLostPets } from "../services/lost-pets.service.js";
import type { CreateLostPetInput, SearchLostPetsInput } from "../schemas/index.js";
import { AppError, ErrorCode, appLogger } from "../errors/index.js";

export async function createLostPet(c: Context, data: CreateLostPetInput) {

  // 1. Validar imagen y obtener resultado de IA (quality check + process + AI analysis)
  const { processed, ai } = await processPetIntake(data.image, data.validation_token);

  // 2. Upload a R2 — solo si la IA confirmó que es una mascota válida
  const key = generateImageKey("lost-pet", `${data.user_id}-${Date.now()}`);
  const imageUrl = await uploadImage(processed, key);

  // 4. Insertar en BD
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

  // 5. Persistir features IA + calcular matches en background (ya tenemos el análisis)
  saveAiFeatures("lost_pet", lostPetId, ai)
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
