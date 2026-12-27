# Payments with Razorpay

**Status (27 Dec 2026):** works in Test Mode, tested on the user's Mac with real test payments. The live site has no Razorpay keys, so nobody can buy there yet. Open: the test keys and the webhook on the live site, KYC, live keys.

## 1. The rules (the user's decision, 27 Dec 2026; Roshan still has to confirm them)

- Plans renew until the student cancels. Payments aren't refunded, except double or wrong charges.
- Cancelling stops the renewal at once. The student keeps watching until the end of the last paid day, and can buy again after that.
- If money goes back (a refund in Razorpay's dashboard, or a dispute lost at the bank), the access it paid for ends and the plan stops.
- A failed renewal: Razorpay tries again for a few days. The student keeps access for 3 days after the paid time, then it locks until the payment works.

The same rules are written on checkout, Billing, `/refunds`, `/terms`, in the questions on the landing page and in the cancellation email. Change them together.

## 2. How it works

| Part | Where |
|---|---|
| Buying and cancelling | `lib/checkout.ts`; the actions next to the pages only check who's logged in |
| Keeping our tables in step with Razorpay | `lib/billing.ts`, mainly `syncById()` |
| The rules: how long a student can watch, who can pay | `lib/billing-rules.ts` (no database, unit-tested) |
| Razorpay's API and signatures | `lib/razorpay.ts` |
| Webhook | `app/api/webhooks/razorpay/route.ts` |
| Pages | `app/(app)/checkout/[plan]`, `app/(app)/billing`, `components/billing/` |
| Problems in plain English, for the admin and for Sentry (see `problems.md`) | `lib/problems.ts`, `lib/problem-texts.ts`, `lib/problem-mail.ts` |
| Creating the six plans | `scripts/seed-plans.ts` → `npm run billing:plans` |

1. **Razorpay is the source of truth.** Every webhook, checkout, cancellation and visit to Billing asks Razorpay for the subscription and its paid bills, and saves that. So late, doubled or missing webhooks do no harm, and neither does a browser that closes right after paying.
2. **Nothing the browser says unlocks anything.** The signature from the payment window is only a hint. If it doesn't match although Razorpay says "paid", the student gets access and Sentry gets a report.
3. **One checkout at a time per student.** A database lock makes a second click or tab wait. The same plan continues the same checkout, another plan closes the old one, and an unpaid checkout runs out after 24 hours.
4. **Cancelling is immediate at Razorpay.** Our side remembers the paid date. (Cancelling "at the end of the cycle" can't be seen in Razorpay's API, so it couldn't be checked.)
5. **All three settings are needed** (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`), otherwise nobody can pay.
6. **Test keys on the live site** only work for admins and the emails in `RAZORPAY_TEST_EMAILS` (separated by commas), because Razorpay's test cards are public. On your own computer they work for everyone.
7. The webhook answers 500 when something couldn't be read. Razorpay then sends it again for 24 hours, and it shows up in Admin → Problems.

Not covered: money refunded only in part stays in the income numbers as it was.

## 3. When something fails

| What happens | What the student sees |
|---|---|
| No internet, or Razorpay's window is blocked, when pressing Pay | "Couldn't open the payment window. Check your connection and try again." |
| Razorpay is down, too busy, or doesn't answer (we wait 10 seconds) | "Razorpay isn't answering right now. Nothing was charged. Please try again in a minute." |
| Our own answer doesn't arrive within 30 seconds | "This is taking too long, and nothing was charged…" |
| Logged out in the meantime | The login page, and after it the page they were on |
| Card refused or wrong bank code | Razorpay's reason, and they can try again |
| Window closed without paying | Nothing changes. The same checkout goes on next time |
| No internet right after paying | "You're offline, but your payment isn't lost…". Billing opens by itself afterwards |
| Browser closed right after paying | The plan is there when they come back |
| Razorpay hasn't confirmed yet (UPI), or is down right after paying | "We're checking your payment with Razorpay… Please don't pay again." Billing looks again every 4 seconds for a minute |
| Our database is down | An error page: "If you've just paid, your payment isn't lost. Please try again." It works again within a second after the database is back (`backoff` in `db/index.ts`; the library's default is up to 20 seconds) |
| Cancelling fails (no internet, Razorpay or database down) | A message in the window. The plan stays as it was |
| A webhook can't be handled | Nothing. Razorpay sends it again |

Sentry hears about it when Razorpay or our database didn't answer. The values in a failed database query (emails, login tokens) are taken out first (`lib/error-privacy.ts`).

## 4. Testing

```bash
npm test                 # rules, without a database
npm run test:payments    # 50 cases with a pretend Razorpay; makes and removes its own database
npm run dev:demo         # real payments in Razorpay's Test Mode, http://localhost:3000
```

- **Card:** `4718 6091 0820 4366`, any future date, any CVV. Tick "Save this card", then "Skip OTP". The bank's code: any 6 digits. A 3-digit code fails, which is good for testing that.
- **UPI:** choose UPI → Show QR. In Test Mode it's paid by itself after about 20 seconds, without scanning.

**On a computer, webhooks can't arrive.** Payments and cancellations show up at once, because our server asks Razorpay itself. A refund made in the dashboard shows up when that student opens Billing.

**Tried for real in Test Mode on 27 Dec 2026:** card and UPI, a wrong code and then the right one, no internet in the middle of paying, the page closed after scanning, switching plans, cancelling, refunds with and without a webhook, being logged out while paying, a lost confirmation. All in a production build too. The table above was also gone through in a browser with a pretend Razorpay, 31 situations.

**Not tried for real:** a renewal, a failed renewal, a dispute, webhooks sent by Razorpay itself, a real phone with a UPI app.

## 5. Things to know about Razorpay

- **Signatures after changing the key secret:** the old secret can stay valid for 24 hours, and payments were signed with a secret other than ours that day. If the report still comes later, look in the dashboard which secrets are active.
- **IP address on the key:** `/payments` and `/orders` answer "Access Denied" from any other address. The live site has changing addresses, so there must be none.
- Plans can't be edited or deleted. A price change makes a new plan, and existing subscribers keep the old price. Run `billing:plans` for one database only and copy the ids to others, or there will be twelve.
- Test and live plans are separate. With live keys, `billing:plans` notices that Razorpay doesn't know the saved test plans and makes new ones.
- Payments older than 180 days can't be looked up. Then the bill is used.
- Renewals over ₹15,000 (yearly Pro and Mentorship) need the student's approval each time.

## 6. Show it on the live site with test keys

1. Vercel, Production: the three `RAZORPAY_*` settings, and `RAZORPAY_TEST_EMAILS` with the accounts that may try it.
2. Copy the six plan ids from `roshan_demo` into the live database.
3. Razorpay (Test Mode) → Account & Settings → Webhooks: `https://<site>/api/webhooks/razorpay`, the secret from `RAZORPAY_WEBHOOK_SECRET`, and the events `subscription.authenticated`, `.activated`, `.charged`, `.pending`, `.halted`, `.cancelled`, `.completed`, `.paused`, `.resumed`, `.updated`, plus `refund.processed` and `payment.dispute.lost`.
4. Deploy, pay with the test card, cancel, refund, and look at Razorpay's list of sent webhooks.

## 7. Going live

1. Roshan's KYC: PAN, bank account, business type, address, website with prices, legal pages and real contact details. Sole Proprietorship needs two business proofs. Category: Education, e-learning.
2. Delete the test payments and test plans from the live database.
3. Live keys and a **new** webhook secret in Vercel (the test ones were pasted into a chat), then `npm run billing:plans` for the live database, then the live webhook with the events above.
4. One real payment of the cheapest plan, cancel it, refund it.

## 8. Later

- A daily comparison with Razorpay, for changes nobody told us about.
- Keep the price each student signed up for. After a price change, Billing shows the new price for old subscribers.
- Before a "delete student" function exists: stop the plan at Razorpay and keep the payment records.
- A limit on how many checkouts one account can open per day.
- Emails that can't be sent are in Admin → Problems (see `problems.md`).

**For Roshan and his accountant:** are the prices with GST (usually 18%)? Real prices? A few days to change their mind on yearly plans? Students who want another plan have to cancel and wait until the paid time is over.
