import Link from "next/link";

export function Footer() {
  return (
    <footer className="w-full border-t border-zinc-200/15 bg-zinc-50 mt-auto">
      <div className="flex flex-col md:flex-row justify-between items-center px-12 py-8 max-w-screen-2xl mx-auto">
        <span className="text-xs uppercase tracking-widest text-zinc-500 mb-4 md:mb-0">
          Impulsado por IA &middot; Gratis &middot; Open Source
        </span>

        <div className="flex gap-8 items-center">
          <Link href="/" className="text-xs uppercase tracking-widest text-zinc-500 hover:underline hover:text-red-600 transition-colors">
            Privacidad
          </Link>
          <Link href="/" className="text-xs uppercase tracking-widest text-zinc-500 hover:underline hover:text-red-600 transition-colors">
            Términos
          </Link>
          <Link href="/" className="text-xs uppercase tracking-widest text-zinc-500 hover:underline hover:text-red-600 transition-colors">
            Contacto
          </Link>
        </div>

        <div className="mt-4 md:mt-0 flex gap-4">
          <span className="material-symbols-outlined text-zinc-400 text-sm">favorite</span>
          <span className="material-symbols-outlined text-zinc-400 text-sm">share</span>
        </div>
      </div>
    </footer>
  );
}
