"use client";

import { useEffect, useState } from "react";
import { getLostPets, getSightings } from "@/lib/api";
import { ComingSoonModal } from "@/components/ComingSoonModal";

interface StatItem {
  icon: string;
  label: string;
  value: number | null;
  comingSoon?: boolean;
}

export function StatsRow() {
  const [stats, setStats] = useState<StatItem[]>([
    { icon: "pets", label: "Mascotas Perdidas", value: null },
    { icon: "visibility", label: "Avistamientos", value: null, comingSoon: true },
    { icon: "handshake", label: "Mascotas Reunidas", value: null, comingSoon: true },
  ]);
  const [modalFeature, setModalFeature] = useState<string | null>(null);

  useEffect(() => {
    async function fetchStats() {
      try {
        const [lostPets, sightings] = await Promise.all([getLostPets(), getSightings()]);

        setStats([
          { icon: "pets", label: "Mascotas Perdidas", value: lostPets.length },
          { icon: "visibility", label: "Avistamientos", value: sightings.length, comingSoon: true },
          { icon: "handshake", label: "Mascotas Reunidas", value: 0, comingSoon: true },
        ]);
      } catch {
        // Keep nulls on error
      }
    }
    fetchStats();
  }, []);

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        {stats.map((stat) => (
          <div
            key={stat.label}
            onClick={() => stat.comingSoon && setModalFeature(stat.label)}
            className={[
              "bg-surface-container-lowest p-8 rounded-2xl shadow-[0_4px_24px_rgba(26,28,28,0.02)] border border-outline-variant/5 group hover:bg-surface-container-low transition-colors duration-300",
              stat.comingSoon ? "cursor-pointer" : "",
            ].join(" ")}
          >
            <div className="flex flex-col items-center text-center">
              <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4 text-primary group-hover:scale-110 transition-transform">
                <span className="material-symbols-outlined">{stat.icon}</span>
              </div>
              <span className="text-3xl font-black text-on-surface mb-1">
                {stat.value !== null ? stat.value : (
                  <span className="inline-block h-8 w-12 animate-pulse rounded bg-surface-container-highest" />
                )}
              </span>
              <span className="text-xs font-bold uppercase tracking-widest text-on-surface-variant/70">
                {stat.label}
              </span>
            </div>
          </div>
        ))}
      </div>

      <ComingSoonModal
        open={modalFeature !== null}
        onClose={() => setModalFeature(null)}
        featureName={modalFeature ?? undefined}
      />
    </>
  );
}
