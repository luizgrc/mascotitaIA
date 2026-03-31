import { db } from "../db/connection.js";
import type { ResultSetHeader, RowDataPacket } from "mysql2";

export interface SightingRow extends RowDataPacket {
  id: number;
  reporter_name: string | null;
  reporter_phone: string | null;
  species: "perro" | "gato" | "otro";
  breed: string | null;
  color_primary: string | null;
  color_secondary: string | null;
  size: "small" | "medium" | "large";
  description: string | null;
  seen_lat: number | null;
  seen_lng: number | null;
  seen_area: string | null;
  image_url: string;
  created_at: Date;
  // ai_features joined fields (present in list query)
  ai_description?: string | null;
  confidence?: number | null;
}

export interface InsertSightingData {
  reporter_name: string | null;
  reporter_phone: string | null;
  species: string;
  breed: string | null;
  color_primary: string | null;
  color_secondary: string | null;
  size: string;
  description: string | null;
  seen_lat: number | null;
  seen_lng: number | null;
  seen_area: string | null;
  image_url: string;
}

export async function insertSighting(data: InsertSightingData): Promise<number> {
  const [result] = await db.query<ResultSetHeader>(
    `INSERT INTO sightings
      (reporter_name, reporter_phone, species, breed, color_primary, color_secondary,
       size, description, seen_lat, seen_lng, seen_area, image_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.reporter_name, data.reporter_phone,
      data.species, data.breed,
      data.color_primary, data.color_secondary,
      data.size, data.description,
      data.seen_lat, data.seen_lng,
      data.seen_area, data.image_url,
    ]
  );
  return result.insertId;
}

export async function getActiveSightings(limit: number, offset: number): Promise<SightingRow[]> {
  const [rows] = await db.query<SightingRow[]>(
    `SELECT s.*, af.ai_description, af.confidence
     FROM sightings s
     LEFT JOIN ai_features af ON af.entity_type = 'sighting' AND af.entity_id = s.id
     ORDER BY s.created_at DESC
     LIMIT ? OFFSET ?`,
    [limit, offset]
  );
  return rows;
}
