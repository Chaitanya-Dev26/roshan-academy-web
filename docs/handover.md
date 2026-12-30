# Handover: Roshan Trading Academy

You're taking over this project from another AI worker. This text was written on 26 December 2026 and updated on 27 December. It was checked against the code, the databases and the services, and a second reader went through about 200 of its statements. Read all of it before you do anything.

**Three rules first**

1. **Don't guess.** If something isn't in here, look in the code or in the documents named below. If you still can't find it, ask the user. Section 9 lists what does *not* exist, so you don't assume it does.
2. **Don't change, commit, push or deploy anything until the user says so.** Pushing to `main` puts the site live.
3. **Never print, commit or paste a secret.** This text names the settings and never shows their values. Do the same, also in commands.

**Contents:** 1 What this is · 2 Where it stands · 3 Moving and starting it · 4 Tech stack and why · 5 Services: why, state, how to finish · 6 Code map · 7 Database · 8 How the important things work · 9 Not built, and known problems · 10 What's left, in order · 11 Design rules · 12 How the user wants to work · 13 Traps · 14 Tests · 15 What was done so far · 16 Start here

---

## 1. What this is

A website that sells trading video courses by subscription. One app with three parts:

- **Public pages:** landing page with prices, sign-up and login, legal pages.
- **Student area:** dashboard, course, module pages, video player, progress, billing, settings.
- **Admin area:** overview, modules (making the course and uploading videos), students, subscriptions, announcements.

**The people**

- **The user** is the developer you work for and talk to.
- **Roshan** is the user's client, a trading teacher in India. He'll be the admin who uploads videos and manages students.
- **Students** pay monthly or yearly and watch the lessons their plan includes.

**The plans.** Prices are placeholders until Roshan decides.

| Plan | Monthly | Yearly | Opens |
|---|---|---|---|
| Starter | ₹999 | ₹9,990 | Modules 1 and 2 |
| Pro | ₹2,499 | ₹24,990 | All 6 modules |
| Mentorship | ₹7,999 | ₹79,990 | The same lessons as Pro |

All three also promise things that don't exist yet, such as a community, live sessions and 1:1 calls (section 9).

**One thing, several names:** a video inside a module is a **sub module** in the admin and a **lesson** for students. In the code and the database it's always `lesson`. The table `module` is called `courseModule` in the code.

## 2. Where it stands

The code is finished and tested on the user's Mac, and the site is **live since 27 Dec 2026**, but not ready for students. What's missing: a domain for emails, Razorpay on the live site, and Roshan's content.

| What | State on 27 Dec 2026 |
|---|---|
| Live address | https://roshan-academy-web.vercel.app is the new site since 27 Dec 2026 (now `be7ff98`). Tested: all public pages, database, Google login up to Google's page, webhook signature |
| Last build on Vercel | Worked (27 Dec, `main`). Builds of the working branch ("Preview") always fail, because Vercel only has settings for production. GitHub shows that failure on the same commit, so look at the production build itself |
| Vercel plan | The account is on the free plan, which doesn't allow commercial sites |
| Live database | On Neon. All 10 migrations (since 27 Dec), 6 plans, 6 hidden modules. The user's own account is admin there. They published a module called "test" with a 2-second video, to be hidden or deleted |
| Services that work | Neon and Bunny. Sentry receives errors. Resend only in test mode |
| Payments | Work in Test Mode on the user's Mac. **Not committed yet** (check `git status`), and the live site has no Razorpay keys |
| Services not finished | Razorpay (live site, KYC, live keys), an own domain |

**Git**

- Private repository: `https://github.com/Chaitanya-Dev26/roshan-academy-web`. It starts **inside** the `web` folder, so a fresh clone is a folder called `roshan-academy-web` with the same content.
- Working branch: `feat/ui-v3-light`. `main` is what goes live, and it's what a fresh clone opens.
- **Everything described here is on GitHub, on the working branch.** `main` has the same since 27 Dec.
- The two newest commits are "Rebuild the admin and student pages in black and white" (`cf248e7`) and, after it, "Rebuild the module editor and add a handover" (with migrations `0007` and `0008` and this file).

**Check now which version you have:**

```bash
git switch feat/ui-v3-light
git log --oneline -3
git status --short | wc -l
ls components/admin/editor db/migrations/0008_next_video.sql
```

If `components/admin/editor/` or `0008_next_video.sql` is missing, you don't have the newest work. Stop and tell the user. Don't rebuild it.

## 3. Moving and starting it

**Git alone doesn't bring everything along**

| What | Where | How it moves |
|---|---|---|
| The code | `web/` | By git, from the working branch |
| Settings with secrets | `web/.env.local` (this computer), `web/.env.vercel` (ready to paste into Vercel), `web/.env.neon` (live database) | Not in git on purpose. The user copies them by hand, never through a chat |
| Local databases | Outside the project, in `~/.local/share/roshan-academy/pg` | On the same Mac they just work. For another computer see below |
| Not needed | `node_modules`, `.next`, `test-results`, `playwright-report` | They're made again |

