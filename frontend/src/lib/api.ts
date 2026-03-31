const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

// ─── Tipos del dominio ────────────────────────────────────────────────────────

export interface LostPet {
  id: number;
  user_id: number;
  species: string;
  size: string;
  name: string | null;
  breed: string | null;
  color_primary: string | null;
  color_secondary: string | null;
  age_estimate: string | null;
  description: string | null;
  last_seen_area: string | null;
  last_seen_lat: number | null;
  last_seen_lng: number | null;
  image_url: string;
  status: string;
  created_at: string;
  ai_description: string | null;
  ai_species: string | null;
  ai_breed: string | null;
  ai_colors: string | null;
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
  created_at: string;
}

export interface ValidationResult {
  valid: boolean;
  token: string;
  cached?: boolean;
  description?: string;
}

export interface AnalyzeResult {
  token: string;
  species: string;
  breed: string;
  colors: string[];
  size: string;
  description: string;
  matches_found: number;
}

// ─── Lost Pets ────────────────────────────────────────────────────────────────

export async function getLostPets(): Promise<LostPet[]> {
  const res = await fetch(`${API_BASE}/api/lost-pets`);
  const body = await res.json() as { success: boolean; data: LostPet[] };
  return body.data ?? [];
}

export async function getSightings(): Promise<{ id: number }[]> {
  const res = await fetch(`${API_BASE}/api/sightings`);
  const body = await res.json() as { success: boolean; data: { id: number }[] };
  return body.data ?? [];
}

export async function searchLostPets(q: string, limit = 20, offset = 0): Promise<LostPet[]> {
  const params = new URLSearchParams({ q, limit: String(limit), offset: String(offset) });
  const res = await fetch(`${API_BASE}/api/lost-pets/search?${params}`);
  const body = await res.json() as { success: boolean; data: LostPet[] };
  return body.data ?? [];
}

export async function createLostPet(formData: FormData): Promise<{ id: number; image_url: string }> {
  const res = await fetch(`${API_BASE}/api/lost-pets`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Error al reportar mascota" })) as { error?: string };
    throw new Error(err.error ?? `HTTP ${res.status}`);
  }
  const body = await res.json() as { success: boolean; data: { id: number; image_url: string } };
  return body.data;
}

// ─── Sightings ────────────────────────────────────────────────────────────────

export async function createSighting(formData: FormData): Promise<{ id: number; image_url: string }> {
  const res = await fetch(`${API_BASE}/api/sightings`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Error al reportar avistamiento" })) as { error?: string };
    throw new Error(err.error ?? `HTTP ${res.status}`);
  }
  const body = await res.json() as { success: boolean; data: { id: number; image_url: string } };
  return body.data;
}

// ─── Validate Image (SSE) ─────────────────────────────────────────────────────

/**
 * Valida una imagen via SSE y emite eventos en tiempo real.
 * Retorna un AbortController para cancelar el stream.
 */
export function streamValidateImage(
  file: File,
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
        const body = await res.json().catch(() => ({ error: "Error desconocido" })) as { error?: string; retry_after_ms?: number };
        onError(body.error ?? `HTTP ${res.status}`);
        return;
      }

      await consumeSSEStream(res.body, {
        chunk: (data) => onDescriptionChunk(data.raw as string),
        complete: (data) => onComplete(data as unknown as ValidationResult),
        error: (data) => onError(data.reason as string),
      });
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        onError(err instanceof Error ? err.message : "Error de conexión");
      }
    }
  })();

  return controller;
}

// ─── Analyze Sighting (SSE) ───────────────────────────────────────────────────

/**
 * Analiza una imagen de avistamiento via SSE.
 * Retorna descripción en tiempo real + matches contra mascotas perdidas.
 */
export function streamAnalyzeSighting(
  file: File,
  onDescriptionChunk: (chunk: string) => void,
  onMatch: (rank: number, match: MatchCandidate) => void,
  onComplete: (result: AnalyzeResult) => void,
  onError: (reason: string) => void
): AbortController {
  const controller = new AbortController();
  const formData = new FormData();
  formData.append("image", file);

  (async () => {
    try {
      const res = await fetch(`${API_BASE}/api/sightings/analyze`, {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => ({ reason: "Error desconocido" })) as { reason?: string };
        onError(body.reason ?? `HTTP ${res.status}`);
        return;
      }

      await consumeSSEStream(res.body, {
        description: (data) => onDescriptionChunk(data.chunk as string),
        match: (data) => {
          const raw = data as unknown as { rank: number } & MatchCandidate;
          const { rank, ...match } = raw;
          onMatch(rank, match);
        },
        complete: (data) => onComplete(data as unknown as AnalyzeResult),
        error: (data) => onError(data.reason as string),
      });
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        onError(err instanceof Error ? err.message : "Error de conexión");
      }
    }
  })();

  return controller;
}

// ─── SSE helper ──────────────────────────────────────────────────────────────

async function consumeSSEStream(
  body: ReadableStream<Uint8Array>,
  handlers: Record<string, (data: Record<string, unknown>) => void>
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });

    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";

    for (const block of blocks) {
      if (!block.trim()) continue;
      let eventName = "";
      let dataRaw = "";

      for (const line of block.split("\n")) {
        const trimmedLine = line.replace(/\r$/, "");
        if (trimmedLine.startsWith("event:")) eventName = trimmedLine.slice(6).trim();
        else if (trimmedLine.startsWith("data:")) dataRaw = trimmedLine.slice(5).trim();
      }

      if (!dataRaw) continue;

      let data: Record<string, unknown>;
      try {
        data = JSON.parse(dataRaw) as Record<string, unknown>;
      } catch {
        // chunk de texto plano — pasar como raw
        data = { raw: dataRaw };
      }
      handlers[eventName]?.(data);
    }
  }
}
