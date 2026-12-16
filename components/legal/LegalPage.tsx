import { business } from "@/lib/content";

export type LegalSection = { heading: string; body: React.ReactNode[] };

/** One legal document: title, draft notice, numbered sections */
export function LegalPage({ title, intro, sections }: { title: { pre: string; accent: string }; intro: React.ReactNode; sections: LegalSection[] }) {
  return (
    <article className="mx-auto max-w-[760px] px-5 py-14 md:py-20">
      <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">Last updated {business.lastUpdated}</p>
      <h1 aria-label={`${title.pre} ${title.accent}`} className="mt-3 text-[clamp(2.25rem,5vw,3.5rem)] font-semibold leading-[1.05] tracking-[-0.04em]">
        {title.pre} <span className="font-serif font-normal italic">{title.accent}</span>
      </h1>
      {/* PLACEHOLDER notice: remove once a lawyer has reviewed the text */}
      <p className="mt-6 rounded-xl border border-accent/30 bg-accent/10 px-4 py-3 text-sm text-[#a9bbff]">
        Draft: this text is a placeholder and must be reviewed by a lawyer before launch.
      </p>
      <div className="mt-8 text-[15px] leading-relaxed text-fg/75">{intro}</div>
      <ol className="mt-10 space-y-10">
        {sections.map((s, i) => (
          <li key={s.heading}>
            <h2 className="text-lg font-medium text-fg">
              <span className="mr-3 font-mono text-xs text-muted">{String(i + 1).padStart(2, "0")}</span>
              {s.heading}
            </h2>
            <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-fg/70">
              {s.body.map((b, j) => (
                <p key={j}>{b}</p>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </article>
  );
}
