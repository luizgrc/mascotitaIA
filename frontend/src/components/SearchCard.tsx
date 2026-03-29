"use client";

import { useState, useRef } from "react";
import { getLostPets, searchByImage } from "@/lib/api";
import { PetResultCard, type PetResult } from "./PetResultCard";

type SearchTab = "text" | "image";

export function SearchCard() {
  const [activeTab, setActiveTab] = useState<SearchTab>("text");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PetResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleTextSearch(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsLoading(true);
    try {
      const data = await getLostPets();
      const pets: PetResult[] = Array.isArray(data) ? data : data.data ?? [];
      if (query.trim()) {
        const q = query.toLowerCase();
        setResults(
          pets.filter(
            (p: PetResult) =>
              p.name?.toLowerCase().includes(q) ||
              p.species?.toLowerCase().includes(q) ||
              p.breed?.toLowerCase().includes(q) ||
              p.colors?.toLowerCase().includes(q) ||
              p.area?.toLowerCase().includes(q) ||
              p.description?.toLowerCase().includes(q)
          )
        );
      } else {
        setResults(pets);
      }
    } catch {
      setResults([]);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleImageUpload(file: File) {
    setSelectedFile(file);
    setIsLoading(true);
    try {
      const data = await searchByImage(file);
      const pets: PetResult[] = Array.isArray(data) ? data : data.data ?? data.matches ?? [];
      setResults(pets);
    } catch {
      setResults([]);
    } finally {
      setIsLoading(false);
    }
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith("image/")) {
      handleImageUpload(file);
    }
  }

  function handleDragOver(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragOver(true);
  }

  function handleDragLeave() {
    setIsDragOver(false);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      handleImageUpload(file);
    }
  }

  return (
    <div className="mb-16">
      {/* Search Module — Yandex-inspired */}
      <div className="relative bg-surface-container-lowest rounded-[2rem] p-4 md:p-8 shadow-[0_32px_64px_-16px_rgba(26,28,28,0.08)] border border-outline-variant/10 transition-all duration-500">

        {/* Pill Tabs */}
        <div className="flex gap-2 mb-6 ml-2">
          <button
            onClick={() => setActiveTab("text")}
            className={`px-6 py-2 rounded-full text-sm font-bold transition-all ${
              activeTab === "text"
                ? "bg-primary text-on-primary"
                : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high"
            }`}
          >
            Buscar por texto
          </button>
          <button
            onClick={() => setActiveTab("image")}
            className={`px-6 py-2 rounded-full text-sm font-semibold transition-all ${
              activeTab === "image"
                ? "bg-primary text-on-primary"
                : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high"
            }`}
          >
            Buscar por imagen
          </button>
        </div>

        {/* Text Search */}
        {activeTab === "text" && (
          <>
            <form onSubmit={handleTextSearch} className="flex flex-col md:flex-row gap-4">
              <div className="flex-grow relative">
                <span className="material-symbols-outlined absolute left-6 top-1/2 -translate-y-1/2 text-on-surface-variant/40">
                  search
                </span>
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ej: Labrador dorado, collar rojo, zona Miraflores..."
                  className="w-full pl-14 pr-6 py-5 bg-surface-container-low border-none rounded-2xl text-lg font-medium focus:ring-2 focus:ring-primary/20 focus:bg-white transition-all outline-none text-on-surface placeholder:text-on-surface-variant/40"
                />
              </div>
              <button
                type="submit"
                disabled={isLoading}
                className="bg-primary-container text-on-primary px-10 py-5 rounded-2xl text-lg font-bold hover:shadow-lg hover:shadow-primary/20 active:scale-95 transition-all duration-200 disabled:opacity-60"
              >
                {isLoading ? "Buscando..." : "Buscar"}
              </button>
            </form>

            {/* IA hint */}
            <div className="mt-6 ml-2 flex items-center gap-3 text-on-surface-variant/60">
              <span className="material-symbols-outlined text-sm">info</span>
              <span className="text-xs font-semibold uppercase tracking-widest">
                IA entrenada para reconocimiento de pelaje y señas particulares
              </span>
            </div>
          </>
        )}

        {/* Image Search */}
        {activeTab === "image" && (
          <div>
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all ${
                isDragOver
                  ? "border-primary bg-primary/5"
                  : "border-outline-variant hover:border-primary/50"
              }`}
            >
              <span className="material-symbols-outlined text-5xl text-on-surface-variant/50 mb-4 block">
                cloud_upload
              </span>
              <p className="text-lg font-bold text-on-surface">
                Arrastrá una foto o hacé clic para subir
              </p>
              <p className="text-sm text-on-surface-variant mt-1">
                JPG, PNG &middot; hasta 5MB
              </p>
              {selectedFile && (
                <p className="mt-2 text-sm font-semibold text-primary">
                  {selectedFile.name}
                </p>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="mt-6 w-full bg-primary-container text-on-primary px-10 py-5 rounded-2xl text-lg font-bold hover:shadow-lg hover:shadow-primary/20 active:scale-95 transition-all duration-200"
            >
              Subir imagen
            </button>

            {/* IA hint */}
            <div className="mt-4 ml-2 flex items-center gap-3 text-on-surface-variant/60">
              <span className="material-symbols-outlined text-sm">info</span>
              <span className="text-xs font-semibold uppercase tracking-widest">
                IA entrenada para reconocimiento de pelaje y señas particulares
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex justify-center py-10">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      )}

      {/* Results */}
      {!isLoading && results.length > 0 && (
        <div className="mt-8">
          <h2 className="text-lg font-bold text-on-surface mb-4">
            {results.length} resultado{results.length !== 1 ? "s" : ""} encontrado
            {results.length !== 1 ? "s" : ""}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {results.map((pet) => (
              <PetResultCard key={pet.id} pet={pet} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
