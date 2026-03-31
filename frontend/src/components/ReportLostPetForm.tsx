"use client";

import { useState, useRef, useEffect } from "react";
import { streamValidateImage, createLostPet, type ValidationResult } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

type ValidationState = "idle" | "analyzing" | "valid" | "invalid" | "error";
type SubmitState = "idle" | "submitting" | "success" | "error";

interface FormFields {
  name: string;
  species: string;
  breed: string;
  color_primary: string;
  last_seen_area: string;
  description: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function ReportLostPetForm() {
  // Upload state
  const [isDragOver, setIsDragOver] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Validation state
  const [validationState, setValidationState] = useState<ValidationState>("idle");
  const [aiDescription, setAiDescription] = useState<string>("");
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);
  const [validationError, setValidationError] = useState<string>("");
  const streamControllerRef = useRef<AbortController | null>(null);

  // Form fields
  const [fields, setFields] = useState<FormFields>({
    name: "",
    species: "perro",
    breed: "",
    color_primary: "",
    last_seen_area: "",
    description: "",
  });

  // Submit state
  const [submitState, setSubmitState] = useState<SubmitState>("idle");
  const [submitError, setSubmitError] = useState<string>("");

  // Cleanup stream on unmount
  useEffect(() => {
    return () => {
      streamControllerRef.current?.abort();
    };
  }, []);

  // Revoke preview URL on change/unmount
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // ─── Handlers ──────────────────────────────────────────────────────────────

  function resetValidation() {
    streamControllerRef.current?.abort();
    setValidationState("idle");
    setAiDescription("");
    setValidationResult(null);
    setValidationError("");
  }

  function handleImageUpload(file: File) {
    resetValidation();
    setSelectedFile(file);
    setSubmitState("idle");
    setSubmitError("");

    // Generate preview
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);

    // Start streaming validation
    setValidationState("analyzing");

