import { results } from "@/lib/content";
import Reveal from "./Reveal";
import SectionHead from "./SectionHead";
import StoriesCarousel from "./StoriesCarousel";
import { container } from "./ui";

/** Section 8b: student stories. PLACEHOLDER quotes until real ones arrive. */
export default function Stories() {
  return (
    <Reveal as="section" id="reviews" className="scroll-mt-16 overflow-hidden py-10 md:py-14">
      <div className={container}>
        <SectionHead id="reviews-title" title={results.heading.strong} accent={results.heading.soft} />
      </div>
      <div className="rv mt-8 [--d:0.15s] md:mt-10">
        <StoriesCarousel stories={results.testimonials} />
      </div>
      <p className={`${container} mt-6 text-center text-[12px] text-muted/80`}>{results.note}</p>
    </Reveal>
  );
}
