import Image from "next/image";
import type { MatchCandidate } from "@/lib/api";

export interface MatchCardProps {
  match: MatchCandidate;
  rank: number;
  isSelected: boolean;
  onSelect: () => void;
}

export function MatchCard({ match, rank, isSelected, onSelect }: MatchCardProps) {
  const pct = Math.min(100, Math.round(match.score));

  const scoreBadge =
    pct >= 70
      ? "bg-green-100 text-green-800 ring-1 ring-green-300"
      : pct >= 50
      ? "bg-orange-100 text-orange-800 ring-1 ring-orange-300"
      : "bg-red-100 text-red-700 ring-1 ring-red-300";

  return (
    <div
      className={`flex items-center gap-4 rounded-2xl border p-3 transition-all duration-200 cursor-pointer ${
        isSelected
          ? "border-primary-container bg-primary-fixed/20 shadow-md"
          : "border-outline-variant/30 bg-surface-container-lowest hover:border-outline-variant hover:shadow-sm"
      }`}
      style={{
        animation: `slideInFromRight 0.3s ease-out both`,
        animationDelay: `${rank * 80}ms`,
      }}
      onClick={onSelect}
    >
      {/* Rank badge */}
      <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center justify-center">
        {rank}
      </span>

      {/* Photo */}
      <div className="flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden bg-surface-container-highest">
        {match.image_url ? (
          <Image
            src={match.image_url}
            alt={match.name ?? "Mascota perdida"}
            width={64}
            height={64}
            className="w-full h-full object-cover"
            unoptimized
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="material-symbols-outlined text-2xl text-on-surface-variant/40">
              pets
            </span>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0 space-y-1">
        {match.name ? (
          <p className="font-bold text-on-surface text-sm truncate">{match.name}</p>
        ) : (
          <p className="text-sm italic text-on-surface-variant truncate">Sin nombre</p>
        )}

        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold ${scoreBadge}`}
        >
          {pct}% coincidencia
        </span>

        {match.last_seen_area && (
          <p className="text-xs text-on-surface-variant truncate flex items-center gap-1">
            <span className="material-symbols-outlined text-xs">location_on</span>
            {match.last_seen_area}
          </p>
        )}
      </div>

      {/* Select button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        className={`flex-shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-150 active:scale-95 ${
          isSelected
            ? "bg-primary-container text-on-primary"
            : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
        }`}
      >
        {isSelected ? "Seleccionado ✓" : "Seleccionar"}
      </button>

    </div>
  );
}