On the user's Mac the folder above `web` is called `Roshan ` with a **space at the end**. Put quotes around every path. Next to `web` there's a folder `learning-platform-screens` with pictures of other platforms, for inspiration only.

**Needed on the computer:** Node 22.12 or newer (22.13.1 was used), PostgreSQL 15 (`brew install postgresql@15`; for another location set `PG_BIN`), and Google Chrome for the browser tests.

**First start on a new computer.** `.env.local` has to be there first. The user prefers to run installs themselves, so give them the commands:

```bash
npm install
npx next typegen       # types the type check needs, not in git
npm run db:up          # local Postgres on port 5433, makes the database "roshan"
npm run db:migrate     # makes the tables in "roshan"
npm run db:seed        # six hidden modules
npm run billing:plans  # six plans; without Razorpay keys only in our own database
npm run demo:setup     # fills the demo database "roshan_demo". Run again, it WIPES that database
```

A demo made this way has no video to play, because it borrows one from `roshan`. To bring the user's own demo along instead, with everything they added (tested on 26 Dec):

```bash
# on the old computer
/opt/homebrew/opt/postgresql@15/bin/pg_dump -h localhost -p 5433 -U postgres -Fc roshan_demo -f roshan_demo.dump
# on the new one, after "npm run db:up" and instead of "npm run demo:setup"
/opt/homebrew/opt/postgresql@15/bin/createdb -h localhost -p 5433 -U postgres roshan_demo
/opt/homebrew/opt/postgresql@15/bin/pg_restore -h localhost -p 5433 -U postgres -d roshan_demo roshan_demo.dump
```

**Starting the site.** Only one at a time: they share port 3000, and Next allows one development server per folder.

| Command | Database | What students see |
|---|---|---|
| `npm run dev:demo` | `roshan_demo`: 4 accounts, 7 modules | That database. **Use this one** |
| `npm run dev` | `roshan`: nearly empty | A built-in sample course from `lib/dashboard-demo.ts`, **not** the database |
| `SAMPLE_DATA=off npm run dev` | `roshan` | That database |

The demo had 131 made-up students, payments and announcements. On 27 Dec the user had them removed, to test payments with real numbers. A backup from before that is on the user's Mac: `~/.local/share/roshan-academy/demo-before-erasing-2026-12-27.dump` (`pg_restore`, see above). `npm run demo:setup` would bring made-up students back, and wipe the user's own things.

`dev:demo` starts Postgres itself. For the other two, run `npm run db:up` after a restart of the computer.

**Logins, on local databases only.** The password is always `testpass123`.

| Login | In | Is |
|---|---|---|
| `admin-test@example.test` | both | Admin |
| `student-test@example.test` | both | Student (Pro plan in the demo) |
| `free-test@example.test` | demo only | Student without a plan |

Login works only at exactly `http://localhost:3000`, not at `127.0.0.1` or another port.

On a new computer `roshan` has no accounts. Start with `RESEND_API_KEY= SAMPLE_DATA=off npm run dev`: emails are then printed in the terminal, with the link to confirm. To make someone an admin: `npm run user:role -- <email> admin`. It can take 5 minutes or a new login to work.

## 4. Tech stack and why

| Part | Choice | Why |
|---|---|---|
| App | Next.js 16.4 (App Router), React 19.3, TypeScript | Pages and backend in one project and one language. **There is no separate backend server** |
| Look | Tailwind CSS 4 and own parts in `components/kit/` | Full control over a strict black-and-white design. No UI library |
| Motion | GSAP and Lenis, on the landing page only | Smooth scrolling and counting numbers |
| Database access | Drizzle ORM with `postgres` | Typed queries. Every change to the tables is an SQL file in the repo |
| Login | Better Auth 1.7 | Free library, no price per user. Accounts live in our own database next to subscriptions, so "may this person watch this?" is one query. Clerk and Auth0 keep the accounts on their side |
| Checking input | Zod 4 | Forms and requests are checked on the server |
| Uploads | `tus-js-client` | Large videos continue after a lost connection |
| Tests | Node's test runner through `tsx`, and Playwright | |

Not used here, so don't look for them: Prisma, Supabase, Firebase, Clerk, NextAuth, Stripe, Redux, tRPC, a UI library, Docker.

`docs/platform-plan.md` has the full reasoning, the alternatives and the costs.

## 5. Services: why, state, how to finish

`lib/env.ts` checks all settings at start. Without `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET` (32 characters or more) or `DATABASE_URL` the site doesn't build. The rest is optional, and `.env.example` explains each one. What happens when they're missing:

