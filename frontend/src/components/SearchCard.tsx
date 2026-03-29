"use client";

import { useState, useRef, useEffect } from "react";
import { getLostPets, streamValidateImage, type ValidationResult } from "@/lib/api";
import { PetResultCard, type PetResult } from "./PetResultCard";

type SearchTab = "text" | "image";
type ValidationState = "idle" | "analyzing" | "valid" | "invalid" | "error";

export function SearchCard() {
  const [activeTab, setActiveTab] = useState<SearchTab>("text");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PetResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Estado de validación streaming
  const [validationState, setValidationState] = useState<ValidationState>("idle");
  const [detectedSpecies, setDetectedSpecies] = useState<string>("");
  const [aiDescription, setAiDescription] = useState<string>("");
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);
  const streamControllerRef = useRef<AbortController | null>(null);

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

  // Cancelar stream anterior si el usuario cambia de imagen
  useEffect(() => {
    return () => {
      streamControllerRef.current?.abort();
    };
  }, []);

  function resetValidation() {
    streamControllerRef.current?.abort();
    setValidationState("idle");
    setDetectedSpecies("");
    setAiDescription("");
    setValidationResult(null);
  }

  function handleImageUpload(file: File) {
    resetValidation();
    setSelectedFile(file);
    setResults([]);
    setValidationState("analyzing");
    setAiDescription("");

    streamControllerRef.current = streamValidateImage(
      file,
      (species) => {
        setDetectedSpecies(species);
        if (species === "other") {
          setValidationState("invalid");
          streamControllerRef.current?.abort();
        }
      },
      (chunk) => {
        setAiDescription((prev) => prev + chunk);
      },
      (result) => {
        setValidationResult(result);
        setValidationState(result.valid ? "valid" : "invalid");
      },
      (reason) => {
        console.error("[validate]", reason);
        setValidationState("error");
      }
    );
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
                  : validationState === "valid"
                  ? "border-green-500 bg-green-50"
                  : validationState === "invalid"
                  ? "border-red-400 bg-red-50"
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
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {/* Feedback de validación IA en tiempo real */}
            {validationState !== "idle" && (
              <div className="mt-4 rounded-2xl border border-outline-variant/20 bg-surface-container-low p-4 space-y-3">
                {/* Estado de especie */}
                {validationState === "analyzing" && !detectedSpecies && (
                  <div className="flex items-center gap-3 text-on-surface-variant">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent flex-shrink-0" />
                    <span className="text-sm font-semibold">Analizando imagen con IA...</span>
                  </div>
                )}

                {detectedSpecies && detectedSpecies !== "other" && (
                  <div className="flex items-center gap-2 text-green-700">
                    <span className="material-symbols-outlined text-sm">check_circle</span>
                    <span className="text-sm font-bold">
                      {detectedSpecies === "dog" ? "Perro detectado" : "Gato detectado"}
                      {validationResult?.breed && validationResult.breed !== "unknown"
                        ? ` — ${validationResult.breed}`
                        : ""}
                    </span>
                  </div>
                )}

                {(detectedSpecies === "other" || validationState === "invalid") && (
                  <div className="flex items-center gap-2 text-red-600">
                    <span className="material-symbols-outlined text-sm">cancel</span>
                    <span className="text-sm font-bold">
                      No se detectó un perro o gato en la imagen
                    </span>
                  </div>
                )}

                {validationState === "error" && (
                  <div className="flex items-center gap-2 text-orange-600">
                    <span className="material-symbols-outlined text-sm">warning</span>
                    <span className="text-sm font-bold">
                      No se pudo analizar la imagen — podés subir igual
                    </span>
                  </div>
                )}

                {/* Descripción en tiempo real — typewriter */}
                {aiDescription && (
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-widest text-on-surface-variant/60">
                      Descripción IA
                    </p>
                    <p className="text-sm text-on-surface leading-relaxed">
                      {aiDescription}
                      {validationState === "analyzing" && (
                        <span className="inline-block w-0.5 h-3.5 bg-primary ml-0.5 animate-pulse" />
                      )}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Botón de búsqueda — habilitado solo si imagen válida */}
            <button
              disabled={validationState === "invalid" || validationState === "analyzing"}
              onClick={() => selectedFile && handleImageUpload(selectedFile)}
              className="mt-4 w-full bg-primary-container text-on-primary px-10 py-5 rounded-2xl text-lg font-bold hover:shadow-lg hover:shadow-primary/20 active:scale-95 transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {validationState === "analyzing" ? "Analizando..." : "Buscar mascota"}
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
