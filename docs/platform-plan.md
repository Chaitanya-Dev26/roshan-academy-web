# Roshan Trading Academy: Platform Technical Plan

> **What this document covers:** the backend, database, login, video hosting and anti-piracy measures, subscriptions, payments, and what each service costs. It explains each choice and the alternatives we considered.
> **Prepared:** 2 December 2026. **Prices** were checked on 2 December 2026 against the vendors' official pricing pages where possible (sources at the end). Prices change, so re-check them before signing up.

---

## 1. What we're building

| Who | What they can do |
|---|---|
| **Visitor** | Browse the landing page, watch free preview lessons after signing up, and choose a plan. |
| **Student** | Create an account, pay a monthly or yearly subscription, watch the lessons their plan includes, resume where they stopped, and manage or cancel billing. |
| **Roshan (admin)** | Upload videos, organise modules and lessons, publish or unpublish them, see students and subscriptions, and give free access to anyone. |

**Status today:**
- **Landing page:** done.
- **Phase 1 (login system):** works on the developer's machine. That covers sign-up, email verification, login, password reset, student dashboard, and an admin page that only admins can open.
- **Next:** video upload (Phase 2), then the student player, then payments.

---

## 2. Overall architecture

There is **no separate backend server to rent or maintain**. The website and backend are one **Next.js** application (TypeScript) deployed on **Vercel**. Everything else is a managed cloud service.

```
                         ┌──────────────────────────────────────────┐
   Student / Roshan      │  Next.js app on Vercel (frontend+backend) │
   (browser / phone) ───▶│  • Pages (React, server-rendered)          │
                         │  • Server Actions (form submissions)       │
                         │  • API routes (auth, webhooks)             │
                         │  • proxy.ts (route protection)             │
                         └───┬──────────┬───────────┬──────────┬─────┘
                             │          │           │          │
                 ┌───────────▼──┐ ┌─────▼─────┐ ┌───▼─────┐ ┌──▼──────┐
                 │ PostgreSQL   │ │ Bunny     │ │Razorpay │ │ Resend  │
                 │ (Neon)       │ │ Stream    │ │(payments│ │ (emails)│
                 │ users, plans,│ │ (videos)  │ │ +UPI    │ │         │
                 │ subs, lessons│ │           │ │ AutoPay)│ │         │
                 └──────────────┘ └───────────┘ └─────────┘ └─────────┘
                                         ▲
                     Google (optional "Continue with Google" login)
```

### Why one Next.js app instead of a separate backend (Express/NestJS/Django)
- **One codebase and one language (TypeScript)**, with types shared from the database through to the UI. That means fewer bugs and faster work.
- **Nothing to maintain.** Vercel runs the code as serverless functions that scale automatically: no Linux server, patching, load balancer, or SSL setup.
- **Security by default.** Secret keys (database, Razorpay, Bunny) exist only on the server. The browser never receives them, and every permission check runs on the server.
- **Room to grow.** If a mobile app comes later, the same app can expose API routes, or we split out a separate API then. Nothing we build now blocks that.

### How the backend code is organised
| Piece | What it does | Example |
|---|---|---|
| **Server Components** | Load data on the server and render the page | Dashboard reads the student's plan and progress |
| **Server Actions** | Handle form submissions securely | "Create lesson", "Cancel subscription" |
| **API routes** (`app/api/...`) | Endpoints that outside services call | `/api/auth/*` (login), `/api/webhooks/razorpay`, `/api/webhooks/bunny` |
| **`proxy.ts`** | Fast first gate before any page loads | Sends logged-out users from `/dashboard` to `/login` |
| **Data access layer** (`lib/session.ts`, `lib/access.ts`) | One place for "who is this user, and what may they see?" | `requireUser()`, `requireAdmin()`, `getAccess()` |

**Security rule we follow:** the proxy only does a quick redirect. The real checks (valid session, admin role, active subscription) run on the server **right next to the data**, on every request. Hiding a button is never the protection.

---

## 3. Database

### Choice: PostgreSQL, hosted on **Neon**, accessed with **Drizzle ORM**

**Why PostgreSQL**
- Our data is **relational**: a user has subscriptions, a subscription has payments, a module has lessons, a user has progress on lessons. A relational database keeps these links consistent with foreign keys and transactions. For example, a payment can never point to a user who doesn't exist.
- It's the most widely used open-source database. Any developer can work on it, and it runs anywhere, so there's **no lock-in**.

