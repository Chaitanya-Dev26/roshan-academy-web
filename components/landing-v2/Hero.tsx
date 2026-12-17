import MarketStatus from "@/components/ui/MarketStatus";
import { lesson } from "@/lib/content";
import HeroCards from "./HeroCards";
import { btnPrimary, btnSecondary } from "./ui";

/* ---------------------------------------------------------------- shared */

function Arrow() {
  return (
    <svg aria-hidden width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M3 8h10M9 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function PlayGlyph() {
  return (
    <svg aria-hidden width="11" height="11" viewBox="0 0 12 12" fill="currentColor" className="-ml-0.5">
      <path d="M3 1.8v8.4a.6.6 0 00.9.5l6.6-4.2a.6.6 0 000-1L3.9 1.3a.6.6 0 00-.9.5z" />
    </svg>
  );
}

/** Soft blue panel the hero sits in (light rays + faint grid, bluer towards the bottom) */
function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <section className="p-2 md:p-3">
      <div
        className={`relative isolate overflow-hidden rounded-[24px] border border-line bg-[linear-gradient(180deg,#ffffff_0%,#f4f7ff_40%,#dfe7ff_100%)] md:rounded-[32px] ${className}`}
      >
        <div
          aria-hidden
          className="absolute inset-0 -z-10 opacity-60 [background-image:linear-gradient(to_right,rgba(47,91,255,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(47,91,255,0.07)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_35%,#000_20%,transparent_80%)]"
        />
        <div aria-hidden className="absolute -top-56 left-[6%] -z-10 h-[760px] w-36 rotate-[28deg] bg-white/70 blur-3xl" />
        <div aria-hidden className="absolute -top-56 left-[22%] -z-10 h-[760px] w-20 rotate-[28deg] bg-white/60 blur-3xl" />
        <div aria-hidden className="absolute -bottom-40 left-1/2 -z-10 h-80 w-[70%] -translate-x-1/2 rounded-full bg-accent/20 blur-[90px]" />
        {children}
      </div>
    </section>
  );
}

/** Badge, headline, one line, two buttons */
function Intro() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center px-5 text-center">
      <div className="v2-rise inline-flex rounded-full border border-line bg-white/80 px-3.5 py-1.5 shadow-[0_1px_2px_rgba(16,24,40,0.05)] backdrop-blur">
        <MarketStatus compact />
      </div>

      <h1 className="v2-display v2-rise mt-7 text-[clamp(2.75rem,6.6vw,5.5rem)] font-medium leading-[1.02] [animation-delay:0.08s]">
        Stop gambling.
        <br />
        Start <span className="text-accent">trading.</span>
      </h1>

      <p className="v2-rise mt-6 max-w-[30rem] text-[17px] leading-relaxed text-muted [animation-delay:0.16s]">
        A step-by-step system for price action, risk and discipline. No tips, no calls. Skills you keep for life.
      </p>

      <div className="v2-rise mt-9 flex flex-wrap items-center justify-center gap-3 [animation-delay:0.24s]">
        <a href="#pricing" className={btnPrimary}>
          Join now <Arrow />
        </a>
        <a href="#lesson" className={btnSecondary}>
          <PlayGlyph />
          Watch a free lesson
          <span aria-hidden className="h-4 w-px bg-line-strong" />
          <span className="text-muted tabular-nums">{lesson.duration}</span>
        </a>
      </div>
    </div>
  );
}

export default function Hero() {
  return (
    <Panel className="pb-[290px] pt-32 sm:pb-[330px] md:pt-36 lg:pb-[280px]">
      <Intro />
      <HeroCards />
    </Panel>
  );
}
