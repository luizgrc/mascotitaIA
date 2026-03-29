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

export interface ValidationResult {
  valid: boolean;
  token: string;
  species: string;
  breed: string;
  confidence: number;
  description: string;
}

/**
 * Sube una imagen al endpoint SSE de validación y emite eventos en tiempo real.
 * Retorna un AbortController para cancelar el stream desde el componente.
 */
export function streamValidateImage(
  file: File,
  onSpecies: (species: string) => void,
  onDescriptionChunk: (chunk: string) => void,
  onComplete: (result: ValidationResult) => void,
  onError: (reason: string) => void
): AbortController {
  const controller = new AbortController();

  const formData = new FormData();
  formData.append("image", file);

  (async () => {
    try {
      const res = await fetch(`${API_BASE}/api/validate-image`, {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => ({ error: "Unknown error" })) as { error?: string };
        onError(body.error ?? `HTTP ${res.status}`);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      // Buffer para manejar bloques SSE que llegan partidos entre chunks
      let sseBuffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        sseBuffer += decoder.decode(value, { stream: true });

        // Los bloques SSE están separados por \n\n — procesar solo los completos
        const blocks = sseBuffer.split("\n\n");
        // El último elemento puede estar incompleto — lo dejamos en el buffer
        sseBuffer = blocks.pop() ?? "";

        for (const block of blocks) {
          let eventName = "";
          let dataRaw = "";

          for (const line of block.split("\n")) {
            if (line.startsWith("event:")) eventName = line.slice(6).trim();
            else if (line.startsWith("data:")) dataRaw = line.slice(5).trim();
          }

          if (!dataRaw) continue;

          try {
            const data = JSON.parse(dataRaw) as Record<string, unknown>;

            if (eventName === "species") {
              onSpecies(data.species as string);
            } else if (eventName === "description") {
              onDescriptionChunk(data.chunk as string);
            } else if (eventName === "complete") {
              onComplete(data as unknown as ValidationResult);
            } else if (eventName === "error") {
              onError(data.reason as string);
            }
          } catch {
            // Bloque SSE incompleto — ignorar
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        onError(err instanceof Error ? err.message : "Stream error");
      }
    }
  })();

  return controller;
}
