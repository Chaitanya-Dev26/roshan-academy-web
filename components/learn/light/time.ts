/** A length of video in words: "45 min", "4h 50m" */
export function hours(sec: number) {
  const m = Math.round(sec / 60);
  return m >= 60
    ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}`
    : `${m} min`;
}
