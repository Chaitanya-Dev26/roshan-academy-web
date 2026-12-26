# Roshan Trading Academy: web

Landing page and members platform for Roshan Trading Academy: video lessons for students with a subscription.

## Stack
Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · GSAP + ScrollTrigger · Lenis

## Getting started
```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm run demo:setup && npm run dev:demo   # with a demo database full of students (docs/ui-redesign-monochrome.md)
```

## Design
Light, font Mona Sans.
- Landing, login and legal pages: `app/globals.css` and `app/theme-light.css`, with a blue accent.
- Admin and student pages: black and white, `app/theme-mono.css`, built from the parts in `components/kit/`.

The reasons behind it are in `docs/ui-redesign-monochrome.md`. Earlier designs are in the git history.

## Structure
- `app/(marketing)/`: public landing page (`components/landing-v2/`)
- `app/(auth)/`: login, sign-up, password reset
- `app/(app)/`, `app/(player)/`: student dashboard, course, module pages and the video player
- `app/(admin)/`: admin area
- `components/kit/`: buttons, fields, cards, dialogs and icons for the admin and student pages
- `components/app/`: their menu, top bar, search and profile
- `components/ui/`: small shared pieces for the public pages
- `lib/content.ts`: **all site copy, prices and testimonials (placeholders; replace before launch)**
- `docs/`: launch checklist, remaining work, payments, and the redesign
