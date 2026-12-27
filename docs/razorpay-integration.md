# Razorpay integration: finish later

**Status (27 Dec 2026):** in the backlog. The code is built and test keys are in `.env.local`, but Razorpay refuses Plans and Subscriptions on this account, so nothing could be created or paid yet. Access can still be given by hand from **Admin → Students**.

### Where it stopped

| Tried with the test keys | Result |
|---|---|
| Payments, orders, customers, invoices, refunds (reading) | Works |
| `/v1/plans` and `/v1/subscriptions` | `401 {"error":"Unauthorized"}` |
| The same with Razorpay's own CLI (1.0.9) | Same error |
| New key secret, adding this Mac's IP address to the key | No change |
| Creating a plan by hand in the dashboard | Doesn't save (reported by the user) |

The cause isn't known. Razorpay's chatbot said their support has to enable the API. KYC isn't finished, which may be the reason. The user was filling in a support ticket on 27 Dec.

**When support has answered**
1. Test again: `razorpay subscriptions plans list` with the test keys must not return 401.
2. Create the six plans: `npm run billing:plans` (database `roshan`). For the demo, put `DATABASE_URL=postgres://postgres@localhost:5433/roshan_demo` in front.
3. Continue with step 4 in section 3 below.
4. Make a new key secret. The current ones were pasted into a chat. If an IP address is set on the key, remove it, because the Mac's address changes.

**Before KYC is submitted**
- Business type: Sole Proprietorship needs two business proofs (for example a Udyam certificate and a postpaid mobile bill). Individual needs none, but whether it may use Subscriptions was not confirmed. Razorpay's pages disagree on whether the type can be changed later.
- Category: Education, e-learning or coaching.
- The live site must show prices, legal pages and real contact details.

**If Razorpay says no:** plan B is a one-time payment per month or year, without automatic renewal. Not built, the user hasn't decided.

---

## 1. What's already built

| Part | Where |
|---|---|
| Razorpay API client (plans, subscriptions, cancel, payments, signature checks) | `lib/razorpay.ts` |
| Sync with Razorpay, payments, plan list | `lib/billing.ts` |
| Tables `plan`, `subscription` (+ `plan_id`), `payment`, `webhook_event` | `db/schema/billing.ts`, migration `db/migrations/0003_billing.sql` |
| Script that creates the 6 plans (Starter / Pro / Mentorship × monthly / yearly) from the landing-page prices | `scripts/seed-plans.ts` → `npm run billing:plans` |
| Checkout page + Razorpay Checkout popup | `app/(app)/checkout/[plan]/page.tsx`, `app/(app)/checkout/actions.ts`, `components/billing/CheckoutButton.tsx` |
| Billing page (plan, renewal date, cancel, plan picker, payment history) | `app/(app)/billing/page.tsx`, `app/(app)/billing/actions.ts` |
| Webhook endpoint | `app/api/webhooks/razorpay/route.ts` |
| Emails: payment failed, access paused, plan cancelled | `lib/email.ts` |
| Unit tests for the signature checks | `lib/razorpay.test.ts` (`npm test`) |

How it works:
1. **Checkout.** Our server creates the subscription with the secret key. The browser only gets the subscription id and the public key id.
2. **Verification.** After payment, the server checks Razorpay's signature, `HMAC-SHA256(payment_id + "|" + subscription_id, key_secret)`, before unlocking anything.
3. **Webhooks.** Each one is signature-checked, de-duplicated by `x-razorpay-event-id`, and then the subscription is re-fetched from Razorpay and saved. Duplicates and out-of-order events are harmless.
4. **Access.** The same rules as manual grants apply (`lib/access-rules.ts`):
   - `active` and `pending` (Razorpay retrying a payment) give access, plus a 3-day grace period after the paid period ends.
   - `cancelled` keeps access until the period ends.
   - `halted` or `expired` means no access.
5. **Cancelling.** The student cancels from Billing, and Razorpay cancels at the end of the billing cycle.
6. **Already-running billing.** The Billing page re-checks Razorpay for any subscription that's still being set up or is retrying, so it's right even when a webhook is late or can't arrive (for example on localhost).

---

## 2. Roshan's Razorpay account

1. Roshan signs up at **https://dashboard.razorpay.com** with his business email.
2. **Test Mode** (toggle at the top) is usable while the KYC is pending. Use it for all testing.
3. KYC for **live** payments needs his:
   - PAN (personal or business)
   - bank account for payouts
   - business type, name and address
   - GST number, if registered
   - website URL
4. **Enable Subscriptions.** Look under *Payment Products*, or ask Razorpay support if it's not visible.
5. **Website check.** Razorpay reviews the website before going live. It must show:
   - prices
   - Terms & Conditions
   - Privacy Policy
   - Refund / Cancellation Policy
   - Contact details

   These pages are planned for Phase 5.

---

## 3. Connect test mode (about 10 minutes)

1. In the Razorpay dashboard (Test Mode), open **Account & Settings → API Keys → Generate Test Key**.
2. Put the keys in `web/.env.local`. Never commit them or paste them in chat.
   ```
   RAZORPAY_KEY_ID=rzp_test_...
   RAZORPAY_KEY_SECRET=...
   ```
   `RAZORPAY_WEBHOOK_SECRET` is already in `.env.local`. It was generated on 16 Dec 2026, and you'll paste the same value into Razorpay in step 5.
