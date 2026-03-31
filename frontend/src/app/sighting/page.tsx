import { SightingAnalyzeFlow } from "@/components/SightingAnalyzeFlow";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export const metadata = { title: "Reportar Avistamiento — MascotitaIA" };

export default function SightingPage() {
  return (
    <>
      <Navbar />
      <main className="flex-grow pt-32 pb-20 px-6">
        <div className="max-w-3xl mx-auto">
          <SightingAnalyzeFlow />
        </div>
      </main>
      <Footer />
    </>
  );
}