**Why Neon (the host)**
- **Serverless Postgres:** a generous free tier to start, and it scales up automatically.
- **Branching:** we can copy the database instantly to test a new feature safely without touching real data.
- **Point-in-time restore:** we can roll back to an earlier moment if something goes wrong.
- **Region:** Singapore (`aws-ap-southeast-1`), the closest Neon region to India. Neon has no Mumbai region today.
- **Development:** while building, we use a free local Postgres on the developer's laptop.

**Why Drizzle (the ORM)**
- Queries are **fully typed**, so a wrong column name fails before the app even runs.
- Schema changes are saved as **SQL migration files** in the repo. Every change can be reviewed, and every environment (local, preview, production) stays in sync.

### Tables

**Already built (Phase 1, generated by Better Auth):**

| Table | Purpose | Key columns |
|---|---|---|
| `user` | One row per person | `id`, `name`, `email` (unique), `email_verified`, `image`, `role` (`user` / `admin`), `banned`, `ban_reason`, `ban_expires`, `created_at` |
| `session` | Each logged-in device | `token` (unique), `user_id`, `expires_at`, `ip_address`, `user_agent` |
| `account` | How a user logs in | `provider_id` (`credential` or `google`), `account_id`, `password` (hashed), OAuth tokens |
| `verification` | One-time tokens | Email verification and password reset links |
| `rate_limit` | Anti-abuse counters | Limits login and sign-up attempts per IP |

**Coming in later phases:**

| Table | Purpose | Key columns |
|---|---|---|
| `plan` | The plans on sale | `tier` (starter / pro / mentorship), `interval` (month / year), `price_inr`, `razorpay_plan_id`, `active` |
| `subscription` | A student's subscription | `user_id`, `plan_id`, `provider` (`razorpay` / `manual`), `razorpay_subscription_id`, `status`, `current_start`, `current_end`, `cancel_at_period_end` |
| `payment` | Every charge | `subscription_id`, `razorpay_payment_id` (unique), `amount`, `status`, `paid_at` |
| `webhook_event` | Processed Razorpay events | `event_id` (unique), so the same event is never processed twice |
| `module` | Course sections | `slug`, `title`, `order`, `min_tier` (lowest plan that can watch it), `published` |
| `lesson` | Individual videos | `module_id`, `slug`, `title`, `description`, `order`, `bunny_video_id`, `video_status`, `duration_sec`, `is_free_preview`, `published` |
| `lesson_progress` | Resume and completion tracking | `user_id`, `lesson_id`, `position_sec`, `completed_at` |

How the tables relate:
```
user ─┬─< session
      ├─< account
      ├─< subscription >── plan
      │        └─< payment
      └─< lesson_progress >── lesson >── module
```
(`─<` means "one to many".)

---

## 4. Authentication (login)

### Choice: **Better Auth** (open-source, runs inside our app, users stored in our own database)

**What we use from it (already working locally)**
- **Email and password sign-up** with **required email verification.** The account can't log in until the link in the email is clicked.
- **Password reset** by email. A reset **logs the user out of every other device**.
- **"Continue with Google"** (see 4.2).
- **Sessions:**
  - Stored in the database with a secure, `httpOnly` cookie that JavaScript can't read.
  - They last 30 days and are refreshed while the student is active.
  - We can revoke any session instantly, for example on a ban or suspected sharing.
- **Roles:** `user` and `admin`. Only admins can open `/admin`, and this is checked on the server.
- **Ban users** (admin plugin), for example for account sharing or piracy.
- **Rate limiting:** 5 login and 5 sign-up attempts per minute per IP, and 3 password-reset requests per minute. Counters live in the database so they work across serverless instances.
- **Other built-in protections:**
  - Passwords hashed with **scrypt**, so the real password is never stored.
  - Requests from other websites are rejected (trusted-origin / CSRF check).
  - Login redirects only allow our own site (open-redirect protection).
  - Password-reset emails don't reveal whether an account exists.

### 4.1 Why Better Auth, and why not something else
We **could** use other options. Here's the trade-off:

