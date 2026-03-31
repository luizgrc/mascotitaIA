import { ReportLostPetForm } from "@/components/ReportLostPetForm";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export const metadata = { title: "Reportar Mascota Perdida — MascotitaIA" };

export default function ReportPage() {
  return (
    <>
      <Navbar />
      <main className="flex-grow pt-32 pb-20 px-6">
        <div className="max-w-2xl mx-auto">
          <ReportLostPetForm />
        </div>
      </main>
      <Footer />
    </>
  );
}
