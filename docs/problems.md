# Problems: what we hear about, and how

Every problem is written in plain English once, in `lib/problem-texts.ts`: what happened, what the student sees, what to do.

| | Admin → Problems | Email (through Sentry) |
|---|---|---|
| **Needs you** (`needsYou: true`) | with the student's name and email | "A student", with a link to them in the admin |
| **Good to know** | with the student's name and email | none |

- `tell(kind, …)` in `lib/problems.ts` saves a problem and sends the email. `solved(…)` closes it when it's over. Both run after the answer.
- `lib/problem-mail.ts` is the Sentry part. It has no database, so "the database isn't answering" works too (email only).
- No names, emails or card details go to Sentry.
- Sentry's free plan takes 5,000 reports a month. Each server sends the same thing once in 10 minutes, and there's one email a day per problem and student. The admin counts all of them.
- Sentry sends the first email at once and bundles more within about 5 minutes (up to 30) into one.
- Emails are only sent from the live site. `PROBLEM_EMAILS=1` in `.env.local` sends them from your computer too, marked "Test:".

**Try all of them in the demo:** `npm run problems:test`. Remove them again: `npm run problems:test -- clear`.

**When the live site gets its Razorpay webhook,** also switch on:
`payment.failed`, `payment.dispute.created`, `payment.dispute.action_required`, `payment.dispute.won`, `payment.dispute.lost`, `payment.dispute.closed`, `payment.downtime.started`, `payment.downtime.updated`, `payment.downtime.resolved`.

## What is covered

- **Payments** (`lib/checkout.ts`, `lib/billing.ts`, the Razorpay webhook)
- **Videos:** Bunny doesn't answer or refuses the key, a video can't be prepared, an upload stops, a player doesn't come within 25 seconds. For the last one our server opens the player itself: 404 = the video is gone, 403 = nobody can watch, else it's only that student. Three students in an hour also send an email.
- **Emails** that Resend didn't take (`lib/email.ts`). One email a day to us for all of them together. Emails that bounce later aren't noticed.
- **Logging in:** our own errors and Google (`app/api/auth/[...all]/route.ts`). A wrong password isn't a problem. A wrong Google client ID can't be noticed: Google then shows its own error page.
- **Crashes:** pages and buttons (`lib/crash.ts`), and errors in the browser (`lib/report.ts` → `/api/report`). The names of the pages are in `lib/places.ts`: add new pages there. We know the page, not which button it was. The whole error is in Sentry as a warning, without an email.

Tests: `npm test`, `npm run test:payments`, `npm run test:website`.

**Is the site online?** Sentry opens the homepage every 5 minutes (monitor "Is the website online?", since 27 Dec 2026) and sends an email after 3 failures in a row. Change its address when the domain changes.

**Later (decided 27 Dec 2026):** before the first real payment: a daily check of all plans against Razorpay, which also deletes old solved entries and closes old "way to pay is down" entries. Hourly with Vercel Pro.
