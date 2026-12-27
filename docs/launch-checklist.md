# Launch checklist: Roshan Trading Academy

Everything needed to take the platform from the developer's laptop to a live site. Work through it top to bottom.

**Who does it:** **R** = Roshan (his accounts, documents or decisions), **D** = developer.

Related docs:
- `docs/razorpay-integration.md`: payments. They work in Test Mode; live keys need Roshan's KYC
- `docs/platform-plan.md`: how the platform works and what each service costs

---

## 1. Accounts

| Service | Who | Plan | Used for |
|---|---|---|---|
| Domain (e.g. roshanacademy.in) | R | Any registrar | The website address |
| Vercel | R owns it, adds D | **Pro** (needed for a commercial site) | Hosting |
| Neon | R owns it, adds D | A paid plan, for longer backups | Database |
| Bunny.net | R | Pay as you go | Video |
| Resend | R | Free to start | Emails |
| Google Cloud | R | Free | "Continue with Google" login |
| Razorpay | R | KYC needed | Payments (see the Razorpay doc) |
| Sentry | R owns it, adds D | Free (Developer) to start | Error monitoring |

The business should own every account, with the developer added as a member. Then nothing depends on the developer's personal accounts.

## 2. Database (Neon)

- [x] **D:** Create the production project in **AWS Singapore (ap-southeast-1)**, the closest region to India.
- [ ] **D:** Copy both connection strings:
  - **pooled** → `DATABASE_URL`, used by the app
  - **direct** → `DATABASE_URL_UNPOOLED`, used only for migrations
- [x] **D:** Create the tables (done on 26 Dec 2026, together with the 6 plans and 6 draft modules). For later changes, run this from the laptop, pointing the commands at production for one run:
  ```bash
  DATABASE_URL="<pooled>" DATABASE_URL_UNPOOLED="<direct>" npm run db:migrate
  ```
  Values set in the shell take priority over `.env.local`.
- [x] (Done on 27 Dec 2026.) **D:** Run that command again for migrations `0007` and `0008` (module texts, pictures for sub modules, replacing videos), **before** the new version goes to `main`. Without them the course pages show an error. The version that's live now keeps working with them.
- [ ] **D:** Check the backups.
  - Look up the restore window on your Neon plan.
  - Do one practice restore: create a branch from 1 hour ago, check the data is there, then delete the branch.

## 3. Hosting (Vercel)

- [ ] **D:** Import the GitHub repo. Leave **Root Directory empty**: the repository already starts at the app.
- [x] **D:** Region Singapore (sin1), next to the database: set in `vercel.json`.
- [ ] **D:** Add the environment variables (Production). They're ready in `.env.vercel` on the developer's laptop, with a new login secret and the address `https://roshan-academy-web.vercel.app`:
  1. Vercel → the project → Settings → Environment Variables.
  2. Paste the whole contents of `.env.vercel` into the first name field. Vercel splits it into rows. Save.
  3. Deployments → the latest one → Redeploy, or push to `main`.
  4. With a real domain later: change `BETTER_AUTH_URL` and redeploy.

  Without them the build fails with "Invalid environment variables". What each one is:

| Variable | Value |
|---|---|
| `BETTER_AUTH_URL` | `https://<domain>`, with no trailing slash |
| `BETTER_AUTH_SECRET` | A **new** one: `openssl rand -base64 32` (don't reuse the laptop's) |
| `DATABASE_URL` / `DATABASE_URL_UNPOOLED` | From step 2 |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | From step 5 |
| `RESEND_API_KEY` / `EMAIL_FROM` | From step 6, e.g. `Roshan Trading Academy <hello@<domain>>` |
| `BUNNY_STREAM_*` (5 values) | From step 7 |
| `NEXT_PUBLIC_SENTRY_DSN` / `SENTRY_ORG` / `SENTRY_PROJECT` / `SENTRY_AUTH_TOKEN` | From step 9 |
| `RAZORPAY_*` (3 values) | Test keys for showing it, live keys after the KYC. Without them nobody can buy a plan |
| `RAZORPAY_TEST_EMAILS` | Only with test keys: the accounts that may try paying on the live site, separated by commas |

- [ ] **R + D:** Add the domain in Vercel → Domains and set the DNS records it shows. HTTPS is automatic.

## 4. Admin account

- [ ] **R:** Sign up on the live site with his own email and verify it.
- [ ] **D:** Make him admin:
  ```bash
  DATABASE_URL="<pooled>" npm run user:role -- <roshan's email> admin
  ```
- [ ] **D:** Delete any test accounts from production.

## 5. Google login

- [ ] **R/D:** In Google Cloud → APIs & Services → Credentials, open the OAuth client.
  - Add the redirect URI `https://<domain>/api/auth/callback/google`.
  - Add `https://<domain>` as an authorised JavaScript origin.
- [ ] **R/D:** On the OAuth consent screen, add the app name, logo, the privacy and terms URLs, then **Publish app**. While it's in "Testing", only listed test users can log in.

## 6. Emails (Resend)

- [ ] **R/D:** Domains → Add domain, then add the DNS records it shows (SPF and DKIM) and wait for **Verified**. Without this, emails go only to the account owner or land in spam.
- [ ] **D:** Set `EMAIL_FROM` to an address on that domain.
- [ ] **D:** Test sign-up verification, password reset and the cancellation email in Gmail, including on a phone.

## 7. Video (Bunny Stream)

- [ ] **R/D: reset the keys that were pasted in chat during development:**
  - the API key
  - the token authentication key
  - update `.env.local` and the Vercel variables
