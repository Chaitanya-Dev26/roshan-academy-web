/** Line icons on a 16px grid. One stroke weight, one style, for navigation, buttons and rows. */

const paths = {
  home: "M2.5 7 8 2.5 13.5 7v6a.5.5 0 0 1-.5.5h-3v-4h-4v4H3a.5.5 0 0 1-.5-.5Z",
  course: "M2.5 3.5h4A1.5 1.5 0 0 1 8 5v8a1 1 0 0 0-1-1H2.5Zm11 0h-4A1.5 1.5 0 0 0 8 5v8a1 1 0 0 1 1-1h4.5Z",
  chart: "M2.5 13.5h11M4.5 11V8M8 11V4.5M11.5 11V6.5",
  billing: "M3.5 3.5h9A1.5 1.5 0 0 1 14 5v6a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 11V5a1.5 1.5 0 0 1 1.5-1.5ZM2 6.5h12M4.5 10h2",
  account: "M8 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM3 13.5c.6-2.3 2.6-3.5 5-3.5s4.4 1.2 5 3.5",
  content: "M8 2.5 13.5 5 8 7.5 2.5 5ZM2.5 8 8 10.5 13.5 8M2.5 11 8 13.5l5.5-2.5",
  students: "M6 7.75a2.25 2.25 0 1 0 0-4.5 2.25 2.25 0 0 0 0 4.5ZM1.75 13c.5-2 2.1-3 4.25-3s3.75 1 4.25 3M10.5 3.5a2.25 2.25 0 0 1 0 4.25M12 10.25c1.2.4 2 1.3 2.25 2.75",
  subscriptions: "M13.5 7A5.6 5.6 0 0 0 3.4 4.7M2.5 9a5.6 5.6 0 0 0 10.1 2.3M3.2 2.2v2.7h2.7M12.8 13.8v-2.7h-2.7",
  announce: "M2.5 6.5v3h2l5 3v-9l-5 3ZM12 6a2.5 2.5 0 0 1 0 4M4.5 9.5 5.5 13",
  view: "M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8ZM8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  admin: "M8 2 13 4v3.5c0 3-2.2 5.4-5 6.5-2.8-1.1-5-3.5-5-6.5V4Z",
  search: "M7 11.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM10.5 10.5l3 3",
  logout: "M6 2.5H3.5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1H6M10.5 11 13.5 8l-3-3M13.5 8H6",
  bell: "M4.2 6.5a3.8 3.8 0 0 1 7.6 0c0 3 1.2 4.2 1.2 4.2H3s1.2-1.2 1.2-4.2ZM6.7 13.2a1.4 1.4 0 0 0 2.6 0",
  problem: "M8 2.5 14 13H2ZM8 6.5v3M8 11.2v.1",
  plus: "M8 3v10M3 8h10",
  upload: "M8 10.5v-8M4.8 5.5 8 2.3l3.2 3.2M2.5 10.5v2a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-2",
  download: "M8 2.5v8M4.8 7.5 8 10.7l3.2-3.2M2.5 12v.5a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V12",
  check: "m3.5 8.5 3 3 6-7",
  lock: "M4.8 7h6.4A1.8 1.8 0 0 1 13 8.8v3.4a1.8 1.8 0 0 1-1.8 1.8H4.8A1.8 1.8 0 0 1 3 12.2V8.8A1.8 1.8 0 0 1 4.8 7ZM5.5 7V5a2.5 2.5 0 0 1 5 0v2",
  close: "m4 4 8 8M12 4l-8 8",
  trash: "M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.5 8.5h6l.5-8.5",
  edit: "M10.5 3 13 5.5 5.8 12.7 2.8 13.2l.5-3Z",
  settings: "M2.5 5h6M11.5 5h2M2.5 11h2M7.5 11h6M10 6.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM6 12.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z",
  external: "M9 3h4v4M13 3 7.5 8.5M11.5 9v3a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h3",
  pause: "M5.5 3.5v9M10.5 3.5v9",
  retry: "M13.2 8a5.2 5.2 0 1 1-1.6-3.8M13 2.3v2.6h-2.6",
  left: "M10 3.5 5.5 8l4.5 4.5",
  right: "M6 3.5 10.5 8 6 12.5",
  down: "m4 6 4 4 4-4",
  arrow: "M3 8h10M9 4l4 4-4 4",
  clock: "M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12ZM8 4.8V8l2.2 1.4",
  file: "M9 2.5H4.5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V6ZM9 2.5V6h3.5",
  video: "M3.5 3.5h9A1.5 1.5 0 0 1 14 5v6a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 11V5a1.5 1.5 0 0 1 1.5-1.5ZM6.8 6v4l3.2-2Z",
  notes: "M3 4h10M3 8h10M3 12h6",
  resume: "M8 2.5a5.5 5.5 0 1 0 5.5 5.5M8 5v3l2 1.3M10.5 2.8l3 .2-.4 3",
  computer: "M3 3.5h10a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-.5.5H3a.5.5 0 0 1-.5-.5V4a.5.5 0 0 1 .5-.5ZM6 13.5h4M8 10.5v3",
  phone: "M5 2.5h6v11H5zM7.3 11.7h1.4",
  image: "M3.5 3h9A1.5 1.5 0 0 1 14 4.5v7a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 11.5v-7A1.5 1.5 0 0 1 3.5 3ZM2.5 11.5 6 8l2.5 2.5L10.5 9l3 2.5M10.6 6.6a.9.9 0 1 0 0-1.8.9.9 0 0 0 0 1.8Z",
} as const;

export type IconName = keyof typeof paths;

/** An SVG without a size fills its parent, so a className that doesn't set one gets the default */
const sized = (className: string) => (/(^|\s)size-/.test(className) ? className : `size-4 ${className}`);

export function Icon({ name, className = "", stroke = 1.4 }: { name: IconName; className?: string; stroke?: number }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${sized(className)}`} aria-hidden>
      <path d={paths[name]} />
    </svg>
  );
}

export function PlayIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={`shrink-0 ${sized(className)}`} aria-hidden>
      <path d="M6.5 4.6v10.8a.8.8 0 0 0 1.2.7l8.6-5.4a.8.8 0 0 0 0-1.4L7.7 3.9a.8.8 0 0 0-1.2.7Z" fill="currentColor" />
    </svg>
  );
}

/** Six dots: "drag me" */
export function GripIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={`shrink-0 ${sized(className)}`} aria-hidden>
      {[4, 8, 12].map((y) => (
        <g key={y}>
          <circle cx="6" cy={y} r="1.1" />
          <circle cx="10" cy={y} r="1.1" />
        </g>
      ))}
    </svg>
  );
}
