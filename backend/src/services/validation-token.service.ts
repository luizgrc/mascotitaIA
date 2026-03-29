import type { AiAnalysisResult } from "../types/index.js";

const TTL_MS = 10 * 60 * 1000; // 10 minutos

interface TokenEntry {
  result: AiAnalysisResult;
  expiresAt: number;
}

const store = new Map<string, TokenEntry>();

// Limpiar tokens expirados cada 5 minutos
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of store) {
    if (entry.expiresAt <= now) store.delete(key);
  }
}, 5 * 60 * 1000);

export function createToken(result: AiAnalysisResult): string {
  const token = crypto.randomUUID();
  store.set(token, { result, expiresAt: Date.now() + TTL_MS });
  return token;
}

/** One-use: consume y elimina el token. Retorna null si expiró o no existe. */
export function consumeToken(token: string): AiAnalysisResult | null {
  const entry = store.get(token);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    store.delete(token);
    return null;
  }
  store.delete(token);
  return entry.result;
}
