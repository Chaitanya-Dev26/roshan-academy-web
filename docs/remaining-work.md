# Remaining work

Everything still open (status on 26 Dec 2026). The details are in the linked docs; this page is the index.

- **Code:** all six phases are built. The admin and student pages were redesigned in black and white.
- **Branches:** the redesign is on `feat/ui-v3-light`, waiting for review. `main` is what goes live.
- **Related docs:**
  - `docs/ui-redesign-monochrome.md`: what changed in the redesign, why, and every error along the way
  - `docs/launch-checklist.md`: every step to go live (42 open items)
  - `docs/razorpay-integration.md`: payments, on hold until Roshan's KYC
  - `docs/platform-plan.md`: how the platform works and what it costs

---

## 1. UI redesign: review

- [ ] Go through the pages with `npm run dev:demo` (see `docs/ui-redesign-monochrome.md`, section 1).
- [ ] Update the live database first: migrations `0007` and `0008` (`docs/launch-checklist.md`, step 2).
- [ ] Then merge `feat/ui-v3-light` into `main`. Vercel puts it live.
- [ ] Remove the sample course from `npm run dev` (`lib/dashboard-demo.ts`) when it's no longer wanted. It never shows on the live site.
- [ ] Try the site on a real phone, and in Safari.

## 2. Waiting on Roshan

- [ ] **Razorpay:** KYC (PAN, bank account, business details), then test keys, testing, then live. See `docs/razorpay-integration.md`.
- [ ] **Prices:** the real prices, and with his accountant, whether GST is included.
- [ ] **Refund rule.** The draft says a full refund within 7 days of the first payment, no refunds on renewals.
- [ ] **Legal review:** a lawyer reviews Terms, Privacy and Refunds. Then remove the "Draft" banner (`components/legal/LegalPage.tsx`).
- [ ] **Business details:** name, email, phone, address, and the city for court jurisdiction. They go in `lib/content.ts` → `business`; right now they're placeholders.
- [ ] **Social links:** YouTube, Instagram, Telegram, X. They go in `lib/content.ts` → `footer`.
- [ ] **Landing page content:** copy, photos, results and testimonials. Everything in `lib/content.ts` is placeholder.
- [ ] **Real lessons:** he uploads and publishes them in Admin → Modules. How: `docs/ui-redesign-monochrome.md`, "How to make a module".

## 3. Launch (details in `docs/launch-checklist.md`)

- [ ] **Accounts:** Vercel Pro, the domain, a paid Neon plan.
- [ ] **Neon:** a test backup restore. (Database in Singapore, tables, plans and six draft modules: done on 26 Dec 2026.)
- [ ] **Vercel:** environment variables (prepared in `.env.vercel`), then the domain. The region is set in `vercel.json`.
- [ ] **Admin account:** Roshan signs up and gets made admin. Delete the test accounts.
- [ ] **Google login:** add the production redirect address and publish the consent screen.
- [ ] **Resend:** verify the email domain (DNS) and set `EMAIL_FROM`.
- [ ] **Bunny:** set the player colour to white, reset the API key and token key that were pasted in chat, add the domain to Allowed domains, and set the webhook address.
- [ ] **Final check:** run the live-site checks (11 items).

## 4. Reminders for launch day

- [ ] **Sentry alert:** change it to email only for `production` errors. It emails for local errors too, which is fine while building.
- [ ] **Sentry test issue:** resolve ROSHAN-ACADEMY-1.
- [ ] **Sentry IP setting:** decide on Settings → Security & Privacy → "Prevent storing of IP addresses".
- [ ] **Sentry setup:** add the 4 Sentry variables in Vercel, then invite Roshan as Owner. See checklist step 9.
- [ ] **End-to-end test:** add the payment step to `e2e/journey.spec.ts` once Razorpay test keys exist.

## 5. Small open questions

- [x] **Commit:** done on 17 Dec 2026. All six phases are on `feat/p1-auth`, tagged `ui-v1` (the original design). The redesign happens on `feat/ui-redesign`.
- [ ] **Neon Auth:** turn it off in the Neon project? We use Better Auth, so it isn't needed.
- [ ] **`npm audit`:** it reports issues. Run `npm audit fix` (the safe version, not `--force`) and review what changes.
- [ ] **Prices in two places:** the landing page prices come from `lib/content.ts`, and checkout reads the database. After any price change, run `npm run billing:plans` so they match.

## Test accounts (local database only)

- **Student:** `student-test@example.test` / `testpass123`. The name was changed to "Prashik" during testing.
- **Admin:** `admin-test@example.test` / `testpass123`.
- **Cleanup:** delete both before launch. They exist only on the laptop's database, never in production.