| Option | What it is | Why we didn't pick it |
|---|---|---|
| **Clerk** | Hosted login service with ready-made UI | Free up to ~50,000 monthly users; paid plan from ~$25/month + ~$0.02 per extra user. Cost isn't the issue at our size. Good product, but **our user list lives on their servers**. Every access check ("has this user paid?") would mean syncing their user records into our database, and leaving later is painful. |
| **Auth0** (Okta) | Enterprise hosted login | Free up to ~25,000 monthly active users, then paid tiers from ~$35/month that get expensive fast. Same data-ownership issue, and it's built for large companies. |
| **Firebase Auth / Supabase Auth** | Login tied to a backend platform | They push us toward their whole platform (Firebase uses a NoSQL database). Fine products, but they'd tie the project to one vendor. |
| **Auth.js (NextAuth)** | Older open-source library | Since September 2025 it has been **maintained by the Better Auth team**, who recommend Better Auth for new projects. |
| **Build our own** | Write login from scratch | Login is where security mistakes are most costly (password hashing, tokens, resets, sessions). Not worth the risk. |

**Why Better Auth wins for this project**
1. **Free, with no per-user fees.** It's a library, not a service. 100 students or 100,000 cost the same: ₹0.
2. **Users live in our own Postgres database**, in the same place as subscriptions and progress. "Can this user watch this lesson?" becomes one fast database query, with no third party involved.
3. **No lock-in.** It's open source. If it disappeared tomorrow, the data and code would still be ours.
4. **Everything we need is built in:** email verification, password reset, Google login, roles, bans and rate limits. Two-factor login, phone OTP and other features can be switched on later.
5. **Modern and well maintained.** It's written for TypeScript and Next.js, and it's the library the wider community has moved to.

### 4.2 Why add "Continue with Google"
- **Faster sign-up means more paying students.** Almost every Indian student has a Gmail account. One tap, with no password to invent and no verification email to wait for. Every extra step at sign-up loses people.
- **The email is already verified by Google**, so there's no "check your inbox" step.
- **More secure for the student.** Google handles their password and two-factor login, which means fewer weak or reused passwords.
- **Fewer support requests** about "I forgot my password".
- **Free.** Google doesn't charge for this.
- **It's optional.** Email and password always stays available. Setup needs a Google Cloud project and a consent screen with the app name, logo and privacy-policy link.

---

## 5. Videos: Bunny Stream

### What Bunny Stream does for us
- **Stores** the original videos.
- **Encodes** each upload into several qualities (240p–1080p) for **adaptive streaming**: the player picks the best quality for the student's internet speed and switches automatically. Standard encoding is free.
- **Delivers** the video through its worldwide content-delivery network (CDN), which has servers in Asia.
- Provides the **video player**, plus security features (section 5.3).

### 5.1 Why Bunny Stream instead of the alternatives

| Option | Verdict |
|---|---|
| **Bunny Stream** ✅ | Cheapest per GB, with free encoding and pay-as-you-go pricing ($1/month account minimum). It has signed links, domain lock, free download protection (MediaCage Basic), and an optional full DRM upgrade. |
| **Mux** | Excellent for developers. 100,000 free delivery minutes per month, then about $0.0008–0.001 per minute watched. That's very affordable now, but costs grow with minutes watched. It's our backup choice. |
| **Cloudflare Stream** | Simple: about $5 per 1,000 minutes stored per month and $1 per 1,000 minutes delivered, with no free delivery allowance. Fine, but more expensive than Bunny for a long course library. |
| **Vimeo** | Fixed plans with bandwidth limits and less control over security and branding. |
| **YouTube (unlisted)** | Free, but anyone with the link can watch and share it. **No real protection**, plus YouTube branding and suggested videos. Not acceptable for paid content. |
| **Self-host (AWS S3 + our own encoding)** | Lots of engineering: encoding pipeline, CDN, signed URLs, a player. Expensive bandwidth from AWS India. Not worth it. |

### 5.2 How upload and playback work
**Upload (Roshan, from the admin panel):**
```
Roshan picks a file ─▶ our server creates the video in Bunny and returns a short-lived signed upload permission
                    ─▶ the browser uploads straight to Bunny (resumable: survives a dropped connection)
                    ─▶ Bunny encodes it ─▶ calls our webhook ─▶ lesson marked "ready" (duration and thumbnail saved)
```
The file never passes through our own server, so there are no size limits and no extra hosting cost.

**Playback (student):**
```
Student opens a lesson ─▶ our server checks: logged in? subscription active? plan includes this module?
                        ─▶ yes: server creates a signed player link that expires in a few hours
                        ─▶ the player streams from Bunny's CDN
                        ─▶ no: "locked" screen with an upgrade button (no video link is ever sent)
```