3. Create the plans in Razorpay:
   ```
   npm run billing:plans
   ```
   Each of the 6 plans should print with a `plan_...` id.
4. Restart the dev server (`npm run dev`).
5. **Webhooks.** Razorpay can't call `localhost`, so the URL has to be public.
   - Option A, deployed: use the Vercel preview or production URL.
   - Option B, laptop: run a tunnel, e.g. `brew install cloudflared`, then `cloudflared tunnel --url http://localhost:3000`, and use the printed `https://...trycloudflare.com` URL.

   Then in the dashboard, go to **Account & Settings → Webhooks → Add new webhook**:
   - URL: `https://<public-url>/api/webhooks/razorpay`
   - Secret: the `RAZORPAY_WEBHOOK_SECRET` value from `.env.local`
   - Events:
     - `subscription.authenticated`, `subscription.activated`, `subscription.charged`
     - `subscription.pending`, `subscription.halted`
     - `subscription.cancelled`, `subscription.completed`
     - `subscription.paused`, `subscription.resumed`, `subscription.updated`
   - In test mode, Razorpay may ask for an OTP when saving. The default test OTP is `754081`.

---

## 4. Test checklist (test mode)

Log in as a student (e.g. `student-test@example.test` / `testpass123` on the local database).

**Test payment details:**
- Card: `4718 6091 0820 4366`, any future expiry, any CVV
- Bank OTP: 4 to 10 digits for success, under 4 digits for failure
- UPI: `success@razorpay` or `failure@razorpay`

1. **Plan picker:** open http://localhost:3000/billing. It should show 3 plans with monthly and yearly prices.
2. **Pay:** open http://localhost:3000/checkout/pro-monthly → **Pay ₹2,499 with Razorpay** → pay with the test card. You should land on Billing with "Payment successful", Pro **Active** and a renewal date.
3. **Payment history:** it shows ₹2,499 · Paid.
4. **Access:** http://localhost:3000/learn shows the Pro modules unlocked, and the dashboard says "Pro plan".
5. **No second purchase:** opening any checkout page again says "You already have a plan".
6. **Closing the window:** start a checkout and close the Razorpay window without paying. Nothing changes, and trying again reuses the same checkout.
7. **Failed renewal (needs webhooks):**
   - Razorpay dashboard → Subscriptions → this subscription → **Charge this now → Charge as Failure**. The status becomes **Payment retrying** (`pending`), access stays, and the "payment didn't go through" email arrives.
   - Fail it 4 times. The status becomes `halted`: lessons lock and the "plan is paused" email arrives.
8. **Successful renewal (needs webhooks):** **Charge this now → success**. A new payment appears in history and the renewal date moves forward.
9. **Cancel:** on Billing, click **Cancel plan** and confirm. It should say "Cancelled. You keep access until …". The cancellation email arrives, and lessons stay unlocked until that date.
10. **Webhook security:** a POST to `/api/webhooks/razorpay` without a valid signature returns 401. Already tested locally.
11. **Admin:** Admin → Students → this student shows the Razorpay subscription in the history.

---

## 5. Going live (Phase 6)

1. Roshan's KYC is approved and Subscriptions is enabled on the live account.
2. Generate **Live** API keys and put them in Vercel's environment variables, not `.env.local`:
   - `RAZORPAY_KEY_ID`
   - `RAZORPAY_KEY_SECRET`
   - `RAZORPAY_WEBHOOK_SECRET`. Generate a new one with `openssl rand -base64 32`.
3. Run `npm run billing:plans` against the **production** database, with live keys. This creates live plans; test and live plans are separate.
4. Add the live webhook: `https://<real-domain>/api/webhooks/razorpay`, with the same events as above.
5. Do one real ₹ payment with a real card or UPI, then cancel it (and refund it in the dashboard if needed).

---

## 6. Decisions for Roshan and his accountant

- **GST:** online courses are usually 18%. Decide whether the listed prices include GST. If they don't, the plan amounts in `lib/content.ts` change, and you rerun `npm run billing:plans`.
- **Refund policy:** none, pro-rata, or within X days? Refunds are done by hand in the Razorpay dashboard. The site doesn't issue refunds by itself.
- **Renewals over ₹15,000:** under RBI rules, Pro yearly (₹24,990) and Mentorship yearly (₹79,990) need the student to approve every renewal with an OTP or UPI PIN. Razorpay sends that request automatically. The checkout page already tells students. UPI Autopay is limited to ₹15,000 per charge, so those yearly plans renew by card or netbanking mandate.
- **Changing plans:** students can't have two paid plans at once. To change plan, they cancel, and once the current period ends they buy the new one. Upgrading in place can come later.
- **Prices:** the current prices (₹999 / ₹2,499 / ₹7,999 a month, ₹9,990 / ₹24,990 / ₹79,990 a year) are placeholders from the landing page. To change them, edit `pricing` in `lib/content.ts` and rerun `npm run billing:plans`. Existing subscribers keep their old price.
