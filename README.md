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

## Design
One light theme for the whole site (colours in `app/globals.css` and `app/theme-light.css`, font Mona Sans).
The earlier first and dark designs were removed in December 2026; they are still in the git history.

## Structure
- `app/(marketing)/`: public landing page (`components/landing-v2/`)
- `app/(auth)/`: login, sign-up, password reset
- `app/(app)/`, `app/(player)/`: student dashboard, course, module pages and the video player
- `app/(admin)/`: admin area
- `components/ui/`: small shared pieces (button and input styles, error page, counters)
- `lib/content.ts`: **all site copy, prices and testimonials (placeholders; replace before launch)**
