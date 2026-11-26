const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

/** Odometer-style number: each digit rolls vertically to its new value. */
export default function RollingNumber({ value, className = "" }: { value: string; className?: string }) {
  const chars = value.split("");
  return (
    <span className={`inline-flex ${className}`}>
      <span className="sr-only">{value}</span>
      <span aria-hidden className="inline-flex tabular-nums leading-none">
        {chars.map((ch, i) => {
          // Key from the right so the ones digit keeps its identity when lengths change
          const key = `p${chars.length - i}`;
          if (!/\d/.test(ch)) return <span key={key}>{ch}</span>;
          return (
            <span key={key} className="relative inline-block h-[1em] overflow-hidden">
              <span
                className="flex flex-col transition-transform duration-700 ease-[cubic-bezier(.2,.8,.2,1)]"
                style={{ transform: `translateY(-${Number(ch)}em)` }}
              >
                {DIGITS.map((d) => (
                  <span key={d} className="block h-[1em] leading-none">
                    {d}
                  </span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