### 5.3 How we protect against video piracy and leaks
**Honest reality:** no technology can stop someone from pointing a phone at the screen. Trading courses are commonly re-shared on Telegram. So the goal is to **make stealing hard, make leaks traceable, and make account sharing impractical**. We use layers:

| # | Protection | What it stops | Cost |
|---|---|---|---|
| 1 | **Server-side access check before every play** | Watching without an active, paid plan. No video link is ever sent to someone without access. | Free |
| 2 | **Signed, expiring player links** (token authentication) | Copying the video link and sharing it. The link stops working after a few hours. | Free |
| 3 | **CDN token authentication** on the video files themselves | Fetching the raw video segment files directly, bypassing the player | Free |
| 4 | **Domain lock (allowed referrers)** | Embedding the player on another website | Free |
| 5 | **MediaCage Basic DRM** | Most "video downloader" browser extensions and tools. The video only plays inside Bunny's player. | Free |
| 6 | **No downloadable files:** MP4 fallback off, originals not public | Simple right-click or "save video" | Free |
| 7 | **Visible watermark with the student's email or phone**, moving around the screen | Screen recordings that can't be traced. A leaked recording shows exactly whose account it came from, which strongly discourages leaks. | Free (we build it) |
| 8 | **Device / session limit** (e.g. max 2 logged-in devices; a new login signs out the oldest) | Several people sharing one paid account | Free (we build it) |
| 9 | **Monitoring:** unusual activity per account (many IPs, huge watch volume) → admin review → **ban** | Professional rippers and resellers | Free (we build it) |
| 10 | **MediaCage Enterprise DRM (Widevine / FairPlay)** *(optional, later)* | Hardware-level encryption, which makes downloading practically impossible. On many browsers and devices, screen recordings show a black screen. | $99/month per library + $0.005 per licence |
| 11 | **Legal:** Terms of Service forbid sharing, plus takedown requests to Telegram and others | Public re-uploads | Free |

**Recommendation:** launch with layers 1–9 and 11, which are effectively free. Add Enterprise DRM (layer 10) only if piracy becomes a real problem.

---

## 6. Subscription plans: how they will work

### 6.1 Plans and access
The landing page currently shows three tiers. **The names and prices are placeholders for Roshan to finalise.**

| Tier | Includes | Monthly | Yearly |
|---|---|---|---|
| **Starter** | Foundations + Price Action modules | ₹999 | ₹9,990 |
| **Pro** | All modules, live-session recordings | ₹2,499 | ₹24,990 |
| **Mentorship** | Everything in Pro + 1:1 calls (scheduled through a booking link in v1) | ₹7,999 | ₹79,990 |

- Each **module** has a **minimum tier**. A student can watch a lesson if their plan's tier is equal or higher.
- Lessons can be marked **free preview**. Anyone with a free account can watch them, which helps conversions.
- **Roshan can grant access manually** from the admin panel: free students, friends, partners, or compensation for a problem. It's stored as a "manual" subscription with an end date, so the same rules apply.
- **All of this lives in one function** (`getAccess`). Every page and every video request uses it, so the rules can't drift apart.

### 6.2 Subscription lifecycle
Razorpay keeps the subscription's official status. We copy it into our database through **webhooks** (Razorpay calls our server on every change):

| Status | Meaning | Student access |
|---|---|---|
| `created` | Checkout opened, not paid | ❌ |
| `authenticated` / `active` | Mandate approved and payment taken | ✅ |
| `charged` (event) | A renewal succeeded, so "paid until" moves forward | ✅ |
| `pending` | A renewal payment failed; Razorpay is retrying | ✅ (grace period during retries; student is emailed) |
| `halted` | All retries failed | ❌ |
| `cancelled` | Student cancelled | ✅ **until the end of the period they paid for**, then ❌ |
| `completed` | Fixed number of cycles finished | ❌ after the paid period |

- **Renewals are automatic.** Razorpay charges the saved UPI AutoPay, card, or netbanking mandate each cycle. **We never store card or UPI details.**
- **Cancelling** happens from the Billing page and takes effect **at the end of the paid period**.
- **Changing plan (v1):** cancel at the end of the period, then subscribe to the new plan. This avoids proration complexity and payment methods that don't support in-place changes.
- **Safety net:** a daily automatic job compares our records with Razorpay's, in case a webhook was ever missed.
- **Emails:** welcome, payment receipt (Razorpay also sends one), payment failed, and cancellation confirmed.

