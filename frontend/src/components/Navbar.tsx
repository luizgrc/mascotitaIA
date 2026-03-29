import Link from "next/link";

export function Navbar() {
  return (
    <nav className="fixed top-0 w-full z-50 bg-white/85 backdrop-blur-md shadow-[0_8px_32px_rgba(26,28,28,0.04)]">
      <div className="flex justify-between items-center px-8 py-4 max-w-screen-2xl mx-auto">
        <span className="text-2xl font-black text-zinc-900 tracking-tight">
          MascotitaIA
        </span>

        <div className="hidden md:flex items-center gap-8 font-bold tracking-tight text-sm">
          <Link href="/" className="text-red-600 font-bold border-b-2 border-red-600 pb-1">
            Inicio
          </Link>
          <Link href="/" className="text-zinc-600 font-medium hover:text-red-700 transition-colors">
            Mascotas Perdidas
          </Link>
          <Link href="/" className="text-zinc-600 font-medium hover:text-red-700 transition-colors">
            Reportar Avistamiento
          </Link>
        </div>

        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="bg-primary-container text-on-primary px-5 py-2.5 rounded-lg text-sm font-bold active:scale-95 duration-150 transition-all hover:bg-primary"
          >
            Publicar Mascota Perdida
          </Link>
          <span className="material-symbols-outlined text-zinc-600">pets</span>
        </div>
      </div>
    </nav>
  );
}