| Missing | Effect |
|---|---|
| `BUNNY_STREAM_LIBRARY_ID` or `_API_KEY` | No uploads |
| `BUNNY_STREAM_TOKEN_KEY` | Player links aren't signed |
| `RESEND_API_KEY` | Emails are only written to the server's log |
| `RAZORPAY_*` | "You can't buy a plan just yet" |
| `GOOGLE_*` | The Google button is still there, and a click says it isn't set up yet |
| `NEXT_PUBLIC_SENTRY_DSN` | No error reports |

**What you can reach yourself:** on the user's Mac, `gh` (GitHub) and the Sentry command line tool (`~/.local/bin/sentry`) are logged in, and the Bunny key in `.env.local` can read and change the video library. The Vercel command line tool (`npx vercel@latest`) is logged in since 27 Dec. There's no login for Neon's dashboard, Resend, Razorpay or Google Cloud. The user does those steps.

### Vercel (hosting): live

- **Why:** made by the makers of Next.js, no server to look after, HTTPS included.
- **State:** every push to GitHub starts a build. The builds on 26 Dec failed because the project had no settings (Vercel's log: "Invalid environment variables"). They're in since 27 Dec.
- **To finish**
  1. ~~Add the settings.~~ **Done on 27 Dec 2026:** all 17 from `.env.vercel` are in Vercel, for Production. If one changes, change it in both places.
  2. Root Directory must stay **empty**.
  3. The account must be on the **Pro** plan ($20 a month). The free plan doesn't allow commercial sites.
  4. Then bring the branch onto `main` with `git push origin feat/ui-v3-light:main`. Only after the user's yes, because this puts the site live. **Redeploy alone would publish the old version.**
  5. With a real domain: add it under Domains, change `BETTER_AUTH_URL`, redeploy. Login only accepts requests from that one address.
- The region (Singapore) is already set in `vercel.json`. Pushing the working branch also starts a build. That one will probably fail, because the settings are only for Production. It doesn't touch the live site.
- **Deploying never changes the database.** New migrations are always run by hand first.

### Neon (live database): connected and up to date

- **Why:** ordinary Postgres without lock-in, free to start, can go back to an earlier moment. Singapore is its closest region to India.
- **State:** works. All 9 migrations have run, `0007` and `0008` on 27 Dec 2026.
- **To finish**
  1. Later migrations: run them **before** the new code goes live, and only with the user's yes. Otherwise pages fail with "column … does not exist". This reads the addresses from the file, so they don't show up anywhere:
     ```bash
     ( set -a; . ./.env.neon; set +a; npm run db:migrate )
     ```
     On some connections (a phone hotspot on 27 Dec) the name lookup for `neon.tech` fails, although Neon works. Use another network.
  2. Check the plan. The free one can only go back 6 hours. Do one practice restore.
- `neon.ts`, `@neon/config` and `@neon/env` come from Neon's setup tool. The app doesn't use them. "Neon Auth" is switched on there but unused, because we use Better Auth.

### Bunny Stream (videos): works and is protected

- **Why:** the cheapest for a long video library, free conversion into all qualities, signed links, and the browser uploads straight to it. Compared with Mux, Cloudflare Stream, Vimeo, unlisted YouTube and Amazon S3.
- **State:** uploading, converting, playing, saving progress, replacing and deleting all work, tested with real uploads on 26 Dec. The library holds 4 short test videos that belong to the local databases. The local site, the demo and the live site all use the **same** library.
- **Settings:** `BUNNY_STREAM_LIBRARY_ID`, `BUNNY_STREAM_API_KEY`, `BUNNY_STREAM_READ_ONLY_KEY` (checks webhooks), `BUNNY_STREAM_CDN_HOSTNAME`, `BUNNY_STREAM_TOKEN_KEY` (signs player links).
- **Protected since 27 Dec 2026.** Before that, playlist, video pieces and MP4s could be fetched without a token, even by a student without a plan, because the picture of a locked lesson has the video's id in its address. Now "Embed view token authentication" and "CDN token authentication" are both on, and must stay on. Tested: every direct address gives 403, the player signs its own requests and plays in Chrome.
- **Pictures from videos:** `stillUrl()` in `lib/bunny.ts` signs them when they're read, with `BUNNY_STREAM_TOKEN_KEY` (`lib/cdn-token.ts`). `lesson.thumbnail_url` keeps the plain address, which doesn't open by itself. A signature opens only that one picture, and the address changes once a day.
- **What stays possible:** someone who may watch a lesson can still save it with a special tool. The player's own addresses worked for 10 hours when tested, and there's always screen recording. That's why the student's email moves over the video.
- **To finish**
  1. The user switched MP4 fallback off and set Allowed domains on 27 Dec: the live address and `localhost`. **A new domain has to be added there**, or videos and pictures stop on it. Check with the next upload that no `play_360p.mp4` is made (`hasMP4Fallback` of the video).
  2. In the demo, pictures taken from videos don't show (the drawing does): Bunny refuses `localhost:3000`, although it accepts `localhost`. Adding the port didn't help. The player isn't affected, and the live address works.
  3. Decide with the user about Bunny's free "MediaCage Basic", then test it.
  4. Set the webhook to `https://<site>/api/webhooks/bunny`. Without it, a new video only becomes "ready" while the tab that uploaded it, or that module's page in the admin, is open.
  5. Make a new API key and token key. The current ones were pasted into a chat. Update `.env.local`, `.env.vercel` and Vercel.
  6. Player → main colour white. Bunny's default is orange.

### Resend (emails): test mode, blocks the launch

- **Why:** simple, reliable, and the free plan is enough at the start (3,000 emails a month, 100 a day).
- **State:** the sender is `onboarding@resend.dev`, which only delivers to the Resend account owner's own address. New students must confirm their email before they can log in, so **nobody else can sign up yet**. Password resets don't arrive either.
- **To finish:** buy a domain → Resend → Domains → Add domain → add the DNS records it shows → wait for "Verified" → set `EMAIL_FROM` to an address on that domain, in Vercel → redeploy → try sign-up and password reset with a normal Gmail address.
- **Email login is switched off on the live site** (`emailLogin` in `lib/env.ts`): the forms on Login and Create account are covered ("Please use Continue with Google for now"), and the addresses behind them answer 404. An unconfirmed email account would block Google for the same address (`account_not_linked`). When the domain is verified: `EMAIL_LOGIN=on` in Vercel → redeploy. On your own computer it's on; to see the cover there: `EMAIL_LOGIN=off npm run dev:demo`.
- The API key may only send. Whether a domain is verified can only be seen in Resend's dashboard.

### Razorpay (payments): works in Test Mode

- **Why:** made for India: UPI Autopay, cards, the central bank's rules for recurring payments, automatic retries. Stripe is invite-only for Indian businesses.
- **State (27 Dec 2026):** paying by card and UPI, cancelling and refunds work on the user's Mac with real test payments. Test keys are in `.env.local`, and the six test plans are connected to the demo database. Everything about it is in `docs/razorpay-integration.md`.
- **The rules** (the user's decision, Roshan still has to confirm): no refunds, a student can only stop paying and keeps watching until the paid day.
- **Until then:** Roshan can open a plan for someone by hand: Admin → Students → a student → Give access.
- **Settings:** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, all three or nobody can pay. `RAZORPAY_TEST_EMAILS` names the accounts that may pay on the live site while it has test keys.
- **To finish:** follow `docs/razorpay-integration.md`, sections 6 and 7: test keys and the webhook on the live site → KYC approved → live keys. Before approving, Razorpay checks that the site shows prices, terms, privacy, refunds and real contact details.
- With keys set, `billing:plans` makes plans at Razorpay that can't be edited afterwards.
- Renewals above ₹15,000 need the student's approval every time (a central bank rule). That affects the yearly Pro and Mentorship plans.

### Google login: works

- **Why:** one tap, no password, and the email is already confirmed.
- **State (27 Dec 2026):** keys are in `.env.local` and `.env.vercel`. Google accepts them, with `http://localhost:3000` and the live address as origin and `/api/auth/callback/google` as redirect address. The user published the app at Google and logged in on the live site.
- **To finish**
  1. ~~Branding and Publish app.~~ Done on 27 Dec. Still to try: a Gmail address that was never a test user.
  2. With an own domain: add it to the client (origin and redirect address) and change the addresses in Branding.

### Sentry (error reports): connected

- **Why:** tells us when something breaks for a student. The free plan is enough. No personal data is sent.
- **State (27 Dec 2026):** organisation `roshan-trading-academy`, project `roshan-academy`. The email alert only reports the `production` environment. The build key `vercel-builds` is made; `SENTRY_ORG`, `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN` are in `.env.vercel`. 17 open issues, all from development.
- **To finish**
  1. ~~Test error, IP addresses.~~ Done on 27 Dec: a test error from the live site arrived with high priority, and storing IP addresses is prevented. Alert emails go to the only member, the developer's account.
  2. Invite Roshan as Owner.

### Domain: none yet

Resend depends on it, and so does the final address for Vercel, Google, Bunny and Razorpay. It's the first thing to buy.

**Accounts:** they should all belong to Roshan in the end, with the developer as a member. Sentry and GitHub are on the developer's accounts now.

## 6. Code map

```
app/(marketing)/        landing page; its parts are in components/landing-v2/
app/(auth)/             login, signup, verify-email, forgot-password, reset-password
app/(legal)/            terms, privacy, refunds, contact (drafts)
app/(app)/              student: dashboard, learn, learn/[moduleSlug], progress, billing, checkout/[plan], account
app/(player)/           learn/[moduleSlug]/[lessonSlug]: the video page
app/(admin)/admin/      overview, content (= "Modules"), students, subscriptions, announcements, preview
app/api/                auth, progress, search, covers (pictures), webhooks/bunny, webhooks/razorpay
proxy.ts                quick check for a login cookie, sends visitors to /login or /signup
components/kit/         buttons, fields, cards, dialogs, icons: use these for every signed-in page
components/app/         menu, top bar, search (⌘K), bell, profile
components/admin/       admin parts; editor/ is the module editor
components/learn/       course parts and the player
db/schema/              the tables: auth.ts (generated), content.ts, billing.ts
db/migrations/          0000 to 0008
lib/                    rules and data, see below
scripts/                local database, demo data, first modules, plans, roles
e2e/                    browser tests
tests/                  payment tests, with a pretend Razorpay
docs/                   documents, see below
```

**The important files in `lib/`**

| File | Does |
|---|---|
| `access-rules.ts`, `access.ts` | Who can watch what. The only place for these rules |
| `session.ts` | `requireUser()` and `requireAdmin()` |
| `auth.ts` | Login settings: confirmation, limits, device limit |
| `course-meta.ts` | Plan levels, video statuses, the switch for the watermark |
| `course.ts` | The course as students see it |
| `admin.ts`, `subscribers.ts` | Numbers and lists for the admin pages. They **don't check who asks**, the page does |
| `bunny.ts`, `videos.ts`, `video-status.ts` | Talking to Bunny, saving a video's status, replacing videos |
| `uploads.ts` | Uploads in the browser that go on while moving between pages |
| `autosave.ts` | Texts that save themselves |
| `lesson-state.ts` | What goes live, the numbers students see, what needs attention |
| `checkout.ts` | Buying and cancelling a plan |
| `billing.ts`, `billing-rules.ts` | Keeping our tables in step with Razorpay, and the rules for it |
| `razorpay.ts` | Talking to Razorpay |
| `report.ts`, `error-privacy.ts` | Telling Sentry about problems, without private data |
| `reach.ts` | What a button does when the server can't be reached |
| `email.ts` | The five emails |
| `content.ts` | Prices, business details and part of the landing page texts. **Placeholders** |
| `dashboard-demo.ts` | The sample course for `npm run dev`. Stays until the user says otherwise. `scripts/seed-demo.ts` builds the demo database from it, so deleting it needs more than its own list says |

**Where the landing page texts are.** `lib/content.ts` has the prices, modules, mentor, testimonials, questions, the last section and the social links. The rest is written in `components/landing-v2/`: the headline in `Hero.tsx`, the comparison in `Compare.tsx`, the calculator in `Calculator.tsx`, "Trading since 2015" in `Mentor.tsx`, the menu in `Nav.tsx`, two footer columns in `SiteFooter.tsx`. The text for search engines is in `app/layout.tsx`, the photos in `public/people/`. In `content.ts`, `nav`, `hero`, `tickers`, `journey` and `giantWord` are left over from an older design and used nowhere.

**Where to change what**

| You want to | Do this |
|---|---|
| Add an admin page | Page in `app/(admin)/admin/` with `await requireAdmin()` inside `<Suspense>`. Menu in `app/(admin)/layout.tsx`, search in `app/api/search/route.ts` |
| Add a student page | Page in `app/(app)/` with `await requireUser("/path")` inside `<Suspense>`. Menu in `app/(app)/layout.tsx`. Add the path in `proxy.ts`, `app/robots.ts` and `app/api/search/route.ts` |
| Change the module editor | Start at `app/(admin)/admin/content/[moduleId]/layout.tsx`, then `components/admin/editor/Workspace.tsx`. The server side is `app/(admin)/admin/content/actions.ts`. Test with `npm run dev:demo`: with plain `npm run dev`, "Preview" doesn't show your module |
| Add a text to modules | The table (section 7), `moduleChanges` in `actions.ts` (unknown fields are refused), `moduleForEditing()` and `isBlankModule()` in `lib/admin.ts`, `components/admin/editor/fields.tsx`, `lib/course.ts`, `lib/dashboard-demo.ts`, `scripts/seed-demo.ts` |
| Change prices | `lib/content.ts`, then `npm run billing:plans` for the local database and `npx tsx --env-file=.env.vercel scripts/seed-plans.ts` for the live one, then deploy. If payments are on, do it with that Razorpay account's keys set. Don't rename the plans, their names are keys. A browser test expects ₹2,499 |
| Add a setting | `lib/env.ts`, `.env.example`, `.env.local`, `.env.vercel`, Vercel |

**Documents in `docs/`**

| File | What's in it |
|---|---|
| `ui-redesign-monochrome.md` | The design rules, what changed and why, every error on the way, what was tested |
| `launch-checklist.md` | The steps to go live, in detail |
| `razorpay-integration.md` | How to connect and test payments |
| `remaining-work.md` | List of open work |
| `platform-plan.md` | The plan from 2 December: reasons and costs. **Not a description of the code** |

**Trust the code over the documents.** These lines are wrong or outdated:

- `launch-checklist.md`: it lists a domain lock for videos as done. There isn't one. Its Bunny part doesn't mention CDN tokens and MP4 fallback. It puts Roshan's account before the emails, but he needs the emails first. The connection strings and the Vercel project are done, although they're still open there.
- `remaining-work.md`: it names branches and a tag that were deleted. Keep the two local test accounts, the browser tests need the admin one.
- `platform-plan.md`: there's no daily check against Razorpay, no welcome or receipt email and no watching for unusual activity. Player links last 1 hour, not a few. Protection layers 3 to 6 aren't switched on. The status `authenticated` doesn't open lessons. The columns of `plan` have other names.
- `.env.example` says the Google button is hidden without settings, and `README.md` says all texts are in `lib/content.ts`. Both are wrong.

## 7. Database

17 tables:

| Group | Tables |
|---|---|
| Login (made by Better Auth) | `user` (with `role`), `session`, `account`, `verification`, `rate_limit` |
| Course | `module`, `module_cover`, `lesson`, `lesson_cover`, `lesson_resource` (links to downloads) |
| Learning | `lesson_progress`, `lesson_note`, `announcement` |
| Money | `plan`, `subscription`, `payment`, `webhook_event` |

- `module`: `slug`, `title`, `description`, four longer texts, `position`, `min_tier` (lowest plan that opens it), `published`.
- `lesson`: `video_status` is `none`, `uploading`, `processing`, `ready` or `failed`. `next_video_*` holds a new video that will replace the current one. `is_free_preview` opens it for everyone with an account.
- `subscription`: paid ones (`razorpay`) and access given by hand (`manual`) are in the same table.
- Money is stored in paise: ₹2,499 is `249900`.

**Changing the tables**

1. Edit `db/schema/content.ts` or `billing.ts`, run `npm run db:generate` and read the SQL it wrote.
2. Run it on all three databases, the live one last, with the user's yes and before the new code goes live:
   ```bash
   npm run db:migrate   # roshan
   D=postgres://postgres@localhost:5433/roshan_demo; DATABASE_URL=$D DATABASE_URL_UNPOOLED=$D npm run db:migrate   # demo
   ( set -a; . ./.env.neon; set +a; npm run db:migrate )   # LIVE
   ```
3. `auth.ts` is generated by `npm run auth:generate`, so don't edit it by hand. Afterwards do steps 1 and 2.

## 8. How the important things work

**Who can open what.** `lessonAccess()` in `lib/access-rules.ts`: an admin sees everything; hidden things don't exist for students; a free preview opens for anyone logged in; otherwise the plan must be at least the module's `min_tier`. If someone has several subscriptions, the best one counts. A Razorpay plan that's active or waiting for a retry keeps working 3 days after its end, in case a renewal arrives late. Cancelled plans and access given by hand end exactly on their date. Access by hand without a date never ends, a paid plan without a date opens nothing.

**Where it's checked.** Every page and every server action checks this itself. `proxy.ts` only looks for a cookie. The admin check is in each page, not in the shared admin layout, because layouts don't run again when moving between pages. The one exception is the module editor: its own layout draws everything and does the check.

**Login.** Email and password with a confirmed email. Sessions last 30 days. A student can use 2 devices; a third login ends the one that wasn't used for the longest time. Admins have no limit. Because of a 5-minute cookie cache, a device that was logged out can stay in for up to 5 minutes. Limits on login attempts are stored in the database.

**Making a module.** `/admin/content` → New module opens an empty, hidden module in an editor that looks like the student's page. Texts save 0.7 seconds after the typing stops. There are two states, **Live** and **Hidden**, and two actions, Publish and Hide. Publishing shows a list of sub modules, and only the ticked ones go live. The address follows the title until the module is live.

**Uploading a video.** `startUpload()` makes a video at Bunny and gives the browser a permission that lasts 6 hours. The browser sends the file straight to Bunny, two files at a time. Bunny converts it. The status comes through the webhook, or that module's page in the admin asks every 6 seconds while it's open. `syncFromBunny()` saves status, length and picture. When a video is replaced, the old one stays until the new one is ready.

**Watching.** The server checks access and makes a signed player link. The player saves the position every 15 seconds, on pause and when leaving. A lesson is finished at 90%. The student's email moves faintly over the video, so a leaked recording can be traced. It doesn't show in full screen, because that happens inside Bunny's own frame.

**Pictures.** Cropped to 16:9 and made small in the browser, at most 600 KB, JPG, PNG or WebP. They're stored **in the database** and sent by `/api/covers/…` to logged-in people only. No file storage service is needed.

**Paying.** `openCheckout()` makes the subscription at Razorpay, and the student pays in Razorpay's window. After that, and at every webhook, cancellation and visit to Billing, `syncById()` asks Razorpay for the plan and its paid bills and saves that. What the browser says never opens anything. One checkout at a time per student. What happens when something fails is in `docs/razorpay-integration.md`, section 3.

**Emails.** Confirm address, reset password, payment failed, access paused, plan cancelled. Nothing else sends email.

## 9. Not built, and known problems

**These don't exist. Don't assume them:**

- Community, questions and answers, live sessions, booking a call. The pricing page and the comparison table promise them, in every plan. Roshan has to choose tools or the text has to change.
- Deleting or banning a student in the admin, or deleting your own account. The privacy page promises deletion on request. Better Auth's admin plugin is on, so the functions behind it exist, only the pages are missing.
- Changing your email address, two-factor login, login by phone.
- Changing plan without cancelling first, coupons, GST invoices, refunds in the admin (they're made in Razorpay's dashboard).
- Changing prices in the admin.
- Uploading documents. Downloads are links, for example to Google Drive.
- Anything that runs on a schedule, announcements by email, visitor statistics, automatic tests on GitHub.

**Known problems**

1. Someone who may watch a lesson can still save it with a special tool (section 5, Bunny). Direct downloads are blocked since 27 Dec.
2. Nobody but the Resend account's owner can sign up (section 5, Resend).
3. The landing page shows made-up numbers ("12,000+" students taught, 4.9/5), testimonials and photos. An old version of it with the same numbers and testimonials is already public. The contact details are placeholders and the legal pages are drafts. Never write claims about profits or returns: India's market regulator (SEBI) is strict about that.
4. "Watch a free lesson" at the top of the landing page does nothing. It points to a section `#lesson` that isn't there any more.
5. Payments: students who want another plan have to cancel and wait until the paid time is over. More open points in `docs/razorpay-integration.md`, section 8.
6. Deleting a student from the database also deletes their payments, but the privacy page says billing records are kept, typically 8 years. A running Razorpay subscription wouldn't be cancelled either. Solve both before building "Delete student".
7. `npm audit` reports 6 problems, one of them critical (`cross-spawn`). All are in development tools, not in the running site, and the critical one only affects Windows. `npm audit fix` should solve `cross-spawn` and `minimatch`. The other four belong to `drizzle-kit`. Don't use `--force`: it would replace `drizzle-kit` with the much older version 0.18.

## 10. What's left, in order

| # | Step | Who |
|---|---|---|
| 1 | Commit everything and push the working branch, so the work is safe | **Done on 26 Dec** |
| 2 | Look through the new admin and student pages and say yes to them, or what to change. The user hasn't done that yet | User |
| 3 | Close the video gap | **Done on 27 Dec**, two smaller Bunny settings left (section 5) |
| 4 | Run migrations `0007` and `0008` on the live database | **Done on 27 Dec** |
| 5 | Settings into Vercel, branch onto `main` | **Done on 27 Dec**. Open: the Pro plan |
| 6 | Buy a domain, connect it to Vercel and Resend, update Bunny and Google | User or Roshan |
| 7 | Roshan signs up on the live site. Then make him admin: `npx tsx --env-file=.env.vercel scripts/set-role.ts <email> admin` | Roshan, then you |
| 8 | Real prices, GST, refund rule, business details, texts, photos, lawyer's check of the legal pages | Roshan, then you |
| 9 | Decide about community, live sessions and calls | Roshan |
| 10 | Upload the real lessons, only after step 3 | Roshan |
| 11 | Razorpay: test mode works on the Mac (27 Dec). Open: commit it, test keys and webhook on the live site, KYC, live keys | User, Roshan, then you |
| 12 | Sentry settings, then the live checks in `launch-checklist.md`, section 11 | User and you |
| 13 | Small: the two buttons that do nothing, a way to delete a student, trying the site on a real phone and in Safari | You, user |

When you commit, leave out the user's two pictures:

```bash
git add -A -- . ':!landing-inspo1.jpg' ':!landing-inspo2.jpg'
```

## 11. Design rules

- **Signed-in pages are strictly black, white and grey** (`app/theme-mono.css`). No other colour, except inside the video player. Pictures are shown in grey.
- Landing, login and legal pages are light with a blue accent, `#2f5bff`. There's no dark theme. Older designs were deleted at the user's request, so don't bring them back.
- Font: Mona Sans. Calm and minimal, nothing glossy or crowded. No photo of Roshan on dashboard cards.
- State is shown by shape and words: ● on, ◐ partly, ○ off, ❗ needs a look.
- One black button per area, for the most likely action. The rest is outlined.
- Cards have 12px corners and a thin line, buttons and fields 8px. No text under 12px, no ALL-CAPS labels.
- Dialogs name the action: "Delete module", never "OK".
- Student pages keep this layout: profile at the top right, "Welcome back", three module cards in a row, one small "Continue where you stopped" card, module page with details on the left and videos on the right, white player page.
- Creating and editing happens on a page that looks like the student's page, not in pop-ups. The user found the earlier version "complicated".

## 12. How the user wants to work

- **Write short and in simple English.** After a piece of work: a short list of what to test, with a localhost link. Only add what they really need to know.
- **Stop after each phase** and wait for a clear yes before the next one.
- **Say the steps first** before installs, deletions or anything on the live services. They run installs themselves.
- **Commit and push only when asked.**
- **Never make a copy of the project folder**, not even for a test. This upset them before.
- They'd rather answer in their own words than pick from a list of options.
- Don't log in to accounts for them.
- They may have the demo open on port 3000 while you work. Don't stop it without asking, and save changes that belong together in one go.
- They added their own things to the demo: a picture on Market Foundations, sub modules called "Video", an empty module. Don't delete them, and don't run `npm run demo:setup` without asking.
- The database `roshan` has a real person's name and email in it. Don't put its Students page in pictures or documents.
- `landing-inspo1.jpg` and `landing-inspo2.jpg` are the user's own files. Don't commit them.

## 13. Traps

- **This Next.js is newer than what you know.** Read the guide in `node_modules/next/dist/docs/` before writing code (`AGENTS.md` says so too). The file is `proxy.ts`, not `middleware.ts`.
- **Next prepares pages in the background** while a link to them is on the screen. If a page changes data or asks another service while it's drawn, put `await connection()` before that (see `billing/page.tsx`).
- **Cache Components is on.** Whatever reads the session, the address or live data must be inside `<Suspense>`. After a change, server actions call `refresh()` from `next/cache`.
- **A page you left stays hidden in the browser.** Tests must look for *visible* elements, and the video has to be paused by code.
- **In `startTransition(async …)`** a state change made before the first `await` only shows at the end. Clear old messages before you call it.
- **Bunny has two different number lists** for a video's status, one in its API and one in its webhooks. `lib/video-status.ts` explains it. Only trust the API.
- **`npm run dev` shows the sample course**, not your database.
- **Videos are real everywhere.** An upload in the demo goes to the real library and stays there. Deleting or replacing a video in `roshan` deletes it at Bunny. Nearly all demo lessons play the one video of `roshan`, so don't delete that one. Only `npm run dev:demo` never deletes at Bunny.
- **Never connect the local site to the live database.** Single commands may use it, and only with the user's yes.
- Tailwind runs through a loader in `next.config.ts`. There's no PostCSS config.
- `next dev` adds a block to `AGENTS.md` again if you remove it. That's normal.

## 14. Tests

```bash
npm run typecheck && npm run lint && npm test                # 77 unit tests
npm run test:payments                                        # 50 payment cases, needs the local Postgres
npm run build                                                # works while the demo is running
RESEND_API_KEY= PW_CHANNEL=chrome npm run test:e2e           # 5 browser tests
```

- The first three lines passed on 27 Dec 2026, the browser tests last on 26 Dec.
- On a fresh clone, run `npx next typegen` first, or the type check fails.
- **Ask before the browser tests**, because the demo has to be stopped for them. They use the database `roshan` and port 3000, start the site themselves, and delete the student and module they made. Postgres must be running.
- They need `admin-test@example.test` as an admin in `roshan`. On a new computer, make that account first. The video test is skipped if there's no free lesson with a finished video.
- **Never tested:** renewals and webhooks sent by Razorpay itself, Safari, Firefox, a real phone, dragging with a finger, screen readers, very large files.

## 15. What was done so far

| When | What | Commit |
|---|---|---|
| Nov 2026 | First landing page | `c4cd6b3` |
| 2–17 Dec | Plan, then six phases: login, course and uploads, player and progress, subscriptions, legal pages, launch preparation | `c148227` |
| 17 Dec | New design and more course features, then a light landing page and login | `5bbd58a`, `035c7ad`, `9cf1c00` |
| 26 Dec | The user chose the light design. It went to `main` | `56ec929` |
| 26 Dec | Live database made. Admin and student pages rebuilt in black and white, demo database added | `cf248e7` |
| 26 Dec | Module pages rebuilt: one page that looks like the student's, pictures for modules and sub modules, everything saves by itself | The commit after `cf248e7` |
| 26 Dec | All services checked. The video gap was found | No change made |
| 27 Dec | Video gap closed, live database updated, site live, Google and Sentry finished | `2ab9824` |
| 27 Dec | Payments rebuilt after the first real test payment showed mistakes: paid but not saved, paying twice, charges after cancelling, refunds ignored. No-refund rule, demo emptied | Not committed when this was written |

## 16. Start here

1. Check which version you have (section 2).
2. Read `AGENTS.md`, then `docs/ui-redesign-monochrome.md` and `docs/launch-checklist.md`.
3. Check that `.env.local`, `.env.vercel` and `.env.neon` are there. Look at the names only.
4. If the project was moved to another computer, give the user the commands from section 3.
5. Run the type check, lint and unit tests.
6. Tell the user in a few lines what you found and what differs from this text. Then suggest the first open step from section 10 and wait for their answer.


## Problems page and plain messages (27 Dec 2026)

Payments, videos, emails, login and crashes are built and live since 27 Dec 2026 (`be7ff98`): see `docs/problems.md`. The daily payment check is postponed until just before the first real payment. Migration 0009 is on the live database.
