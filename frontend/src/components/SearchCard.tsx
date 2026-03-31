"use client";

import { useState, useRef, useEffect } from "react";
import { getLostPets, searchLostPets, type LostPet } from "@/lib/api";
import { PetResultCard, type PetResult } from "./PetResultCard";
import { SightingAnalyzeFlow } from "./SightingAnalyzeFlow";

function toPetResult(pet: LostPet): PetResult {
  return {
    id: pet.id,
    name: pet.name ?? "Sin nombre",
    species: pet.species,
    breed: pet.breed ?? undefined,
    colors: [pet.color_primary, pet.color_secondary].filter(Boolean).join(", ") || undefined,
    area: pet.last_seen_area ?? undefined,
    date: pet.created_at ? new Date(pet.created_at).toLocaleDateString("es-419") : undefined,
    image_url: pet.image_url,
    description: pet.description ?? undefined,
  };
}

// ─── Types ────────────────────────────────────────────────────────────────────

type SearchTab = "text" | "image";

// ─── Pet Skeleton Card ────────────────────────────────────────────────────────

function PetSkeletonCard() {
  return (
    <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/20 overflow-hidden">
      <div className="aspect-[4/3] bg-surface-container-highest animate-pulse" />
      <div className="p-4 space-y-3">
        <div className="h-5 w-2/3 rounded-lg bg-surface-container-highest animate-pulse" />
        <div className="flex gap-2">
          <div className="h-5 w-16 rounded-full bg-surface-container-highest animate-pulse" />
          <div className="h-5 w-20 rounded-full bg-surface-container-highest animate-pulse" />
        </div>
        <div className="h-4 w-1/2 rounded bg-surface-container-highest animate-pulse" />
      </div>
    </div>
  );
}

// ─── SearchCard ───────────────────────────────────────────────────────────────

export function SearchCard() {
  const [activeTab, setActiveTab] = useState<SearchTab>("text");

  // ── Text search ──
  const [query, setQuery] = useState("");
  const [textResults, setTextResults] = useState<LostPet[]>([]);
  const [isTextLoading, setIsTextLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);


  // ─── Text search: debounce automático ─────────────────────────────────────

  useEffect(() => {
    if (!query.trim()) {
      setTextResults([]);
      setHasSearched(false);
      setIsTextLoading(false);
      return;
    }

    // Mostrar skeleton inmediatamente al escribir
    setIsTextLoading(true);
    setHasSearched(false);

    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(async () => {
      try {
        const data = await searchLostPets(query.trim());
        setTextResults(data);
      } catch {
        setTextResults([]);
      } finally {
        setIsTextLoading(false);
        setHasSearched(true);
      }
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query]);

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="mb-16">
      {/* Search Module */}
      <div className="relative bg-surface-container-lowest rounded-[2rem] p-4 md:p-8 shadow-[0_32px_64px_-16px_rgba(26,28,28,0.08)] border border-outline-variant/10 transition-all duration-500">

        {/* Pill Tabs */}
        <div className="flex gap-2 mb-6 ml-2">
          <button
            onClick={() => setActiveTab("text")}
            className={`px-6 py-2 cursor-pointer rounded-full text-sm font-bold transition-all ${
              activeTab === "text"
                ? "bg-primary text-on-primary"
                : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high"
            }`}
          >
            Buscar por texto
          </button>
          <button
            onClick={() => setActiveTab("image")}
            className={`px-6 py-2 cursor-pointer rounded-full text-sm font-semibold transition-all ${
              activeTab === "image"
                ? "bg-primary text-on-primary"
                : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high"
            }`}
          >
            Buscar por imagen
          </button>
        </div>

        {/* ── Tab: Texto ── */}
        {activeTab === "text" && (
          <>
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-grow relative">
                {isTextLoading ? (
                  <div className="absolute left-6 top-1/2 -translate-y-1/2">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                  </div>
                ) : (
                  <span className="material-symbols-outlined absolute left-6 top-1/2 -translate-y-1/2 text-on-surface-variant/40">
                    search
                  </span>
                )}
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ej: Labrador dorado, collar rojo, zona Miraflores..."
                  className="w-full pl-14 pr-6 py-5 bg-surface-container-low border-none rounded-2xl text-lg font-medium focus:ring-2 focus:ring-primary/20 focus:bg-white transition-all outline-none text-on-surface placeholder:text-on-surface-variant/40"
                />
              </div>
            </div>

            {/* IA hint */}
            <div className="mt-6 ml-2 flex items-center gap-3 text-on-surface-variant/60">
              <span className="material-symbols-outlined text-sm">info</span>
              <span className="text-xs font-semibold uppercase tracking-widest">
                IA entrenada para reconocimiento de pelaje y señas particulares
              </span>
            </div>
          </>
        )}

        {/* ── Tab: Imagen — flujo completo de avistamiento embebido ── */}
        {activeTab === "image" && (
          <SightingAnalyzeFlow compact />
        )}
      </div>

      {/* ── Resultados tab texto ── */}
      {activeTab === "text" && query.trim() && (
        <div className="mt-8">
          {/* Skeleton mientras escribe o carga */}
          {isTextLoading && (
            <>
              <div className="h-5 w-40 rounded-lg bg-surface-container-highest animate-pulse mb-4" />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <PetSkeletonCard />
                <PetSkeletonCard />
                <PetSkeletonCard />
              </div>
            </>
          )}

          {/* Resultados reales */}
          {!isTextLoading && hasSearched && textResults.length > 0 && (
            <>
              <h2 className="text-lg font-bold text-on-surface mb-4">
                {textResults.length} resultado{textResults.length !== 1 ? "s" : ""} encontrado
                {textResults.length !== 1 ? "s" : ""}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {textResults.map((pet) => (
                  <PetResultCard key={pet.id} pet={toPetResult(pet)} />
                ))}
              </div>
            </>
          )}

          {/* Sin resultados — solo cuando la búsqueda terminó */}
          {!isTextLoading && hasSearched && textResults.length === 0 && (
            <div className="text-center py-12 text-on-surface-variant">
              <span className="material-symbols-outlined text-5xl mb-3 block opacity-40">search_off</span>
              <p className="font-semibold">No se encontraron mascotas para &ldquo;{query}&rdquo;</p>
              <p className="text-sm mt-1 opacity-70">Intenta con otros términos</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