- [ ] **D:** Security → **Allowed domains**: add `<domain>`. Remove `localhost` once development is finished.
- [ ] **R/D:** Player → set the main colour to white. The site is black and white, and Bunny's default is orange.
- [ ] **D:** Check that embed view token authentication is still **on**.
- [ ] **D:** Webhook URL: `https://<domain>/api/webhooks/bunny`.
- [ ] **R:** Upload the real lessons in Admin → Modules and publish them.

## 8. Payments (Razorpay)

- [ ] Follow `docs/razorpay-integration.md`: KYC, test mode, then live keys, live plans and the live webhook.

## 9. Error monitoring (Sentry)

- [x] **D:** Account and project created on 16 Dec 2026, on the free Developer plan (1 user, 5,000 errors a month, 30 days of history), US data region.
  - Organisation `roshan-trading-academy`, project `roshan-academy` (Next.js).
  - Issues: https://roshan-trading-academy.sentry.io/issues/
  - A test error was received from localhost with a readable stack trace and no email, IP address or cookies.
  - It's on the developer's account for now. Later, invite Roshan as Owner under Settings → Members, or move to his account.
- [ ] **R/D:** In Sentry → Settings → Security & Privacy, turn on **Prevent storing of IP addresses**. The app already sends none; this also stops Sentry estimating a city from the connection.
- [ ] **D:** Add the variables in Vercel (Production):
  - `NEXT_PUBLIC_SENTRY_DSN`: the same value as in `.env.local` (Project Settings → Client Keys (DSN))
  - `SENTRY_ORG` = `roshan-trading-academy`, `SENTRY_PROJECT` = `roshan-academy`
  - `SENTRY_AUTH_TOKEN`: Settings → Auth Tokens → Create (Organization token). Used only at build time, to upload source maps for readable stack traces. Never commit it.
- [ ] **D:** Redeploy, then make one test error on the live site. Its stack trace should show the real source lines, which proves the source maps uploaded.

## 10. Content and policies

- [ ] **R:** Decide the real prices. **D:** Update `lib/content.ts` → `pricing`, then run `npm run billing:plans` against production. This creates the Razorpay plans and keeps the landing page and checkout in sync.
- [ ] **R:** Decide GST with his accountant: are prices inclusive or exclusive?
- [ ] **R:** Confirm the refund rule. The site says: no refunds, cancel anytime and watch until the paid day.
- [ ] **R:** Get the Terms, Privacy and Refund pages reviewed by a lawyer.
  - **D:** Update the text in `app/(legal)/`.
  - **D:** Remove the "Draft" banner in `components/legal/LegalPage.tsx`.
  - **D:** Update `business.lastUpdated`.
- [ ] **R:** Provide the real business name, email, phone, address and city for court jurisdiction. **D:** Put them in `lib/content.ts` → `business`.
- [ ] **R:** Provide social profile links. **D:** Put them in `lib/content.ts` → `footer`.
- [ ] **R:** Provide the landing page copy, photos, results and testimonials. Results must be real and verifiable.

## 11. Final check on the live site

- [ ] Landing page loads on a phone over mobile data. Pricing buttons → sign-up → back to checkout.
- [ ] Sign up with a new email → verification email → dashboard.
- [ ] Google login works.
- [ ] Free preview lesson plays and the email watermark shows. A locked lesson shows "See plans".
- [ ] Roshan gives the test account access in Admin → Students. Lessons unlock and resume works.
- [ ] Log in on 3 browsers. The first one is logged out within about 5 minutes.
- [ ] Password reset email arrives and works.
- [ ] Once Razorpay is live: one real payment of the cheapest plan, then cancel it (refund it from the Razorpay dashboard if wanted).
- [ ] Errors: a test error shows up in Sentry within a minute, with no email or IP address on it.
- [ ] `https://<domain>/robots.txt` and `/sitemap.xml` show the real domain.
- [ ] Submit the sitemap in Google Search Console (optional).

---

## Security work already done

| Area | What's in place |
|---|---|
| Login | Email verification required. Passwords stored as secure hashes. Limits on login, sign-up, password reset and password change attempts (stored in the database so they work on Vercel). |
| Admin | Every admin page and every admin action checks the admin role on the server, not only in the menu. |
| Students' data | Each action only reads or changes the signed-in student's own records (progress, plan, devices). |
| Payments | Razorpay's secret key stays on the server. Only Razorpay's own answer opens a plan, never the browser. Webhook signatures are checked with constant-time comparison, and duplicates are ignored. |
| Video | Signed player links that expire after 1 hour, a domain lock, and a faint moving email watermark (`WATERMARK_VIDEOS` in `lib/course-meta.ts`). |
| Account sharing | At most 2 logged-in devices per student (`MAX_DEVICES` in `lib/device-limit.ts`). Admins are exempt. |
| Browser | Security headers: no framing by other sites, no MIME sniffing, HTTPS only (HSTS), a strict referrer policy, and camera, mic and location turned off. |
| Errors | Friendly 404 and error pages. Production errors never show internal details. Each error page shows a reference to match in the Vercel logs. |

**Known limits:**
- A logged-out or blocked device can stay signed in for up to 5 minutes, because of the session cookie cache that keeps pages fast.
- The watermark doesn't show in full-screen mode, because the player goes full screen inside Bunny's frame. Bunny's paid DRM is the upgrade if screen recording becomes a real problem.
- No one can fully stop screen recording on a phone. The watermark makes leaked recordings traceable.