    streamControllerRef.current = streamValidateImage(
      file,
      (chunk) => {
        setAiDescription((prev) => prev + chunk);
      },
      (result) => {
        setValidationResult(result);
        setValidationState(result.valid ? "valid" : "invalid");
        if (result.description) setAiDescription(result.description);
        if (!result.valid) {
          setValidationError("La imagen no fue reconocida como un perro o gato.");
        }
      },
      (reason) => {
        console.error("[validate]", reason);
        setValidationState("error");
        setValidationError(reason);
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
    if (file) handleImageUpload(file);
    // Reset input value so same file can be re-selected
    e.target.value = "";
  }

  function handleFieldChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) {
    setFields((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedFile || !validationResult || validationState !== "valid") return;

    setSubmitState("submitting");
    setSubmitError("");

    const formData = new FormData();
    formData.append("image", selectedFile);
    formData.append("user_id", "1");
    formData.append("size", "medium");
    formData.append("validation_token", validationResult.token);
    formData.append("species", fields.species);
    if (fields.name.trim()) formData.append("name", fields.name.trim());
    if (fields.breed.trim()) formData.append("breed", fields.breed.trim());
    if (fields.color_primary.trim())
      formData.append("color_primary", fields.color_primary.trim());
    formData.append("last_seen_area", fields.last_seen_area);
    if (fields.description.trim())
      formData.append("description", fields.description.trim());

    try {
      await createLostPet(formData);
      setSubmitState("success");
    } catch (err) {
      setSubmitState("error");
      setSubmitError(
        err instanceof Error ? err.message : "Error al reportar mascota. Intenta de nuevo."
      );
    }
  }

  // ─── Derived ───────────────────────────────────────────────────────────────

  const isFormEnabled = validationState === "valid";
  const isSubmitting = submitState === "submitting";

  // ─── Render ────────────────────────────────────────────────────────────────

  if (submitState === "success") {
    return (
      <div className="bg-surface-container-lowest rounded-2xl shadow-[0_8px_32px_rgba(26,28,28,0.06)] border border-outline-variant/20 p-10 text-center">
        <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-6">
          <span className="material-symbols-outlined text-green-600 text-3xl">check_circle</span>
        </div>
        <h2 className="text-2xl font-black text-on-surface mb-3">
          ¡Tu mascota fue reportada!
        </h2>
        <p className="text-on-surface-variant font-medium leading-relaxed max-w-sm mx-auto">
          Te notificaremos si alguien la encuentra. Comparte el reporte para aumentar las chances.
        </p>
        <button
          onClick={() => {
            setSubmitState("idle");
            setSelectedFile(null);
            setPreviewUrl(null);
            resetValidation();
            setFields({
              name: "",
              species: "perro",
              breed: "",
              color_primary: "",
              last_seen_area: "",
              description: "",
            });
          }}
          className="mt-8 px-8 py-3 bg-primary-container text-on-primary rounded-xl font-bold text-sm hover:bg-primary transition-colors active:scale-95 duration-150"
        >
          Reportar otra mascota
        </button>
      </div>
    );
  }

  return (
    <div className="bg-surface-container-lowest rounded-2xl shadow-[0_8px_32px_rgba(26,28,28,0.06)] border border-outline-variant/20 overflow-hidden">
      {/* Header */}
      <div className="px-8 pt-8 pb-6 border-b border-outline-variant/20">
        <h1 className="text-2xl font-black text-on-surface tracking-tight">
          Reportar Mascota Perdida
        </h1>
        <p className="mt-1.5 text-sm text-on-surface-variant font-medium leading-relaxed">
          Sube una foto clara de tu mascota. La IA analizará la imagen y completará los datos automáticamente.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="px-8 py-7 space-y-8">
        {/* ── Paso 1: Upload ─────────────────────────────────────────── */}
        <section className="space-y-4">
          <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant/60">
            Paso 1 — Foto de tu mascota
          </p>

          {/* Drop zone */}
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={() => fileInputRef.current?.click()}
            className={[
              "relative border-2 border-dashed rounded-2xl cursor-pointer transition-all duration-200 overflow-hidden",
              isDragOver
                ? "border-primary-container bg-primary-fixed/10 scale-[1.01]"
                : validationState === "valid"
                ? "border-green-400 bg-green-50/50"
                : validationState === "invalid"
                ? "border-red-400 bg-red-50/50"
                : "border-outline-variant hover:border-primary-container/60 hover:bg-surface-container-low/50",
            ].join(" ")}
          >
            {previewUrl ? (
              /* Image preview */
              <div className="relative">
                <img
                  src={previewUrl}
                  alt="Vista previa"
                  className="w-full h-56 object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between">
                  <span className="text-white text-sm font-semibold truncate max-w-[200px]">
                    {selectedFile?.name}
                  </span>
                  <span className="text-white/80 text-xs font-medium bg-black/30 px-2 py-0.5 rounded-full">
                    Haz clic para cambiar
                  </span>
                </div>
              </div>
            ) : (
              /* Empty state */
              <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
                <span className="material-symbols-outlined text-5xl text-on-surface-variant/30 mb-3">
                  cloud_upload
                </span>
                <p className="text-base font-bold text-on-surface">
                  Arrastra tu foto aquí o haz clic para seleccionar
                </p>
                <p className="mt-1.5 text-sm text-on-surface-variant">
                  JPG, PNG, WebP &middot; hasta 5 MB
                </p>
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

          {/* AI Analysis Card */}
          {validationState !== "idle" && (
            <div
              className={[
                "rounded-2xl border p-4 space-y-3 transition-all duration-300",
                validationState === "valid"
                  ? "border-green-200 bg-green-50"
                  : validationState === "invalid"
                  ? "border-red-200 bg-red-50"
                  : validationState === "error"
                  ? "border-orange-200 bg-orange-50"
                  : "border-outline-variant/20 bg-surface-container-low",
              ].join(" ")}
            >
              {/* Status row */}
              <div className="flex items-center gap-3">
                {validationState === "analyzing" && (
                  <>
                    <div className="h-4 w-4 flex-shrink-0 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                    <span className="text-sm font-semibold text-on-surface-variant">
                      Analizando imagen...
                    </span>
                  </>
                )}
                {validationState === "valid" && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-100 text-green-700 text-sm font-bold">
                    <span className="material-symbols-outlined text-base leading-none">check_circle</span>
                    Imagen validada
                  </span>
                )}
                {validationState === "invalid" && (
                  <div className="space-y-0.5">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-100 text-red-700 text-sm font-bold">
                      <span className="material-symbols-outlined text-base leading-none">cancel</span>
                      Imagen no válida
                    </span>
                    {validationError && (
                      <p className="text-xs text-red-600 font-medium pl-1">
                        {validationError}
                      </p>
                    )}
                  </div>
                )}
                {validationState === "error" && (
                  <div className="space-y-0.5">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100 text-orange-700 text-sm font-bold">
                      <span className="material-symbols-outlined text-base leading-none">warning</span>
                      Error al analizar
                    </span>
                    {validationError && (
                      <p className="text-xs text-orange-600 font-medium pl-1">
                        {validationError}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Typewriter description */}
              {aiDescription && (
                <div className="space-y-1">
                  <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant/50">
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
        </section>

        {/* ── Paso 2: Datos de la mascota ─────────────────────────── */}
        <section
          className={[
            "space-y-5 transition-all duration-300",
            !isFormEnabled ? "opacity-40 pointer-events-none select-none" : "",
          ].join(" ")}
          aria-disabled={!isFormEnabled}
        >
          <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant/60">
            Paso 2 — Datos de tu mascota
          </p>

          {/* Name */}
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-on-surface">
              Nombre de tu mascota{" "}
              <span className="text-on-surface-variant/50 font-normal">(opcional)</span>
            </label>
            <input
              type="text"
              name="name"
              value={fields.name}
              onChange={handleFieldChange}
              placeholder="Ej: Max"
              disabled={!isFormEnabled}
              className="w-full px-4 py-3 rounded-xl bg-surface-container-low border border-outline-variant/40 text-sm font-medium text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all"
            />
          </div>

          {/* Species chips */}
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-on-surface">Especie</label>
            <div className="flex gap-2">
              {(
                [
                  { value: "perro", label: "Perro", icon: "pets" },
                  { value: "gato", label: "Gato", icon: "cruelty_free" },
                  { value: "otro", label: "Otro", icon: "help_outline" },
                ] as const
              ).map(({ value, label, icon }) => (
                <button
                  key={value}
                  type="button"
                  disabled={!isFormEnabled}
                  onClick={() =>
                    isFormEnabled &&
                    setFields((prev) => ({ ...prev, species: value }))
                  }
                  className={[
                    "flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-bold transition-all duration-150 active:scale-95",
                    fields.species === value
                      ? "bg-primary-container text-on-primary border-primary-container shadow-sm"
                      : "bg-surface-container-low text-on-surface-variant border-outline-variant/40 hover:border-primary-container/40",
                  ].join(" ")}
                >
                  <span className="material-symbols-outlined text-base leading-none">
                    {icon}
                  </span>
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Breed */}
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-on-surface">Raza</label>
            <input
              type="text"
              name="breed"
              value={fields.breed}
              onChange={handleFieldChange}
              placeholder="Ej: Labrador Retriever"
              disabled={!isFormEnabled}
              className="w-full px-4 py-3 rounded-xl bg-surface-container-low border border-outline-variant/40 text-sm font-medium text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all"
            />
          </div>

          {/* Color */}
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-on-surface">
              Color principal
            </label>
            <input
              type="text"
              name="color_primary"
              value={fields.color_primary}
              onChange={handleFieldChange}
              placeholder="Ej: Marrón dorado"
              disabled={!isFormEnabled}
              className="w-full px-4 py-3 rounded-xl bg-surface-container-low border border-outline-variant/40 text-sm font-medium text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all"
            />
          </div>

          {/* Last seen area — required */}
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-on-surface">
              Zona donde fue visto por última vez{" "}
              <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="last_seen_area"
              value={fields.last_seen_area}
              onChange={handleFieldChange}
              placeholder="Ej: Miraflores, Lima"
              required
              disabled={!isFormEnabled}
              className="w-full px-4 py-3 rounded-xl bg-surface-container-low border border-outline-variant/40 text-sm font-medium text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all"
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-on-surface">
              Descripción adicional
            </label>
            <textarea
              name="description"
              value={fields.description}
              onChange={handleFieldChange}
              placeholder="Señas particulares, collar, comportamiento..."
              rows={4}
              disabled={!isFormEnabled}
              className="w-full px-4 py-3 rounded-xl bg-surface-container-low border border-outline-variant/40 text-sm font-medium text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all resize-none"
            />
          </div>
        </section>

        {/* ── Submit ─────────────────────────────────────────────────── */}
        <div className="space-y-3 pt-1">
          <button
            type="submit"
            disabled={!isFormEnabled || isSubmitting}
            className={[
              "w-full py-4 rounded-2xl font-black text-base tracking-tight transition-all duration-200",
              isFormEnabled && !isSubmitting
                ? "bg-primary-container text-on-primary hover:bg-primary hover:shadow-lg hover:shadow-primary/20 active:scale-[0.98]"
                : "bg-surface-container-high text-on-surface-variant/40 cursor-not-allowed",
            ].join(" ")}
          >
            {isSubmitting ? (
              <span className="flex items-center justify-center gap-3">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/60 border-t-transparent" />
                Reportando...
              </span>
            ) : (
              "Reportar Mascota Perdida"
            )}
          </button>

          {submitState === "error" && submitError && (
            <p className="text-sm text-red-600 font-medium text-center">
              {submitError}
            </p>
          )}

          {!isFormEnabled && validationState === "idle" && !selectedFile && (
            <p className="text-xs text-on-surface-variant/50 text-center font-medium">
              Sube una foto para continuar
            </p>
          )}
        </div>
      </form>
    </div>
  );
}