### 6.3 Important rule for India: renewals above ₹15,000
Under the **RBI Digital Payments E-mandate Framework, 2026**, a recurring charge up to **₹15,000 per transaction** can be collected automatically. **Above ₹15,000, the student must approve each renewal** with an OTP or UPI PIN. Razorpay sends the approval request automatically.

| Plan | Renewal amount | Fully automatic? |
|---|---|---|
| All monthly plans (₹999 / ₹2,499 / ₹7,999) | ≤ ₹15,000 | ✅ Yes |
| Starter yearly (₹9,990) | ≤ ₹15,000 | ✅ Yes |
| Pro yearly (₹24,990), Mentorship yearly (₹79,990) | > ₹15,000 | ⚠️ Student approves once a year |

**Option to decide:** sell the expensive yearly plans as a **one-time payment for 12 months** instead of auto-renew. We'd send reminder emails before expiry, plus a "renew" button.

---

## 7. Payments: Razorpay

### 7.1 Why Razorpay
- **Built for India:** UPI, **UPI AutoPay** (the most popular way Indians pay recurring bills), all major cards, netbanking, wallets, and e-mandates, with RBI rules handled for us.
- **Subscriptions product:** plans, automatic renewals, retries of failed payments, customer notifications, and webhooks. That's exactly what we need without building billing logic ourselves.
- **A dashboard for Roshan:** see payments, refund with one click, download reports, and track settlements to the bank account.
- **Test mode:** we build and test everything with fake payments before KYC is even complete.
- **No setup fee and no annual maintenance charge.** You pay only per successful payment.

### 7.2 Why not the alternatives
| Option | Why not (for now) |
|---|---|
| **Stripe** | **Invite-only for Indian businesses since May 2024.** Individuals aren't eligible, and new accounts now need video KYC. It's not realistically available to us. |
| **Cashfree / PayU / PhonePe PG** | All valid Indian gateways with similar fees. Razorpay has the most mature subscription tooling and developer documentation. Cashfree is the main backup if Razorpay's KYC or pricing doesn't work out. |
| **Instamojo / Gumroad-style platforms** | Simpler, but higher fees, weaker subscription control, and the students "belong" to their platform. |

### 7.3 How the integration works
```
1. Student clicks "Join Pro" ─▶ logs in / signs up
2. Our server (secret key) creates a Razorpay Subscription for the chosen plan ─▶ saved as "created"
3. Razorpay Checkout opens on our site ─▶ student approves UPI AutoPay / card / netbanking mandate + first payment
4. Razorpay returns payment id + signature ─▶ our server verifies the HMAC signature (can't be faked) ─▶ "Welcome!"
5. Webhooks (source of truth) ─▶ /api/webhooks/razorpay ─▶ verify signature ─▶ ignore duplicates
   ─▶ re-fetch the subscription from Razorpay ─▶ update status and "paid until" in our database
```
**Security:**
- **Keys:** the Razorpay secret key and webhook secret exist only on the server. The browser only ever sees the public key id and a subscription id.
- **Signatures:** every webhook and every checkout result is checked with an HMAC signature, so nobody can fake a "paid" message.
- **Duplicates and order:** Razorpay can send the same event twice or out of order. We store each event id once, and always re-read the real state from Razorpay before changing access.

### 7.4 What Roshan needs for Razorpay
- **KYC:** PAN, bank account, address proof, and business details. Razorpay offers onboarding for both registered and not-yet-registered businesses; confirm which applies during sign-up. GST registration if applicable.
- **Website checks:** Razorpay reviews the website, which must show **Terms of Service, Privacy Policy, Refund/Cancellation Policy, Contact details and prices**. We build these pages in Phase 5, with text to be reviewed by Roshan's lawyer or CA.
- **Subscriptions** may need to be enabled on the account. UPI AutoPay pricing for subscriptions is "on request", so ask Razorpay for a quote.

---

## 8. Emails: Resend
Transactional emails: verification, password reset, welcome, payment failed, cancellation.
- **Why Resend:** simple modern API, good delivery, and a free tier that covers launch.
- Emails are sent from Roshan's own domain (e.g. `no-reply@<his-domain>`) once the domain is verified with DNS records. That improves inbox delivery and looks professional.

