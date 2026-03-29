import type { PetResult } from "@/components/PetResultCard";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

interface PetListResponse {
  data?: PetResult[];
}

interface ImageSearchResponse {
  data?: PetResult[];
  matches?: PetResult[];
}

interface MatchResponse {
  data?: PetResult[];
}

export async function getLostPets(): Promise<PetResult[] | PetListResponse> {
  const res = await fetch(`${API_BASE}/api/lost-pets`);
  return res.json() as Promise<PetResult[] | PetListResponse>;
}

export async function getSightings(): Promise<PetResult[] | PetListResponse> {
  const res = await fetch(`${API_BASE}/api/sightings`);
  return res.json() as Promise<PetResult[] | PetListResponse>;
}

export async function searchByImage(file: File): Promise<PetResult[] | ImageSearchResponse> {
  const formData = new FormData();
  formData.append("image", file);
  const res = await fetch(`${API_BASE}/api/sightings`, {
    method: "POST",
    body: formData,
  });
  return res.json() as Promise<PetResult[] | ImageSearchResponse>;
}

export async function getMatches(lostPetId: number): Promise<PetResult[] | MatchResponse> {
  const res = await fetch(`${API_BASE}/api/matches/${lostPetId}`);
  return res.json() as Promise<PetResult[] | MatchResponse>;
}
