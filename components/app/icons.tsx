/** 16px line icons for navigation. One stroke weight, one style. */

type P = { className?: string };
const base = { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.4, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const icons = {
  home: ({ className = "size-4" }: P) => (
    <svg {...base} className={className} aria-hidden>
      <path d="M2.5 7 8 2.5 13.5 7v6a.5.5 0 0 1-.5.5h-3v-4h-4v4H3a.5.5 0 0 1-.5-.5Z" />
    </svg>
  ),
  course: ({ className = "size-4" }: P) => (
    <svg {...base} className={className} aria-hidden>
      <path d="M2.5 3.5h4A1.5 1.5 0 0 1 8 5v8a1 1 0 0 0-1-1H2.5Zm11 0h-4A1.5 1.5 0 0 0 8 5v8a1 1 0 0 1 1-1h4.5Z" />
    </svg>
  ),
  billing: ({ className = "size-4" }: P) => (
    <svg {...base} className={className} aria-hidden>
      <rect x="2" y="3.5" width="12" height="9" rx="1.5" />
      <path d="M2 6.5h12M4.5 10h2" />
    </svg>
  ),
  account: ({ className = "size-4" }: P) => (
    <svg {...base} className={className} aria-hidden>
      <circle cx="8" cy="5.5" r="2.5" />
      <path d="M3 13.5c.6-2.3 2.6-3.5 5-3.5s4.4 1.2 5 3.5" />
    </svg>
  ),
  overview: ({ className = "size-4" }: P) => (
    <svg {...base} className={className} aria-hidden>
      <path d="M2.5 13.5h11M4.5 11V8M8 11V4.5M11.5 11V6.5" />
    </svg>
  ),
  content: ({ className = "size-4" }: P) => (
    <svg {...base} className={className} aria-hidden>
      <path d="M8 2.5 13.5 5 8 7.5 2.5 5Z" />
      <path d="m2.5 8 5.5 2.5L13.5 8M2.5 11l5.5 2.5 5.5-2.5" />
    </svg>
  ),
  students: ({ className = "size-4" }: P) => (
    <svg {...base} className={className} aria-hidden>
      <circle cx="6" cy="5.5" r="2.25" />
      <path d="M1.75 13c.5-2 2.1-3 4.25-3s3.75 1 4.25 3M10.5 3.5a2.25 2.25 0 0 1 0 4.25M12 10.25c1.2.4 2 1.3 2.25 2.75" />
    </svg>
  ),
  view: ({ className = "size-4" }: P) => (
    <svg {...base} className={className} aria-hidden>
      <path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8Z" />
      <circle cx="8" cy="8" r="2" />
    </svg>
  ),
  admin: ({ className = "size-4" }: P) => (
    <svg {...base} className={className} aria-hidden>
      <path d="M8 2 13 4v3.5c0 3-2.2 5.4-5 6.5-2.8-1.1-5-3.5-5-6.5V4Z" />
    </svg>
  ),
  announce: ({ className = "size-4" }: P) => (
    <svg {...base} className={className} aria-hidden>
      <path d="M2.5 6.5v3h2l5 3v-9l-5 3Z" />
      <path d="M12 6a2.5 2.5 0 0 1 0 4M4.5 9.5 5.5 13" />
    </svg>
  ),
  search: ({ className = "size-4" }: P) => (
    <svg {...base} className={className} aria-hidden>
      <circle cx="7" cy="7" r="4.5" />
      <path d="m10.5 10.5 3 3" />
    </svg>
  ),
  logout: ({ className = "size-4" }: P) => (
    <svg {...base} className={className} aria-hidden>
      <path d="M6 2.5H3.5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1H6M10.5 11 13.5 8l-3-3M13.5 8H6" />
    </svg>
  ),
};

export type IconName = keyof typeof icons;