## 9. Hosting: Vercel
- Built by the creators of Next.js: zero server management, automatic HTTPS, global CDN, and automatic scaling.
- **Preview deployments:** every change gets its own private link to test before it goes live.
- **Commercial use requires the Pro plan.** The free Hobby plan is for personal, non-commercial projects only.

---

## 10. Costs

### 10.1 Service by service
Prices are in USD unless marked ₹. Conversions assume about ₹88 = $1, so check the current rate.

| Service | Free tier | When we'd pay | Paid pricing |
|---|---|---|---|
| **Better Auth** (login) | **Free forever** (open-source library) | Never, unless we add their optional hosted dashboard (not needed) | — |
| **Google login** | **Free** | Never | — |
| **Neon** (database) | **Free:** 1 GB storage per project, 100 compute-hours per project per month, 5 GB transfer | When we outgrow 1 GB or need more compute (likely around 1,000+ active students) | **Launch plan:** no monthly minimum, pay for use. ~$0.106 per compute-hour and ~$0.35 per GB-month of storage. Typically ~$15–30/month for an app our size. |
| **Resend** (email) | **Free:** 3,000 emails/month, max 100/day | When we send more than 100 emails a day | **Pro:** $20/month for 50,000 emails |
| **Vercel** (hosting) | Hobby is free but **not allowed for commercial sites** | From launch | **Pro:** $20/month per team member with deploy access (1 seat is enough), including a monthly usage credit. Extra usage is billed if exceeded. |
| **Bunny Stream** (video) | New-account trial; **$1/month minimum** after | From the first upload | **Storage:** $0.01/GB/month. **Encoding:** free. **Delivery:** Standard network Asia/Oceania $0.03/GB (Europe/US $0.01/GB), or Volume network $0.005/GB worldwide. **Enterprise DRM (optional):** $99/month + $0.005 per licence. **AI captions (optional):** $0.10 per minute per language. |
| **Razorpay** (payments) | No setup fee, no annual fee | Per successful payment | **2%** per domestic payment (cards, UPI, netbanking, wallets), **+18% GST on the fee**, so **2.36% effective**. Corporate cards 2.15%. International cards up to 3%. **Subscriptions on cards: +0.9%** on top (+GST). UPI AutoPay / e-mandate subscription pricing: **on request**. |
| **Domain name** | — | Yearly | Roughly ₹800–1,500/year for a `.com` or `.in` |
| **Error monitoring (Sentry)** *(Phase 6)* | Free developer tier | Only at high volume | — |

### 10.2 Estimated monthly bill
Assumptions:
- An active student watches about **8 hours a month**.
- An hour of adaptive video averages about **1 GB** delivered.
- An hour of content uses about **3.5 GB** of storage across all quality levels.
- The average plan is **₹2,499**.

**Stage 0: building and testing (now)**

| Item | Cost |
|---|---|
| Everything (local development, test mode) | **≈ ₹0–100/month** (Bunny's $1 minimum once videos are uploaded) |

**Stage 1: launch (~100 paying students, ~50 hours of content)**

| Item | Calculation | Monthly |
|---|---|---|
| Vercel Pro | 1 seat | $20 |
| Neon | Free tier | $0 |
| Resend | Free tier | $0 |
| Bunny storage | 50 h × 3.5 GB = 175 GB × $0.01 | ~$2 |
| Bunny delivery | 100 × 8 GB = 800 GB → Standard (Asia) × $0.03 **or** Volume × $0.005 | ~$24 **or** ~$4 |
| Domain | ₹1,200/yr | ~$1 |
| **Infrastructure total** | | **≈ $27–47 ≈ ₹2,400–4,100/month** |
| Razorpay fees | ₹2,49,900 revenue × 2.36% (up to ~3.4% on card subscriptions) | **≈ ₹5,900–8,500** |

**Stage 2: growth (~1,000 paying students, ~150 hours of content)**

| Item | Calculation | Monthly |
|---|---|---|
| Vercel Pro | 1 seat (+ any usage beyond the credit) | $20–40 |
| Neon Launch | Usage-based | ~$15–30 |
| Resend Pro | More than 100 emails/day | $20 |
| Bunny storage | 150 h × 3.5 GB = 525 GB × $0.01 | ~$5 |
| Bunny delivery | 1,000 × 8 GB = 8 TB → Standard (Asia) **or** Volume | ~$240 **or** ~$40 |
| **Infrastructure total** | | **≈ $100–335 ≈ ₹8,800–29,500/month** |
| Razorpay fees | ₹24,99,000 revenue × 2.36–3.4% | **≈ ₹59,000–85,000** |

**Key takeaways**
- **Payment fees are the biggest cost**, and they scale with revenue (about 2.4–3.4%). Infrastructure stays roughly **1–1.5% of revenue**.
- **Video delivery is the main infrastructure cost.** Bunny's **Volume network** is about 6× cheaper than the Standard network in Asia. We'll test its speed in India and use it if quality is good.
- Login, database and email are **free or nearly free** until we have a lot of students.
- Optional extras: Enterprise DRM (+$99/month and up), AI captions ($0.10 per minute per language).

---

## 11. Accounts and ownership
**All service accounts should be created in Roshan's (or his business's) name, with his payment method.** The developers are added as team members. That way Roshan always owns the website, the data, the videos and the money, even if the development team changes.

