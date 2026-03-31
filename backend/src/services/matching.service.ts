import { db } from "../db/connection.js";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import type { AiAnalysisResult, Match, MatchCandidate, MatchWithSighting, PetWithAiFeatures, SightingWithAiFeatures } from "../types/index.js";
import { generateEmbedding } from "./ai.service.js";

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

interface MatchScore {
  sighting_id: number;
  score: number;
  breakdown: {
    species: number;
    breed: number;
    color: number;
    size: number;
  };
}

// Calcula matches para una mascota perdida contra todos los avistamientos
export async function calculateMatches(lostPetId: number): Promise<void> {
  // Traer la mascota perdida con sus features de IA
  const [lostPets] = await db.query<RowDataPacket[]>(
    `SELECT lp.*, af.ai_species, af.ai_breed, af.ai_colors, af.ai_size
     FROM lost_pets lp
     LEFT JOIN ai_features af ON af.entity_type = 'lost_pet' AND af.entity_id = lp.id
     WHERE lp.id = ? AND lp.status = 'active'`,
    [lostPetId]
  );

  if (!lostPets.length) return;
  const pet = lostPets[0] as unknown as PetWithAiFeatures;

  // Traer avistamientos activos (últimos 30 días) con sus features
  const [sightings] = await db.query<RowDataPacket[]>(
    `SELECT s.*, af.ai_species, af.ai_breed, af.ai_colors, af.ai_size
     FROM sightings s
     LEFT JOIN ai_features af ON af.entity_type = 'sighting' AND af.entity_id = s.id
     WHERE s.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
     LIMIT 1000`
  );

  const scores: MatchScore[] = [];

  for (const sighting of sightings) {
    const score = computeScore(pet, sighting as unknown as SightingWithAiFeatures);
    if (score.score >= 40) {
      scores.push({ sighting_id: sighting.id, ...score });
    }
  }

  if (!scores.length) return;

  // Insertar matches (ignorar duplicados)
  const values = scores.map((s) => [
    lostPetId,
    s.sighting_id,
    s.score,
    JSON.stringify(s.breakdown),
  ]);

  await db.query<ResultSetHeader>(
    `INSERT IGNORE INTO matches (lost_pet_id, sighting_id, score, score_breakdown)
     VALUES ?`,
    [values]
  );
}

export function computeScore(
  pet: PetWithAiFeatures,
  sighting: SightingWithAiFeatures
): Omit<MatchScore, "sighting_id"> {
  const breakdown = { species: 0, breed: 0, color: 0, size: 0 };

  // Especie: peso 40 — si no coincide, score 0 directamente
  const petSpecies = pet.ai_species ?? pet.species;
  const sightSpecies = sighting.ai_species ?? sighting.species;
  if (petSpecies === sightSpecies) {
    breakdown.species = 40;
  } else {
    return { score: 0, breakdown };
  }

  // Raza: peso 20
  const petBreed = (pet.ai_breed ?? pet.breed ?? "").toLowerCase().trim();
  const sightBreed = (sighting.ai_breed ?? sighting.breed ?? "").toLowerCase().trim();
  if (petBreed && sightBreed && petBreed !== "unknown" && sightBreed !== "unknown") {
    if (petBreed === sightBreed) {
      breakdown.breed = 20;
    } else if (petBreed.includes(sightBreed) || sightBreed.includes(petBreed)) {
      breakdown.breed = 12; // coincidencia parcial (ej: "golden" dentro de "golden retriever")
    } else {
      breakdown.breed = 0;
    }
  } else {
    breakdown.breed = 5; // sin info suficiente → puntaje neutro
  }

  // Color: peso 25
  const petColors: string[] = parseColors(pet.ai_colors ?? pet.color_primary);
  const sightColors: string[] = parseColors(sighting.ai_colors ?? sighting.color_primary);
  if (petColors.length > 0 && sightColors.length > 0) {
    const matched = petColors.filter((pc) =>
      sightColors.some((sc) => pc === sc || pc.includes(sc) || sc.includes(pc))
    );
    if (matched.length > 0) {
      // Puntaje proporcional: match completo = 25, parcial = proporcional
      const ratio = matched.length / Math.min(petColors.length, sightColors.length);
      breakdown.color = Math.round(25 * Math.min(1, ratio));
    }
  } else {
    breakdown.color = 8; // sin info de color en alguno → puntaje neutro
  }

  // Tamaño: peso 15
  const petSize = pet.ai_size ?? pet.size;
  const sightSize = sighting.ai_size ?? sighting.size;
  breakdown.size = petSize === sightSize ? 15 : 0;

  const score = breakdown.species + breakdown.breed + breakdown.color + breakdown.size;
  return { score, breakdown };
}

function parseColors(raw: string | string[] | null | undefined): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map((c: string) => c.toLowerCase());
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map((c: string) => c.toLowerCase()) : [raw.toLowerCase()];
    } catch {
      return [raw.toLowerCase()];
    }
  }
  return [];
}

