import SiteNav from "@/components/ui/SiteNav";
import GlowTracker from "@/components/ui/GlowTracker";
import RevealController from "@/components/ui/RevealController";
import Preloader from "@/components/sections/Preloader";
import Hero from "@/components/sections/Hero";
import Journey from "@/components/sections/Journey";
import GiantWord from "@/components/sections/GiantWord";
import Mentor from "@/components/sections/Mentor";
import Curriculum from "@/components/sections/Curriculum";
import LessonPreview from "@/components/sections/LessonPreview";
import Results from "@/components/sections/Results";
import Pricing from "@/components/sections/Pricing";
import FAQ from "@/components/sections/FAQ";
import FinalCTA from "@/components/sections/FinalCTA";
import Footer from "@/components/sections/Footer";

export default function Home() {
  return (
    <>
      <Preloader />
      <SiteNav />
      <main>
        <Hero />
        <Journey />
        <GiantWord />
        <Mentor />
        <Curriculum />
        <LessonPreview />
        <Results />
        <Pricing />
        <FAQ />
        <FinalCTA />
      </main>
      <Footer />

      {/* Behaviour-only helpers (render nothing) */}
      <GlowTracker />
      <RevealController />
    </>
  );
}
