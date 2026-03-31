import { db } from "../db/connection.js";
import type { ResultSetHeader, RowDataPacket } from "mysql2";

export interface LostPetRow extends RowDataPacket {
  id: number;
  user_id: number;
  name: string | null;
  species: "perro" | "gato" | "otro";
  breed: string | null;
  color_primary: string | null;
  color_secondary: string | null;
  size: "small" | "medium" | "large";
  age_estimate: string | null;
  description: string | null;
  last_seen_lat: number | null;
  last_seen_lng: number | null;
  last_seen_area: string | null;
  image_url: string;
  status: "active" | "found" | "closed";
  created_at: Date;
  // ai_features joined fields (present in list/detail queries)
  ai_description?: string | null;
  ai_species?: string | null;
  ai_breed?: string | null;
  ai_colors?: string | null;
  ai_size?: string | null;
  ai_markings?: string | null;
  confidence?: number | null;
  quality_score?: number | null;
}

export interface InsertLostPetData {
  user_id: number;
  name: string | null;
  species: string;
  breed: string | null;
  color_primary: string | null;
  color_secondary: string | null;
  size: string;
  age_estimate: string | null;
  description: string | null;
  last_seen_lat: number | null;
  last_seen_lng: number | null;
  last_seen_area: string | null;
  image_url: string;
}

export async function insertLostPet(data: InsertLostPetData): Promise<number> {
  const [result] = await db.query<ResultSetHeader>(
    `INSERT INTO lost_pets
      (user_id, name, species, breed, color_primary, color_secondary, size,
       age_estimate, description, last_seen_lat, last_seen_lng, last_seen_area, image_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.user_id, data.name, data.species, data.breed,
      data.color_primary, data.color_secondary, data.size,
      data.age_estimate, data.description,
      data.last_seen_lat, data.last_seen_lng,
      data.last_seen_area, data.image_url,
    ]
  );
  return result.insertId;
}

export async function getActiveLostPets(limit: number, offset: number): Promise<LostPetRow[]> {
  const [rows] = await db.query<LostPetRow[]>(
    `SELECT lp.*, af.ai_description, af.confidence
     FROM lost_pets lp
     LEFT JOIN ai_features af ON af.entity_type = 'lost_pet' AND af.entity_id = lp.id
     WHERE lp.status = 'active'
     ORDER BY lp.created_at DESC
     LIMIT ? OFFSET ?`,
    [limit, offset]
  );
  return rows;
}

export async function searchActiveLostPets(q: string, limit: number, offset: number): Promise<LostPetRow[]> {
  const term = `%${q}%`;
  const [rows] = await db.query<LostPetRow[]>(
    `SELECT lp.*, af.ai_description, af.ai_breed, af.ai_colors, af.confidence
     FROM lost_pets lp
     LEFT JOIN ai_features af ON af.entity_type = 'lost_pet' AND af.entity_id = lp.id
     WHERE lp.status = 'active'
       AND (
         lp.name           LIKE ?
         OR lp.breed       LIKE ?
         OR lp.description LIKE ?
         OR lp.last_seen_area LIKE ?
         OR lp.color_primary  LIKE ?
         OR lp.color_secondary LIKE ?
         OR af.ai_description LIKE ?
         OR af.ai_breed       LIKE ?
         OR af.ai_colors      LIKE ?
       )
     ORDER BY lp.created_at DESC
     LIMIT ? OFFSET ?`,
    [term, term, term, term, term, term, term, term, term, limit, offset]
  );
  return rows;
}

export async function getLostPetById(id: number): Promise<LostPetRow | null> {
  const [rows] = await db.query<LostPetRow[]>(
    `SELECT lp.*, af.ai_species, af.ai_breed, af.ai_colors, af.ai_size,
            af.ai_markings, af.ai_description, af.confidence, af.quality_score
     FROM lost_pets lp
     LEFT JOIN ai_features af ON af.entity_type = 'lost_pet' AND af.entity_id = lp.id
     WHERE lp.id = ?`,
    [id]
  );
  return rows[0] ?? null;
}
