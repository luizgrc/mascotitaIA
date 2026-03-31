const TTL_MS = 60 * 60 * 1000; // 1 hora

interface ValidationEntry {
  description: string;
  filename: string;
  hash: string;
  species?: string;
  breed?: string;
  colors?: string[];
  size?: string;
  createdAt: number;
}

const store = new Map<string, ValidationEntry>();   // token → entry
const hashIndex = new Map<string, string>();         // hash  → token

export function saveValidation(
  token: string,
  description: string,
  filename: string,
  hash: string,
  species?: string,
  breed?: string,
  colors?: string[],
  size?: string,
): void {
  store.set(token, { description, filename, hash, species, breed, colors, size, createdAt: Date.now() });
  if (hash) hashIndex.set(hash, token);
}

export function findTokenByHash(hash: string): string | undefined {
  const token = hashIndex.get(hash);
  if (!token) return undefined;

  const entry = store.get(token);
  if (!entry || Date.now() - entry.createdAt > TTL_MS) {
    store.delete(token);
    hashIndex.delete(hash);
    return undefined;
  }

  return token;
}

export function getValidation(token: string): {
  valid: true;
  description: string;
  filename: string;
  species?: string;
  breed?: string;
  colors?: string[];
  size?: string;
} | undefined {
  const entry = store.get(token);
  if (!entry) return undefined;

  if (Date.now() - entry.createdAt > TTL_MS) {
    if (entry.hash) hashIndex.delete(entry.hash);
    store.delete(token);
    return undefined;
  }

  return {
    valid: true,
    description: entry.description,
    filename: entry.filename,
    species: entry.species,
    breed: entry.breed,
    colors: entry.colors,
    size: entry.size,
  };
}