| Account | Owner | Developers |
|---|---|---|
| Domain, Vercel, Neon, Bunny, Resend, Google Cloud | Roshan | Invited as team members |
| Razorpay | Roshan (KYC in his name) | Given test-mode / developer access only |
| GitHub repository | Developer's GitHub account now (private); transfer or add Roshan as owner at handover | — |

Secret keys live only in Vercel's encrypted environment settings and the developers' local `.env.local` files, **never in the code repository**.

---

## 12. Decisions needed from Roshan
1. **Final plans and prices**, and what each tier includes. Monthly only, or monthly + yearly? Auto-renew yearly, or one-time yearly (see 6.3)?
2. **Refund policy:** e.g. 7-day refund, or none after watching X lessons.
3. **GST:** registered or not, and are prices inclusive of GST? (Check with a CA.)
4. **Razorpay KYC** documents and business details.
5. **Domain name** for the site and emails.
6. **Device limit** per account (we suggest 2).
7. **Watermark:** show the student's email or phone number on the video?
8. **Free preview lessons:** which ones?

---

## 13. Delivery phases
| Phase | What | Status |
|---|---|---|
| 0 | Landing page | ✅ Done |
| 1 | Database + login (email, Google, verification, reset, roles, dashboard and admin shell) | ✅ Working locally; Google and email keys pending |
| 2 | Course structure + admin panel + video upload to Bunny | Next |
| 3 | Student experience: player, progress, locked/free lessons, manual access grants | — |
| 4 | Razorpay subscriptions (test mode): checkout, webhooks, billing page, cancel | — |
| 5 | Connect landing page, legal pages, account page, admin overview (students, revenue) | — |
| 6 | Launch: security review, device limit and watermark, monitoring, automated tests, production setup, Razorpay live mode | — |

---

## Sources (checked 2 December 2026)
- Bunny Stream pricing (official): https://bunny.net/docs/stream/pricing · Security options: https://bunny.net/docs/stream/security-options
- Razorpay pricing (official): https://razorpay.com/pricing/ · Subscriptions: https://razorpay.com/subscriptions/
- RBI Digital Payments E-mandate Framework, 2026: https://rbi.org.in/Scripts/NotificationUser.aspx?Id=13374&Mode=0
- Stripe in India (invite-only): https://support.stripe.com/questions/stripe-accounts-are-invite-only-in-india
- Neon plans and free-tier limits: https://neon.com/docs/introduction/plans · https://neon.com/faqs/free-plan-limits-and-quotas · Regions: https://neon.com/docs/introduction/regions
- Resend pricing: https://resend.com/pricing
- Vercel Hobby plan (non-commercial): https://vercel.com/docs/plans/hobby · Fair use: https://vercel.com/docs/limits/fair-use-guidelines
- Better Auth: https://better-auth.com · Auth.js joins Better Auth: https://better-auth.com/blog/authjs-joins-better-auth
- Mux pricing: https://www.mux.com/pricing · Cloudflare Stream pricing: https://developers.cloudflare.com/stream/pricing
- Clerk and Auth0 free-tier figures come from third-party 2026 pricing summaries (e.g. https://supertokens.com/blog/clerk-pricing-the-complete-guide, https://ssojet.com/blog/auth0-free-tier-limits). Check the vendors' own pages if they become relevant.
