"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ComingSoonModal } from "@/components/ComingSoonModal";

export function Navbar() {
  const pathname = usePathname();
  const [modalOpen, setModalOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href;
  };

  const linkClass = (href: string) =>
    isActive(href)
      ? "text-red-600 font-bold border-b-2 border-red-600 pb-1"
      : "text-zinc-600 font-medium hover:text-red-700 transition-colors";

  return (
    <>
      <nav className="fixed top-0 w-full z-50 bg-white/85 backdrop-blur-md shadow-[0_8px_32px_rgba(26,28,28,0.04)]">
        <div className="flex items-center px-8 py-4 max-w-screen-2xl mx-auto">
          <span className="text-2xl font-black text-zinc-900 tracking-tight w-48">
            MascotitaIA
          </span>

          <div className="flex-1 hidden md:flex justify-center items-center gap-8 font-bold tracking-tight text-sm">
            <Link href="/" className={linkClass("/")}>
              Mascotas Perdidas
            </Link>
            <Link href="/report" className={linkClass("/report")}>
              Reportar Mascota Perdida
            </Link>
          </div>

          <div className="w-60 flex justify-end items-center gap-4">
            <span className="material-symbols-outlined text-zinc-600">pets</span>
            <button
              onClick={() => setModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-sm font-bold tracking-tight hover:bg-primary/90 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">folder_shared</span>
              Mis Reportes
            </button>
            <span className="material-symbols-outlined text-zinc-600">pets</span>
          </div>
        </div>
      </nav>

      <ComingSoonModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        featureName="Mis Reportes"
      />
    </>
  );
}
