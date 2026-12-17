import Reveal from "./Reveal";
import SectionHead from "./SectionHead";
import { btnPrimary, btnSecondary, container } from "./ui";

type Mark = "yes" | "no" | "some";

// Honest, general comparison. No named competitors.
const rows: { label: string; tips: Mark; videos: Mark; us: Mark }[] = [
  { label: "A step-by-step path, from basics to live trading", tips: "no", videos: "some", us: "yes" },
  { label: "Risk management taught before strategies", tips: "no", videos: "some", us: "yes" },
  { label: "Teaches you to find your own trades", tips: "no", videos: "some", us: "yes" },
  { label: "No buy or sell calls to copy", tips: "no", videos: "yes", us: "yes" },
  { label: "Notes and downloads with every lesson", tips: "no", videos: "no", us: "yes" },
  { label: "A mentor who answers your questions", tips: "some", videos: "no", us: "yes" },
];

const markLabel: Record<Mark, string> = { yes: "Yes", no: "No", some: "Sometimes" };

function Icon({ mark, onBlue = false }: { mark: Mark; onBlue?: boolean }) {
  if (mark === "yes") {
    return (
      <span
        role="img"
        aria-label={markLabel.yes}
        className={`grid size-6 place-items-center rounded-full ${onBlue ? "bg-white text-accent" : "bg-up/12 text-[#0b8a51]"}`}
      >
        <svg width="11" height="11" viewBox="0 0 8 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M1.6 4.2l1.6 1.6L6.4 2.4" />
        </svg>
      </span>
    );
  }
  if (mark === "no") {
    return (
      <span role="img" aria-label={markLabel.no} className="grid size-6 place-items-center rounded-full bg-down/10 text-down">
        <svg width="9" height="9" viewBox="0 0 8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
          <path d="M2 2l4 4M6 2L2 6" />
        </svg>
      </span>
    );
  }
  return (
    <span role="img" aria-label={markLabel.some} className="grid size-6 place-items-center rounded-full bg-fg/[0.06] text-muted">
      <svg width="9" height="9" viewBox="0 0 8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
        <path d="M2 4h4" />
      </svg>
    </span>
  );
}

/** Section 7: why the course, compared with tip groups and free videos */
export default function Compare() {
  return (
    <Reveal as="section" className={`${container} py-10 md:py-14`}>
      <div className="grid items-center gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <div>
          <SectionHead
            id="compare-title"
            align="left"
            title="Not another"
            accent="tips channel."
            sub="Tip groups tell you what to buy today. We teach you how to decide for yourself, on every trade after this one."
          />
          <div className="rv mt-8 flex flex-wrap gap-3 [--d:0.18s]">
            <a href="#pricing" className={btnPrimary}>
              Join now
            </a>
            <a href="#curriculum" className={btnSecondary}>
              See the curriculum
            </a>
          </div>
        </div>

        <div className="rv rounded-[28px] border border-line bg-white p-2 shadow-[0_30px_60px_-40px_rgba(16,24,40,0.35)] [--d:0.12s] sm:p-3">
          <table aria-labelledby="compare-title" className="w-full border-separate border-spacing-0 text-left">
            <thead>
              <tr className="text-[12px] font-medium text-muted sm:text-[13px]">
                <th scope="col" className="border-b border-line px-3 py-4 font-medium sm:px-4">
                  What you get
                </th>
                <th scope="col" className="w-14 border-b border-line px-1 py-4 text-center font-medium sm:w-24">
                  Tip groups
                </th>
                <th scope="col" className="w-14 border-b border-line px-1 py-4 text-center font-medium sm:w-24">
                  Free videos
                </th>
                <th scope="col" className="w-[4.5rem] rounded-t-2xl bg-accent px-1 py-4 text-center sm:w-28">
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-white sm:text-[14px]">
                    <svg aria-hidden width="14" height="14" viewBox="0 0 26 26" className="max-sm:hidden">
                      <rect x="3" y="9" width="4" height="10" rx="1" fill="currentColor" opacity="0.55" />
                      <rect x="11" y="5" width="4" height="14" rx="1" fill="currentColor" opacity="0.8" />
                      <rect x="19" y="2" width="4" height="13" rx="1" fill="currentColor" />
                    </svg>
                    Roshan
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const last = i === rows.length - 1;
                return (
                  <tr key={r.label} className="rv" style={{ ["--d" as string]: `${0.2 + i * 0.07}s` }}>
                    <th scope="row" className={`px-3 py-4 text-[13.5px] font-medium leading-snug text-fg sm:px-4 sm:text-[15px] ${last ? "" : "border-b border-line"}`}>
                      {r.label}
                    </th>
                    <td className={`text-center ${last ? "" : "border-b border-line"}`}>
                      <span className="inline-grid align-middle">
                        <Icon mark={r.tips} />
                      </span>
                    </td>
                    <td className={`text-center ${last ? "" : "border-b border-line"}`}>
                      <span className="inline-grid align-middle">
                        <Icon mark={r.videos} />
                      </span>
                    </td>
                    <td className={`bg-accent text-center ${last ? "rounded-b-2xl" : "border-b border-white/15"}`}>
                      <span className="inline-grid align-middle">
                        <Icon mark={r.us} onBlue />
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 pb-2 pt-4 text-[12px] text-muted sm:px-4">
            <span className="inline-flex items-center gap-1.5">
              <Icon mark="some" /> Sometimes, depends on the source
            </span>
          </p>
        </div>
      </div>
    </Reveal>
  );
}