// Calcula matches para un avistamiento contra todas las mascotas perdidas activas
// 2 queries totales — sin importar cuántas mascotas haya
export async function calculateMatchesForSighting(sightingId: number): Promise<void> {
  const [sightings] = await db.query<RowDataPacket[]>(
    `SELECT s.*, af.ai_species, af.ai_breed, af.ai_colors, af.ai_size
     FROM sightings s
     LEFT JOIN ai_features af ON af.entity_type = 'sighting' AND af.entity_id = s.id
     WHERE s.id = ?`,
    [sightingId]
  );

  if (!sightings.length) return;
  const sighting = sightings[0] as unknown as SightingWithAiFeatures;

  const [lostPets] = await db.query<RowDataPacket[]>(
    `SELECT lp.*, af.ai_species, af.ai_breed, af.ai_colors, af.ai_size
     FROM lost_pets lp
     LEFT JOIN ai_features af ON af.entity_type = 'lost_pet' AND af.entity_id = lp.id
     WHERE lp.status = 'active'
     LIMIT 1000`
  );

  const scores: Array<{ lost_pet_id: number; score: number; breakdown: object }> = [];

  for (const pet of lostPets) {
    const result = computeScore(pet as unknown as PetWithAiFeatures, sighting);
    if (result.score >= 40) {
      scores.push({ lost_pet_id: pet.id, ...result });
    }
  }

  if (!scores.length) return;

  const values = scores.map((s) => [
    s.lost_pet_id,
    sightingId,
    s.score,
    JSON.stringify(s.breakdown),
  ]);

  await db.query<ResultSetHeader>(
    `INSERT IGNORE INTO matches (lost_pet_id, sighting_id, score, score_breakdown)
     VALUES ?`,
    [values]
  );
}

// Calcula matches en memoria usando features de IA ya analizadas — sin persistir nada en BD
export async function findMatchCandidates(ai: AiAnalysisResult): Promise<MatchCandidate[]> {
  const sightingFeatures: SightingWithAiFeatures = {
    id: 0,
    species: ai.species,
    breed: ai.breed !== "unknown" ? ai.breed : null,
    color_primary: ai.colors[0] ?? null,
    ai_species: ai.species,
    ai_breed: ai.breed !== "unknown" ? ai.breed : null,
    ai_colors: JSON.stringify(ai.colors),
    ai_size: ai.size,
  };

  // Generar embedding del avistamiento en paralelo con la query a BD
  const [sightingEmbedding, [lostPets]] = await Promise.all([
    ai.description
      ? generateEmbedding(ai.description).catch(() => null)
      : Promise.resolve(null),
    db.query<RowDataPacket[]>(
      `SELECT lp.id, lp.name, lp.species, lp.image_url,
              lp.last_seen_area, lp.last_seen_lat, lp.last_seen_lng,
              lp.description, lp.created_at,
              af.ai_species, af.ai_breed, af.ai_colors, af.ai_size, af.embedding, af.ai_description
       FROM lost_pets lp
       LEFT JOIN ai_features af ON af.entity_type = 'lost_pet' AND af.entity_id = lp.id
       WHERE lp.status = 'active'
       LIMIT 1000`
    ),
  ]);

  const candidates: MatchCandidate[] = [];

  for (const pet of lostPets) {
    const structural = computeScore(pet as unknown as PetWithAiFeatures, sightingFeatures);
    if (structural.score === 0) continue; // especie no coincide — descartado

    let finalScore = structural.score;

    // Descripción idéntica → misma imagen/análisis → 100% sin depender de embeddings
    const petDesc = (pet.ai_description as string | null)?.trim();
    if (petDesc && ai.description && petDesc === ai.description.trim()) {
      finalScore = 100;
    } else if (sightingEmbedding) {
      try {
        // Si el pet no tiene embedding guardado, generarlo on-the-fly desde ai_description
        let petEmbedding: number[] | null = null;
        if (pet.embedding) {
          petEmbedding = JSON.parse(pet.embedding as string) as number[];
        } else if (petDesc) {
          petEmbedding = await generateEmbedding(petDesc).catch(() => null);
        }

        if (petEmbedding) {
          const similarity = cosineSimilarity(sightingEmbedding, petEmbedding);
          // Similarity muy alta → prácticamente la misma descripción → 100%
          if (similarity >= 0.99) {
            finalScore = 100;
          } else {
            const semanticScore = Math.round(Math.max(0, similarity) * 100);
            // 30% estructural + 70% semántico — la descripción es más rica que los campos discretos
            finalScore = Math.round(0.3 * structural.score + 0.7 * semanticScore);
          }
        }
      } catch {
        // Fallback: usar solo score estructural
      }
    }

    if (finalScore >= 30) {
      candidates.push({
        lost_pet_id: pet.id as number,
        score: Math.min(100, finalScore),
        breakdown: structural.breakdown,
        name: (pet.name as string | null) ?? null,
        species: pet.species as string,
        image_url: pet.image_url as string,
        last_seen_area: (pet.last_seen_area as string | null) ?? null,
        last_seen_lat: (pet.last_seen_lat as number | null) ?? null,
        last_seen_lng: (pet.last_seen_lng as number | null) ?? null,
        description: (pet.description as string | null) ?? null,
        created_at: pet.created_at as Date,
      });
    }
  }

  return candidates.sort((a, b) => b.score - a.score);
}

export async function getMatchesForLostPet(lostPetId: number): Promise<MatchWithSighting[]> {
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT m.*,
            s.seen_area, s.seen_lat, s.seen_lng, s.image_url as sighting_image,
            s.reporter_name, s.created_at as sighting_date
     FROM matches m
     JOIN sightings s ON s.id = m.sighting_id
     WHERE m.lost_pet_id = ?
     ORDER BY m.score DESC
     LIMIT 100`,
    [lostPetId]
  );
  return rows as MatchWithSighting[];
}
