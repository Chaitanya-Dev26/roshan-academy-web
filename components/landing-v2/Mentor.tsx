import Counter from "@/components/ui/Counter";
import { mentor } from "@/lib/content";
import Reveal from "./Reveal";
import SectionHead from "./SectionHead";
import { Photo, mentorPhoto } from "./Avatar";
import { container } from "./ui";

/** Section 8a: who teaches the course */
export default function Mentor() {
  return (
    <Reveal as="section" id="mentor" className={`${container} scroll-mt-16 py-10 md:py-14`}>
      <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        {/* Portrait (PLACEHOLDER photo until Roshan sends his own) */}
        <figure className="rv relative">
          <div className="relative aspect-[4/5] overflow-hidden rounded-[28px] border border-line bg-[linear-gradient(160deg,#eef2ff_0%,#dfe6ff_55%,#c9d5ff_100%)]">
            <svg aria-hidden viewBox="0 0 400 500" className="absolute inset-x-0 bottom-0 h-[82%] w-full text-accent/15">
              <circle cx="200" cy="170" r="78" fill="currentColor" />
              <path d="M40 500c0-110 72-190 160-190s160 80 160 190z" fill="currentColor" />
            </svg>
            <Photo src={mentorPhoto} className="object-[50%_25%]" />
            <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#0b1230]/80 via-[#0b1230]/30 to-transparent" />
            <figcaption className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-6 text-white md:p-7">
              <div>
                <p className="v2-display text-[22px] font-semibold leading-tight">{mentor.name}</p>
                <p className="mt-0.5 text-[14px] text-white/75">{mentor.role}</p>
              </div>
              {/* PLACEHOLDER year */}
              <p className="text-right text-[13px] leading-snug text-white/75">
                Trading since
                <span className="block text-[15px] font-semibold text-white">2015</span>
              </p>
            </figcaption>
          </div>
        </figure>

        {/* Story */}
        <div>
          <SectionHead id="mentor-title" align="left" compact title={mentor.heading.strong} accent={mentor.heading.soft} />
          <p className="rv mt-6 text-[17px] leading-relaxed text-muted [--d:0.12s]">{mentor.paragraph}</p>

          <dl className="rv mt-8 grid grid-cols-2 gap-3 [--d:0.2s]">
            {mentor.stats.map((s) => (
              <div key={s.label} className="flex flex-col-reverse rounded-2xl border border-line bg-white px-5 py-4">
                <dt className="mt-2 text-[13px] text-muted">{s.label}</dt>
                <dd className="v2-display text-[28px] font-semibold leading-none">
                  <Counter value={s.value} decimals={s.decimals} suffix={s.suffix} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </Reveal>
  );
}
