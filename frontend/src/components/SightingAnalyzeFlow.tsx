"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Image from "next/image";
import {
  streamAnalyzeSighting,
  createSighting,
  type MatchCandidate,
  type AnalyzeResult,
} from "@/lib/api";
import { MatchCard } from "@/components/MatchCard";

// ─── Types ────────────────────────────────────────────────────────────────────

type FlowState = "idle" | "analyzing" | "analyzed" | "submitting" | "success";

interface MatchWithRank {
  rank: number;
  match: MatchCandidate;
}

interface ContactForm {
  reporter_name: string;
  reporter_phone: string;
  seen_area: string;
}

// ─── Shimmer placeholder ──────────────────────────────────────────────────────

function MatchShimmer() {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-outline-variant/20 bg-surface-container-lowest p-3 animate-pulse">
      <div className="w-6 h-6 rounded-full bg-surface-container-highest flex-shrink-0" />
      <div className="w-16 h-16 rounded-lg bg-surface-container-highest flex-shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="h-3 rounded bg-surface-container-highest w-2/3" />
        <div className="h-3 rounded bg-surface-container-highest w-1/3" />
        <div className="h-3 rounded bg-surface-container-highest w-1/2" />
      </div>
      <div className="w-20 h-7 rounded-xl bg-surface-container-highest flex-shrink-0" />
    </div>
  );
}

// ─── SightingAnalyzeFlow ──────────────────────────────────────────────────────

interface SightingAnalyzeFlowProps {
  compact?: boolean;
}

