# Remaining work

Everything still open after Phases 1–6 (status on 16 Dec 2026). The details are in the linked docs; this page is the index.

- **Code:** all six phases are built, tested on localhost and pushed to GitHub on `feat/p1-auth`.
- **Original design:** saved as the tag `ui-v1`.
- **Redesign:** happens on `feat/ui-redesign`.
- **Related docs:**
  - `docs/launch-checklist.md`: every step to go live (43 open items)
  - `docs/razorpay-integration.md`: payments, on hold until Roshan's KYC
  - `docs/platform-plan.md`: how the platform works and what it costs

---

## 1. UI redesign (next)

The app screens look too generic ("AI-looking"), especially the admin and student pages. To redesign:

| Area | Pages |
|---|---|
| Admin | Overview, Content (module list, module page, lesson page with video upload), Students (list, student detail) |
| Student area | Dashboard, Course outline, Lesson player, Billing, Checkout, Account |
| Login screens | Log in, Sign up, Forgot password, Reset password, Verify email |
| Other | Legal pages (Terms, Privacy, Refunds, Contact), 404 and error pages, app header and user menu |
| Landing page | Not decided whether it's included (its style was approved earlier) |

**Decide before starting:**
- what feels off
- reference sites or apps you like
- the order (admin and student pages first?)

**After the redesign:** run `npm run test:e2e`. It checks the main journey still works, and some checks rely on button and heading text.

## 2. Waiting on Roshan

- [ ] **Razorpay:** KYC (PAN, bank account, business details), then test keys, testing, then live. See `docs/razorpay-integration.md`.
- [ ] **Prices:** the real prices, and with his accountant, whether GST is included.
- [ ] **Refund rule.** The draft says a full refund within 7 days of the first payment, no refunds on renewals.
- [ ] **Legal review:** a lawyer reviews Terms, Privacy and Refunds. Then remove the "Draft" banner (`components/legal/LegalPage.tsx`).
- [ ] **Business details:** name, email, phone, address, and the city for court jurisdiction. They go in `lib/content.ts` → `business`; right now they're placeholders.
- [ ] **Social links:** YouTube, Instagram, Telegram, X. They go in `lib/content.ts` → `footer`.
- [ ] **Landing page content:** copy, photos, results and testimonials. Everything in `lib/content.ts` is placeholder.
- [ ] **Real lessons:** he uploads and publishes them in Admin → Content.

## 3. Launch (details in `docs/launch-checklist.md`)

- [ ] **Accounts:** Vercel Pro, the domain, a paid Neon plan.
- [ ] **Neon:** production database in Singapore, migrations, a test backup restore.
- [ ] **Vercel:** root folder `web`, Singapore region, all environment variables, the domain.
- [ ] **Admin account:** Roshan signs up and gets made admin. Delete the test accounts.
- [ ] **Google login:** add the production redirect address and publish the consent screen.
- [ ] **Resend:** verify the email domain (DNS) and set `EMAIL_FROM`.
- [ ] **Bunny:** reset the API key and token key that were pasted in chat, add the domain to Allowed domains, and set the webhook address.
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
