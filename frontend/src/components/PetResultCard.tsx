import Image from "next/image";

export interface PetResult {
  id: number;
  name: string;
  species: string;
  breed?: string;
  colors?: string;
  area?: string;
  date?: string;
  image_url?: string;
  description?: string;
}

interface PetResultCardProps {
  pet: PetResult;
}

export function PetResultCard({ pet }: PetResultCardProps) {
  return (
    <div className="bg-surface-container-lowest rounded-xl border border-outline-variant overflow-hidden shadow-sm hover:shadow-md transition-shadow">
      {pet.image_url && (
        <div className="relative aspect-[4/3] overflow-hidden bg-surface-container-highest">
          <Image
            src={pet.image_url}
            alt={pet.name || "Mascota"}
            fill
            sizes="(max-width: 640px) 100vw, 50vw"
            className="object-cover"
          />
        </div>
      )}
      <div className="p-4 space-y-2">
        <h3 className="text-lg font-bold text-on-surface">{pet.name || "Sin nombre"}</h3>
        <div className="flex flex-wrap gap-2">
          {pet.species && (
            <span className="text-xs font-medium bg-surface-container-low text-on-surface-variant px-2.5 py-1 rounded-full">
              {pet.species}
            </span>
          )}
          {pet.breed && (
            <span className="text-xs font-medium bg-surface-container-low text-on-surface-variant px-2.5 py-1 rounded-full">
              {pet.breed}
            </span>
          )}
          {pet.colors && (
            <span className="text-xs font-medium bg-surface-container-low text-on-surface-variant px-2.5 py-1 rounded-full">
              {pet.colors}
            </span>
          )}
        </div>
        {pet.area && (
          <p className="text-sm text-on-surface-variant">
            <span className="font-medium">Zona:</span> {pet.area}
          </p>
        )}
        {pet.date && (
          <p className="text-sm text-on-surface-variant">
            <span className="font-medium">Fecha:</span> {pet.date}
          </p>
        )}
        {pet.description && (
          <p className="text-sm text-on-surface-variant line-clamp-2">{pet.description}</p>
        )}
      </div>
    </div>
  );
}
