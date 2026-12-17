/** Section heading: two-part title (second part blue), optional line under it */
export default function SectionHead({
  id,
  title,
  accent,
  sub,
  align = "center",
  compact = false,
}: {
  id: string;
  title: string;
  accent: string;
  sub?: string;
  align?: "center" | "left";
  /** Slightly smaller title, for headings that share the row with something else */
  compact?: boolean;
}) {
  return (
    <div className={`flex flex-col ${align === "center" ? "mx-auto max-w-3xl items-center text-center" : "max-w-2xl items-start text-left"}`}>
      <h2
        id={id}
        className={`rv v2-display font-medium leading-[1.06] [--d:0.06s] ${compact ? "text-[clamp(2rem,3.6vw,3rem)]" : "text-[clamp(2rem,4.4vw,3.5rem)]"}`}
      >
        {title} <span className="text-accent">{accent}</span>
      </h2>
      {sub && <p className="rv mt-4 max-w-lg text-[17px] leading-relaxed text-muted [--d:0.12s]">{sub}</p>}
    </div>
  );
}
