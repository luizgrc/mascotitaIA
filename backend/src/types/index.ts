// Entidades de BD
export interface User {
  id: number;
  email: string;
  name: string;
  phone?: string;
  created_at: Date;
}

export interface LostPet {
  id: number;
  user_id: number;
  name?: string;
  species: "perro" | "gato" | "otro";
  breed?: string;
  color_primary?: string;
  color_secondary?: string;
  size: "small" | "medium" | "large";
  age_estimate?: string;
  description?: string;
  last_seen_lat?: number;
  last_seen_lng?: number;
  last_seen_area?: string;
  image_url: string;
  status: "active" | "found" | "closed";
  created_at: Date;
}

export interface Sighting {
  id: number;
  reporter_name?: string;
  reporter_phone?: string;
  species: "perro" | "gato" | "otro";
  breed?: string;
  color_primary?: string;
  color_secondary?: string;
  size: "small" | "medium" | "large";
  description?: string;
  seen_lat?: number;
  seen_lng?: number;
  seen_area?: string;
  image_url: string;
  created_at: Date;
}

export interface AiFeatures {
  id: number;
  entity_type: "lost_pet" | "sighting";
  entity_id: number;
  quality_score?: number;
  quality_issues?: string[];
  ai_species?: string;
  ai_breed?: string;
  ai_colors?: string[];
  ai_size?: string;
  ai_markings?: string;
  ai_description?: string;
  confidence?: number;
  processed_at: Date;
}

export interface Match {
  id: number;
  lost_pet_id: number;
  sighting_id: number;
  score: number;
  score_breakdown: {
    species: number;
    breed: number;
    color: number;
    size: number;
  };
  notified_at?: Date;
  status: "pending" | "notified" | "confirmed" | "dismissed";
  created_at: Date;
}

// DTOs de request
export interface CreateLostPetDto {
  user_id: number;
  name?: string;
  species: "perro" | "gato" | "otro";
  size: "small" | "medium" | "large";
  breed?: string;
  color_primary?: string;
  color_secondary?: string;
  age_estimate?: string;
  description?: string;
  last_seen_area?: string;
  last_seen_lat?: number;
  last_seen_lng?: number;
}

export interface CreateSightingDto {
  reporter_name?: string;
  reporter_phone?: string;
  species: "perro" | "gato" | "otro";
  size: "small" | "medium" | "large";
  breed?: string;
  color_primary?: string;
  color_secondary?: string;
  description?: string;
  seen_area?: string;
  seen_lat?: number;
  seen_lng?: number;
}

// Respuesta del análisis IA
export interface AiAnalysisResult {
  is_real_photo: boolean;
  quality_score: number;
  quality_issues: string[];
  species: string;
  breed: string;
  colors: string[];
  size: string;
  markings: string;
  description: string;
  confidence: number;
}

// API response wrapper
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

// AI features interfaces — used by matching.service
// Note: these are index-signature–compatible so RowDataPacket rows can be passed
export interface PetWithAiFeatures {
  id: number;
  species: string;
  breed?: string | null;
  color_primary?: string | null;
  size?: string | null;
  // AI-joined fields from ai_features table
  ai_species?: string | null;
  ai_breed?: string | null;
  ai_colors?: string | null; // JSON string or raw string from DB
  ai_size?: string | null;
  // Allow extra DB fields from RowDataPacket joins
  [key: string]: unknown;
}

export interface SightingWithAiFeatures {
  id: number;
  species: string;
  breed?: string | null;
  color_primary?: string | null;
  size?: string | null;
  // AI-joined fields from ai_features table
  ai_species?: string | null;
  ai_breed?: string | null;
  ai_colors?: string | null; // JSON string or raw string from DB
  ai_size?: string | null;
  // Allow extra DB fields from RowDataPacket joins
  [key: string]: unknown;
}

export interface MatchCandidate {
  lost_pet_id: number;
  score: number;
  breakdown: { species: number; breed: number; color: number; size: number };
  name: string | null;
  species: string;
  image_url: string;
  last_seen_area: string | null;
  last_seen_lat: number | null;
  last_seen_lng: number | null;
  description: string | null;
  created_at: Date;
}

export interface MatchWithSighting {
  // From matches table
  id: number;
  lost_pet_id: number;
  sighting_id: number;
  score: number;
  score_breakdown: string; // JSON string
  notified_at?: Date;
  status: string;
  created_at: Date;
  // Joined from sightings table (getMatchesForLostPet)
  // Note: reporter_phone is NOT included (security - filtered at SQL level)
  seen_area?: string | null;
  seen_lat?: number | null;
  seen_lng?: number | null;
  sighting_image?: string | null;
  reporter_name?: string | null;
  sighting_date?: Date;
}
