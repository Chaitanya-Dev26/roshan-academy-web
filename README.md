# Roshan Trading Academy: web

Landing page (and, later, the members platform) for Roshan Trading Academy.

## Stack
Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · GSAP + ScrollTrigger · Lenis

## Getting started
```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
```

## Structure
- `app/(marketing)/`: public landing page
- `components/sections/`: page sections (Hero, Journey, Pricing, …)
- `components/ui/`: shared UI (GlowGrid, SplitPillButton, Ticker, …)
- `lib/content.ts`: **all site copy, prices and testimonials (placeholders; replace before launch)**

Planned: `app/(auth)/` and `app/(app)/` for login and the members area.
