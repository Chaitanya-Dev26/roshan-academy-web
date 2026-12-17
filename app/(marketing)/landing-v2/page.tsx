import type { Metadata } from "next";
import Nav from "@/components/landing-v2/Nav";
import Hero from "@/components/landing-v2/Hero";
import Platforms from "@/components/landing-v2/Platforms";
import Curriculum from "@/components/landing-v2/Curriculum";
import Calculator from "@/components/landing-v2/Calculator";
import Compare from "@/components/landing-v2/Compare";
import Mentor from "@/components/landing-v2/Mentor";
import Stories from "@/components/landing-v2/Stories";
import { Faq, Pricing } from "@/components/landing-v2/Pricing";
import FinalCta from "@/components/landing-v2/FinalCta";
import { mona } from "@/components/landing-v2/fonts";
import "@/app/theme-light.css";
import "./v2.css";

// Preview of the light landing page, compared against "/" before one is deleted
export const metadata: Metadata = {
  title: "Landing v2 preview",
  robots: { index: false, follow: false },
};

export default function LandingV2() {
  return (
    <div className={`theme-light min-h-screen ${mona.variable}`}>
      <Nav />
      <main>
        <Hero />
        <Platforms />
        <Curriculum />
        <Calculator />
        <Compare />
        <Mentor />
        <Stories />
        <Pricing />
        <Faq />
      </main>
      <FinalCta />
    </div>
  );
}
