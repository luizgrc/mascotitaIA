"use client";

import { useEffect } from "react";

interface ComingSoonModalProps {
  open: boolean;
  onClose: () => void;
  featureName?: string;
}

export function ComingSoonModal({ open, onClose, featureName }: ComingSoonModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      onClick={onClose}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />

      {/* Card */}
      <div
        className="relative bg-surface-container-lowest rounded-3xl shadow-2xl w-full max-w-sm p-8 flex flex-col items-center text-center gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-on-surface-variant hover:text-on-surface transition-colors"
          aria-label="Cerrar"
        >
          <span className="material-symbols-outlined text-xl">close</span>
        </button>

        {/* Icon */}
        <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
          <span className="material-symbols-outlined text-3xl text-primary">rocket_launch</span>
        </div>

        {/* Title */}
        <h2 className="text-xl font-black text-on-surface tracking-tight">
          ¡Próximamente!
        </h2>

        {/* Subtitle */}
        {featureName && (
          <p className="text-sm font-semibold text-primary uppercase tracking-widest">
            {featureName}
          </p>
        )}

        {/* Body */}
        <p className="text-sm text-on-surface-variant leading-relaxed">
          Estamos trabajando en esta funcionalidad. Muy pronto vas a poder acceder a ella.
        </p>

        {/* CTA */}
        <button
          onClick={onClose}
          className="mt-2 w-full py-3 cursor-pointer rounded-2xl bg-primary text-white font-bold text-sm tracking-wide hover:bg-primary/90 transition-colors"
        >
          Entendido
        </button>
      </div>
    </div>
  );
}
