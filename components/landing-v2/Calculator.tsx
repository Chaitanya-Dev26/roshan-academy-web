import PositionCalculator from "./PositionCalculator";
import Reveal from "./Reveal";
import SectionHead from "./SectionHead";
import { btnPrimary, container } from "./ui";

/** Section 6: a free position-size calculator, a taste of the risk module */
export default function Calculator() {
  return (
    <Reveal as="section" id="calculator" className={`${container} scroll-mt-16 py-10 md:py-14`}>
      <SectionHead
        id="calculator-title"
        title="How many shares"
        accent="should you buy?"
        sub="Decide what you can afford to lose before you decide what to buy. Try it below. It is the first rule we teach."
      />

      <div
        aria-labelledby="calculator-title"
        className="rv mt-12 rounded-[30px] border border-accent/10 bg-[linear-gradient(180deg,#eef2ff_0%,#e3e9ff_100%)] p-2.5 [--d:0.15s] md:mt-14 md:p-3"
      >
        <PositionCalculator />

        <div className="mt-3 flex flex-col items-center justify-between gap-4 rounded-[22px] border border-line bg-white px-5 py-4 sm:flex-row md:px-6">
          <div className="text-center sm:text-left">
            <p className="text-[15px] font-semibold">This is Lesson 4.2 of Risk Management.</p>
            <p className="text-[14px] text-muted">Learn where to place stops, how to size trades and how to protect your capital.</p>
          </div>
          <a href="#pricing" className={`${btnPrimary} h-11`}>
            Join now
          </a>
        </div>
      </div>
    </Reveal>
  );
}
