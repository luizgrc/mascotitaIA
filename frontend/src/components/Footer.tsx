export function Footer() {
  return (
    <footer className="w-full border-t border-zinc-200/15 bg-zinc-50 mt-auto">
      <div className="flex flex-col md:flex-row justify-between items-center px-12 py-8 max-w-screen-2xl mx-auto gap-4">
        <span className="text-xs uppercase tracking-widest text-zinc-500 text-center md:text-left">
          Impulsado por IA &middot; Gratis &middot; Open Source
        </span>

        <span className="text-xs text-zinc-400 text-center">
          Hecho con{" "}
          <span className="material-symbols-outlined text-red-500 align-middle text-sm">favorite</span>
          {" "}para la{" "}
          <span className="font-semibold text-zinc-500">Hackathon de MiduDev</span>
        </span>

        <span className="text-xs text-zinc-400">
          © {new Date().getFullYear()} MascotitaIA
        </span>
      </div>
    </footer>
  );
}
