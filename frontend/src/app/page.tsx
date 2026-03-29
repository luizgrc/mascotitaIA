import { Suspense } from "react";
import { Navbar } from "@/components/Navbar";
import { HeroSection } from "@/components/HeroSection";
import { SearchCard } from "@/components/SearchCard";
import { StatsRow } from "@/components/StatsRow";
import { Footer } from "@/components/Footer";

function SearchCardFallback() {
  return (
    <div className="relative bg-surface-container-lowest rounded-[2rem] p-4 md:p-8 shadow-[0_32px_64px_-16px_rgba(26,28,28,0.08)] border border-outline-variant/10 mb-16">
      <div className="h-10 w-64 rounded-full bg-surface-container-highest animate-pulse mb-6" />
      <div className="h-16 w-full rounded-2xl bg-surface-container-low animate-pulse" />
    </div>
  );
}

function StatsRowFallback() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
      {[1, 2, 3].map((i) => (
        <div key={i} className="bg-surface-container-lowest p-8 rounded-2xl border border-outline-variant/5">
          <div className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-surface-container-highest animate-pulse" />
            <div className="h-8 w-16 rounded bg-surface-container-highest animate-pulse" />
            <div className="h-3 w-24 rounded bg-surface-container-highest animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Home() {
  return (
    <>
      <Navbar />
      <main className="flex-grow pt-32 pb-20 px-6">
        <div className="max-w-4xl mx-auto">
          <HeroSection />
          <Suspense fallback={<SearchCardFallback />}>
            <SearchCard />
          </Suspense>
          <Suspense fallback={<StatsRowFallback />}>
            <StatsRow />
          </Suspense>
        </div>
      </main>
      <Footer />
    </>
  );
}