export function SightingAnalyzeFlow({ compact = false }: SightingAnalyzeFlowProps) {
  // ── Flow state ──
  const [flowState, setFlowState] = useState<FlowState>("idle");

  // ── Upload ──
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Analysis ──
  const [aiDescription, setAiDescription] = useState("");
  const [matches, setMatches] = useState<MatchWithRank[]>([]);
  const [analyzeResult, setAnalyzeResult] = useState<AnalyzeResult | null>(null);
  const [analyzeError, setAnalyzeError] = useState("");
  const streamControllerRef = useRef<AbortController | null>(null);

  // ── Selection ──
  const [selectedMatchId, setSelectedMatchId] = useState<number | null>(null);

  // ── Contact form ──
  const [form, setForm] = useState<ContactForm>({
    reporter_name: "",
    reporter_phone: "",
    seen_area: "",
  });

  // ── Submit ──
  const [submitError, setSubmitError] = useState("");

  // ─── Cleanup on unmount ───────────────────────────────────────────────────

  useEffect(() => {
    return () => {
      streamControllerRef.current?.abort();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Upload handler ───────────────────────────────────────────────────────

  const handleImageUpload = useCallback((file: File) => {
    // Cleanup previous
    streamControllerRef.current?.abort();
    if (previewUrl) URL.revokeObjectURL(previewUrl);

    const url = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewUrl(url);
    setAiDescription("");
    setMatches([]);
    setAnalyzeResult(null);
    setAnalyzeError("");
    setSelectedMatchId(null);
    setSubmitError("");
    setFlowState("analyzing");

    streamControllerRef.current = streamAnalyzeSighting(
      file,
      (chunk) => setAiDescription((prev) => prev + chunk),
      (rank, match) => setMatches((prev) => [...prev, { rank, match }]),
      (result) => {
        setAnalyzeResult(result);
        setFlowState("analyzed");
      },
      (reason) => {
        setAnalyzeError(reason);
        setFlowState("analyzed");
      }
    );
  }, [previewUrl]);

  // ─── Drop / file handlers ─────────────────────────────────────────────────

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith("image/")) handleImageUpload(file);
  }

  function handleDragOver(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragOver(true);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleImageUpload(file);
  }

  // ─── Form change ─────────────────────────────────────────────────────────

  function handleFormChange(e: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  // ─── Submit ───────────────────────────────────────────────────────────────

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile || !analyzeResult) return;

    setFlowState("submitting");
    setSubmitError("");

    const formData = new FormData();
    formData.append("image", selectedFile);
    formData.append("validation_token", analyzeResult.token);
    formData.append("species", analyzeResult.species);
    formData.append("size", analyzeResult.size);

    if (form.reporter_name.trim()) formData.append("reporter_name", form.reporter_name.trim());
    if (form.reporter_phone.trim()) formData.append("reporter_phone", form.reporter_phone.trim());
    if (form.seen_area.trim()) formData.append("seen_area", form.seen_area.trim());

    if (selectedMatchId !== null) {
      formData.append("lost_pet_id", String(selectedMatchId));
    }

    try {
      await createSighting(formData);
      setFlowState("success");
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Error al enviar el avistamiento");
      setFlowState("analyzed");
    }
  }

  // ─── Derived ─────────────────────────────────────────────────────────────

  const isAnalyzing = flowState === "analyzing";
  const isAnalyzed = flowState === "analyzed" || flowState === "submitting" || flowState === "success";
  const showMatches = isAnalyzing || matches.length > 0;
  const isSubmitting = flowState === "submitting";

  // ─── Success screen ───────────────────────────────────────────────────────

  if (flowState === "success") {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center space-y-6">
        <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center">
          <span className="material-symbols-outlined text-4xl text-green-700">check_circle</span>
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-black text-on-surface">¡Gracias!</h2>
          <p className="text-on-surface-variant max-w-sm">
            El avistamiento fue registrado. Si hay una coincidencia, el dueño de la mascota será
            notificado de inmediato.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFlowState("idle");
            setSelectedFile(null);
            if (previewUrl) URL.revokeObjectURL(previewUrl);
            setPreviewUrl(null);
            setAiDescription("");
            setMatches([]);
            setAnalyzeResult(null);
            setSelectedMatchId(null);
            setForm({ reporter_name: "", reporter_phone: "", seen_area: "" });
          }}
          className="px-6 py-3 rounded-2xl bg-primary-container text-on-primary font-bold text-sm active:scale-95 transition-all"
        >
          Reportar otro avistamiento
        </button>
      </div>
    );
  }

  // ─── Main render ─────────────────────────────────────────────────────────

  return (
    <div className="space-y-8">

      {/* ── Section 1: Header + Upload + AI Analysis ── */}
      <section className="space-y-6">
        {/* Header — oculto en modo embebido */}
        {!compact && (
          <div className="space-y-1">
            <h1 className="text-3xl font-black text-on-surface tracking-tight">
              Reportar Avistamiento
            </h1>
            <p className="text-on-surface-variant">
              Sube una foto de la mascota que encontraste y nuestra IA buscará coincidencias.
            </p>
          </div>
        )}

        {/* Upload zone */}
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={() => setIsDragOver(false)}
          onClick={() => fileInputRef.current?.click()}
          className={`relative border-2 border-dashed rounded-2xl cursor-pointer transition-all duration-200 ${
            isDragOver
              ? "border-primary-container bg-primary-fixed/10"
              : isAnalyzing
              ? "border-primary/40 bg-primary-fixed/5"
              : isAnalyzed
              ? "border-green-400 bg-green-50/60"
              : "border-outline-variant hover:border-primary/50 hover:bg-surface-container-low"
          }`}
        >
          {previewUrl ? (
            <div className="flex items-center gap-4 p-4">
              <div className="w-20 h-20 rounded-xl overflow-hidden flex-shrink-0 bg-surface-container-highest shadow-sm">
                <Image
                  src={previewUrl}
                  alt="Vista previa"
                  width={80}
                  height={80}
                  className="w-full h-full object-cover"
                  unoptimized
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-on-surface text-sm truncate">{selectedFile?.name}</p>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Haz clic para cambiar la imagen
                </p>
                {isAnalyzing && (
                  <div className="flex items-center gap-2 mt-2">
                    <div className="h-3 w-3 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                    <span className="text-xs font-semibold text-primary">Analizando...</span>
                  </div>
                )}
                {isAnalyzed && !analyzeError && (
                  <span className="inline-flex items-center gap-1 mt-2 text-xs font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded-full">
                    <span className="material-symbols-outlined text-xs">check_circle</span>
                    Análisis completado ✓
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
              <span className="material-symbols-outlined text-5xl text-on-surface-variant/40 mb-3 block">
                cloud_upload
              </span>
              <p className="text-base font-bold text-on-surface">
                Arrastra una foto o haz clic para subir
              </p>
              <p className="text-sm text-on-surface-variant mt-1">JPG, PNG · hasta 5 MB</p>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {/* AI analysis card */}
        {flowState !== "idle" && (
          <div className="rounded-2xl border border-outline-variant/20 bg-surface-container-low p-5 space-y-4">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-base text-primary">auto_awesome</span>
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant/70">
                Análisis IA
              </p>
            </div>

            {/* Spinner while waiting for first chunk */}
            {isAnalyzing && !aiDescription && (
              <div className="flex items-center gap-3 text-on-surface-variant">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent flex-shrink-0" />
                <span className="text-sm font-semibold">Analizando imagen con IA...</span>
              </div>
            )}

            {/* Typewriter description */}
            {aiDescription && (
              <p className="text-sm text-on-surface leading-relaxed">
                {aiDescription}
                {isAnalyzing && (
                  <span className="inline-block w-0.5 h-[1.1em] bg-primary ml-0.5 align-middle animate-pulse" />
                )}
              </p>
            )}

            {/* Completed badge */}
            {isAnalyzed && !analyzeError && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-green-700 bg-green-100 ring-1 ring-green-300 px-3 py-1 rounded-full">
                <span className="material-symbols-outlined text-xs">check_circle</span>
                Análisis completado ✓
              </span>
            )}

            {/* Error */}
            {analyzeError && (
              <div className="flex items-center gap-2 text-red-600">
                <span className="material-symbols-outlined text-sm">error</span>
                <span className="text-sm font-bold">{analyzeError}</span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* ── Section 2: Matches ── */}
      {showMatches && (
        <section className="space-y-4">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-black text-on-surface">
              Posibles coincidencias
              {matches.length > 0 && (
                <span className="ml-2 text-sm font-bold text-on-surface-variant">
                  ({matches.length})
                </span>
              )}
            </h2>
            {isAnalyzing && matches.length === 0 && (
              <div className="h-3 w-3 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            )}
          </div>

          <div className="space-y-3">
            {/* Real matches */}
            {matches.map(({ rank, match }) => (
              <MatchCard
                key={match.lost_pet_id}
                match={match}
                rank={rank}
                isSelected={selectedMatchId === match.lost_pet_id}
                onSelect={() =>
                  setSelectedMatchId(
                    selectedMatchId === match.lost_pet_id ? null : match.lost_pet_id
                  )
                }
              />
            ))}

            {/* Shimmer while analyzing and no matches yet */}
            {isAnalyzing && matches.length === 0 && (
              <>
                <MatchShimmer />
                <MatchShimmer />
                <MatchShimmer />
              </>
            )}

            {/* No matches found */}
            {isAnalyzed && matches.length === 0 && (
              <div className="flex items-center gap-3 rounded-2xl border border-outline-variant/20 bg-surface-container-lowest p-4 text-on-surface-variant">
                <span className="material-symbols-outlined text-xl opacity-60">search_off</span>
                <p className="text-sm font-semibold">
                  No encontramos coincidencias en la base de datos.
                </p>
              </div>
            )}
          </div>

          {/* "None of these" link */}
          {matches.length > 0 && selectedMatchId !== null && (
            <button
              type="button"
              onClick={() => setSelectedMatchId(null)}
              className="text-sm font-semibold text-on-surface-variant underline underline-offset-2 hover:text-primary transition-colors"
            >
              Ninguna de estas coincide
            </button>
          )}
        </section>
      )}

      {/* ── Section 3: Contact form ── */}
      {isAnalyzed && (
        <section className="space-y-5">
          <div className="space-y-1">
            <h2 className="text-lg font-black text-on-surface">Tu información (opcional)</h2>
            <p className="text-sm text-on-surface-variant">
              Nos ayuda a ponerte en contacto con el dueño si confirman la coincidencia.
            </p>
          </div>

          {/* No-matches notice */}
          {matches.length === 0 && (
            <div className="flex items-start gap-3 rounded-2xl bg-surface-container-low border border-outline-variant/20 p-4">
              <span className="material-symbols-outlined text-base text-on-surface-variant mt-0.5">
                info
              </span>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                No encontramos coincidencias, pero tu avistamiento se guardará para futuros reportes.
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* reporter_name */}
            <div className="space-y-1.5">
              <label
                htmlFor="reporter_name"
                className="block text-sm font-semibold text-on-surface"
              >
                Tu nombre
              </label>
              <input
                id="reporter_name"
                name="reporter_name"
                type="text"
                value={form.reporter_name}
                onChange={handleFormChange}
                placeholder="Ej: María García"
                className="w-full px-5 py-3.5 bg-surface-container-low border border-outline-variant/40 rounded-2xl text-sm font-medium focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none text-on-surface placeholder:text-on-surface-variant/40"
              />
            </div>

            {/* reporter_phone */}
            <div className="space-y-1.5">
              <label
                htmlFor="reporter_phone"
                className="block text-sm font-semibold text-on-surface"
              >
                Tu teléfono
              </label>
              <input
                id="reporter_phone"
                name="reporter_phone"
                type="tel"
                value={form.reporter_phone}
                onChange={handleFormChange}
                placeholder="Ej: +51 987 654 321"
                className="w-full px-5 py-3.5 bg-surface-container-low border border-outline-variant/40 rounded-2xl text-sm font-medium focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none text-on-surface placeholder:text-on-surface-variant/40"
              />
            </div>

            {/* seen_area */}
            <div className="space-y-1.5">
              <label
                htmlFor="seen_area"
                className="block text-sm font-semibold text-on-surface"
              >
                Zona donde lo viste
              </label>
              <input
                id="seen_area"
                name="seen_area"
                type="text"
                value={form.seen_area}
                onChange={handleFormChange}
                placeholder="Ej: Parque Kennedy, Miraflores"
                className="w-full px-5 py-3.5 bg-surface-container-low border border-outline-variant/40 rounded-2xl text-sm font-medium focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all outline-none text-on-surface placeholder:text-on-surface-variant/40"
              />
            </div>

            {/* Submit error */}
            {submitError && (
              <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-red-700">
                <span className="material-symbols-outlined text-sm">error</span>
                <span className="text-sm font-semibold">{submitError}</span>
              </div>
            )}

            {/* Submit button */}
            <button
              type="submit"
              disabled={isSubmitting || !analyzeResult}
              className="w-full py-4 rounded-2xl bg-primary-container text-on-primary font-black text-base tracking-tight transition-all duration-150 hover:bg-primary active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-on-primary border-t-transparent" />
                  Enviando...
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-base">send</span>
                  Confirmar Avistamiento
                </>
              )}
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
