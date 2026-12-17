import { business } from "@/lib/content";

export type LegalSection = { heading: string; body: React.ReactNode[] };

/** One legal document: title, draft notice, numbered sections */
export function LegalPage({ title, intro, sections }: { title: { pre: string; accent: string }; intro: React.ReactNode; sections: LegalSection[] }) {
  return (
    <article className="mx-auto max-w-[720px] px-5 py-12 md:py-16">
      <p className="text-[13px] text-muted">Last updated {business.lastUpdated}</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-[-0.025em]">{`${title.pre} ${title.accent}`.replace(/\.$/, "")}</h1>
      {/* PLACEHOLDER notice: remove once a lawyer has reviewed the text */}
      <p className="mt-6 rounded-md border border-accent/30 bg-accent/10 px-3.5 py-2.5 text-sm text-[#a9bbff]">
        Draft: this text is a placeholder and must be reviewed by a lawyer before launch.
      </p>
      <div className="mt-8 border-b border-line pb-8 text-[15px] leading-relaxed text-fg/75">{intro}</div>
      <ol className="mt-8 space-y-9">
        {sections.map((s, i) => (
          <li key={s.heading} className="grid gap-x-3 sm:grid-cols-[1.75rem_1fr]">
            <span className="font-mono text-sm tabular-nums text-muted sm:pt-px">{i + 1}.</span>
            <div>
              <h2 className="text-base font-medium text-fg">{s.heading}</h2>
              <div className="mt-2.5 space-y-3 text-[15px] leading-relaxed text-fg/70">
                {s.body.map((b, j) => (
                  <p key={j}>{b}</p>
                ))}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </article>
  );
}
