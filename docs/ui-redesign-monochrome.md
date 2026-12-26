# Admin and student redesign: black and white

Finished on 26 Dec 2026, on the branch `feat/ui-v3-light`. Not on `main` yet: it's waiting for review.

**In short:** every admin and student page was rebuilt on one shared design in black, white and grey. Along the way, four older bugs were fixed and the admin got the tools that were missing to run a subscription business: multi-video upload, drag to reorder, a subscriptions page and a list of what needs attention. The landing page, login and legal pages keep their blue.

**Contents**
1. [How to look at it](#1-how-to-look-at-it)
2. [Design rules](#2-design-rules)
3. [Admin pages: what was wrong, what replaced it](#3-admin-pages)
4. [Student pages: what was wrong, what replaced it](#4-student-pages)
5. [Problems across all pages](#5-problems-across-all-pages)
6. [Bugs found and fixed](#6-bugs-found-and-fixed)
7. [Errors hit while building](#7-errors-hit-while-building)
8. [What was tested](#8-what-was-tested)
9. [Where things are in the code](#9-where-things-are-in-the-code)
10. [Decisions and known limits](#10-decisions-and-known-limits)

---

## 1. How to look at it

The normal local database is almost empty, so there is a separate demo database with 133 students, payments and progress. Your normal database isn't touched.

```bash
npm run demo:setup   # fills the demo database, or resets it
npm run dev:demo     # opens the site with it, on http://localhost:3000
```

Password for all three: `testpass123`

| Login | What you see |
|---|---|
| `admin-test@example.test` | Roshan's side |
| `student-test@example.test` | A student on the Pro plan, 41% through the course |
| `free-test@example.test` | A new student without a plan: locked lessons and plan cards |

All lessons in the demo play the same 10-second test video. `npm run dev` still works as before, with the sample course on the student pages.

**A good order for the review:**
1. Admin → Content: drag a module by its dots, switch a lesson between Draft and Live, press "Upload videos".
2. Admin → Overview: the chart and "Needs your attention".
3. Admin → Students → open one → "Give access".
4. Student: Dashboard → Resume lesson → write a note → "Finish & next".
5. Free student: open a locked lesson → "See plans".

## 2. Design rules

| Rule | Why |
|---|---|
| Pure greys only, from `#0a0a0a` to white. No tinted greys. | You asked for strictly monochrome. |
| Status is shown by shape **and** words: ● on, ◐ partly, ○ off, ❗ needs a look. | Without colour, shape has to carry the meaning. It also works for colour-blind people. |
| One black button per area: the thing you most likely came to do. Everything else is outlined. | You see at once what to press. |
| One black panel, on the dashboard ("Resume lesson") and at the top of a module. | It draws the eye to the lesson, which is the point of the product. |
| Pictures are shown in black and white. | Any photo Roshan uploads fits the design. The video itself keeps its colours. |
| Cards have 12px corners and a thin line, no shadows. Buttons and fields have 8px corners. | Calm, and the same everywhere. |
| No text under 12px, no ALL-CAPS labels. | Easier to read. |
| Dialogs name the action: "Delete module" or "Keep it", never "OK" or "Cancel". | You know what happens before you press. |

## 3. Admin pages

The "before" pictures were taken on the nearly empty local database, the "after" pictures on the demo database.

### Overview

![Overview before and after](images/ui-monochrome/admin-overview.jpg)

| Problem | Now | Why |
|---|---|---|
| Four numbers and mostly empty space. Nothing told Roshan what to do. | **Needs your attention**: failed payments, failed videos, lessons live without a video, finished lessons not yet published, access ending soon. Each row links to the fix. | He opens this page to find out if something is wrong. |
| No sense of growth. | A 12-week chart with sign-ups, revenue and lessons finished. Revenue is compared with the 30 days before. | One number says little without the one before it. |
| No help for a new academy. | **Getting started** shows only the steps that are left and disappears when all are done. | He starts with an empty site. |
| No idea what students watch. | Most watched lessons, with how many finish them, and the latest activity. | Shows which lessons work. |

### Content

![Content before and after](images/ui-monochrome/admin-content.jpg)

| Problem | Now | Why |
|---|---|---|
| Adding a video took: create a lesson, fill in a form, open it, find the upload box, wait on that page. One at a time. | **Upload videos** from Overview, Content or a module. Drop several files at once. Each becomes a draft lesson, named and ordered by its file name. | Uploading videos is Roshan's main job. |
| Leaving the page stopped the upload. | Uploads continue while he moves around, shown in a small panel at the bottom. He can pause, continue or cancel, and the browser warns before closing the tab. | Videos are large. |
| Modules and lessons were on separate pages. | The whole course on one page, folded by module. | He sees the course the way students do. |
| Reordering only moved one step per click, and a lesson couldn't change module. | Drag by the dots, also between modules. Works with touch, and with the arrow keys. | Quick for 100+ lessons. |
| Publishing was hidden in forms, and an empty lesson could go live unnoticed. | A Draft/Live switch on every row. Going live without a video asks first. | Students would see "Video coming soon". |
| A large "New module" form was always open, asking for a "URL name" first. | A button opens a small dialog with three fields. The page address is made from the title and can be changed later. | The list is what matters. |

### Module and lesson editors

![Module editor before and after](images/ui-monochrome/admin-module.jpg)
![Lesson editor before and after](images/ui-monochrome/admin-lesson.jpg)

| Problem | Now | Why |
|---|---|---|
| "What you'll learn" was fixed in the code. | Editable by Roshan, one point per line. | It's his course. |
| No way to set a module picture. | Upload a JPG, PNG or WebP. It's made smaller in the browser first. Without one, students see a drawing. | You asked for thumbnails on the module cards. |
| Several forms and buttons with the same weight, and red and blue buttons side by side. | The video or lessons on the left, details on the right, deleting at the bottom. | The most used part comes first. |

### Students

![Students before and after](images/ui-monochrome/admin-students.jpg)
![Student page before and after](images/ui-monochrome/admin-student.jpg)

| Problem | Now | Why |
|---|---|---|
| The list stopped at 50 people, with no pages. | 25 per page, with everyone reachable. | He'd have lost sight of student 51. |
| No filters. | All, Paying, Free access, No plan, Ending soon, each with a count. | "Who is about to leave?" is one click. |
| You couldn't see whether someone was learning. | Lessons finished and last watched in the list. Progress per module on the student's page. | Useful before a call or a refund. |
| Payments weren't on the student's page. | Plans, payments and progress in one place. | Answers most support questions. |

### Subscriptions (new) and announcements

![Subscriptions page](images/ui-monochrome/admin-subscriptions.jpg)
![Announcements before and after](images/ui-monochrome/admin-announcements.jpg)

There was no page about subscriptions, although that's the business. It now shows the number of subscribers, income per month, renewals this week and failed payments, with a list for each, plus a Payments tab.

## 4. Student pages

The structure you asked for earlier is kept: profile at the top right, "Welcome back", module cards three in a row, one small "Continue where you stopped" card, the module page with videos on the right, and the white player page.

### Dashboard and course

![Dashboard before and after](images/ui-monochrome/student-dashboard.jpg)
![Course before and after](images/ui-monochrome/student-course.jpg)

| Problem | Now | Why |
|---|---|---|
| Blue, green and navy competed for attention. | Black marks what's done or next. The rest is grey. | Monochrome, and calmer. |
| The page name was shown twice, in the top bar and as the title. | Once. The search field has that place now. | Less to read. |
| A green tick covered the corner of a finished module's picture. | "Finished", "In progress" or the plan it needs, always beside the module number. | One place to look for status. |

### Module and player

![Module page before and after](images/ui-monochrome/student-module.jpg)
![Player](images/ui-monochrome/student-player.jpg)

| Problem | Now | Why |
|---|---|---|
| After finishing a lesson there was no clear way on. | A black **Next lesson** button. While watching it's **Finish & next**. | Keeps students going. |
| Blue marked the current lesson, the buttons and the progress ring. | A grey row with a black edge marks the lesson you're on. | Monochrome, and still easy to spot. |

### Progress, billing and settings

![Progress before and after](images/ui-monochrome/student-progress.jpg)
![Billing before and after](images/ui-monochrome/student-billing.jpg)
![Settings before and after](images/ui-monochrome/student-settings.jpg)

| Problem | Now | Why |
|---|---|---|
| Students couldn't compare plans in Billing. | Three plan cards, monthly or yearly, with what each includes. | This is where the money is made. |
| An admin was told "You're on the free plan". | The admin sees a "Back to admin" link there. | It was wrong. |
| The menu said "Settings", the page said "Account". | Both say "Settings". | Same name everywhere. |

## 5. Problems across all pages

| Problem | Now |
|---|---|
| Admin and student had separate menus, cards, buttons and icons that looked alike but not the same. | One set, in `components/kit/` and `components/app/`. A change there reaches every page. |
| Some messages used pale colours made for the old dark theme, hard to read on white. | Dark text on light grey, with an icon. |
| Blue shades were typed directly into many files. | All colours come from `app/theme-mono.css`. |
| The browser's grey "Are you sure?" box. | A proper dialog that says what will be deleted. |
| Dropdowns had no arrow, so they looked like text fields. | They have one. |

## 6. Bugs found and fixed

These existed before the redesign.

| Bug | Effect | Fix |
|---|---|---|
| Bunny uses two different number lists for a video's status, and the code used the wrong one. | A video still being converted was shown as ready, and a failed upload as "uploading" forever. | `lib/video-status.ts`, with tests. |
| Trying an upload again made a new video at Bunny, while the file continued into the old one. | The lesson could end up pointing at an empty video. | An unfinished upload now reuses its own video. |
| A lesson could finish itself. If a video was replaced by a shorter one, the student's saved position was past the end, so the player reported "ended" on opening. | Lessons marked finished without watching. | Nothing counts until the video actually plays (`components/learn/LessonPlayer.tsx`). |
| "Cancel plan" without Razorpay connected had no useful answer. | An unexplained failure. | It says payments aren't connected. |

## 7. Errors hit while building

| Error | Cause | What fixed it |
|---|---|---|
| Overview said 72 paying students, Subscriptions said 69. | The new Subscriptions page left out people whose renewal had failed but who can still watch. | Both pages use the same rule. |
| Giant arrows filled the Content page. | An icon without a size fills its container. The class list replaced the default size. | Icons now always get a default size. |
| The module page was 34px too wide on phones, a student's page 3px. | A grid column grows to fit its widest content. | Columns that are allowed to shrink (`grid-cols-1`). |
| Names cut to "P…" on small laptops (1024px). | Side panels and five table columns left no room. | Panels move below until 1280px, and the table drops a column. |
| `duplicate key … lesson_bunny_video_id_unique` when filling the demo database. | Each lesson must have its own video, but the demo shares one. | That rule is lifted in the demo database only. |
| Type errors for `AppShell`, `StudentShell` and `VideoUploader`. | Old files using the new shared parts. | Removed the old files (still in git history). |
| Type errors about pages that no longer exist. | Leftover generated files in `.next/dev/types`. | Deleted that folder. It's made again automatically. |
| `Can't resolve '@/components/learn/Art'`. | The page was saved before the file it uses. | Went away once the file existed. |
| Login gave a 500 error (`ECONNREFUSED :5433`). | The local database wasn't running. | `npm run db:up` |
| The file picker didn't open from the drop area. | A file field inside a button isn't allowed. | Moved it next to the button. |
| The end-to-end test stopped at sign-up: two matches for "Password". | The earlier login redesign added a "Show password" button. | The test now asks for the exact label. |
| Vercel builds of `main` fail. | Vercel has no environment variables. The same build fails here without them and works with them. Vercel's own log wasn't readable without a login. | Add the variables: see `launch-checklist.md`, step 3. |
| `launch-checklist.md` said Root Directory = `web`. | The git repository already starts inside `web`. | Corrected: leave it empty. |

**Still visible in the browser console:** Bunny's player logs "Failed to send tracking data (403)". It comes from Bunny's own statistics, and playing and saving progress work.

## 8. What was tested

| Check | Result |
|---|---|
| Type check, lint | No errors |
| Unit tests | 44 of 44 pass (16 are new) |
| Production build | Works, also with the live settings |
| End-to-end tests (sign up, locked lesson, admin gives access, device limit) | 5 of 5 pass |
| Every page at 1440, 1024 and 390px wide | No sideways scrolling, no errors from our code |
| Colour check on every page, pixel by pixel | Only the video and Bunny's play button have colour |
| 42 actions in a real browser: dialogs, dragging, arrow keys, pictures, access, notes, search, wrong password | All pass |
| Real upload to Bunny: two files at once, paused, continued, page changed meanwhile | Both ready after 16 seconds. Removed again afterwards. |

**Not tested:** paying (Razorpay isn't connected), Safari and Firefox, a real phone, and very large video files.

## 9. Where things are in the code

| What | Where |
|---|---|
| Colours | `app/theme-mono.css` |
| Buttons, fields, cards, dialogs, icons | `components/kit/` |
| Menu, top bar, search, bell, profile | `components/app/` |
| Admin parts | `components/admin/` |
| Course parts and player | `components/learn/` |
| Numbers for the admin pages | `lib/admin.ts`, `lib/subscribers.ts` |
| Uploads that survive page changes | `lib/uploads.ts` |
| Demo database | `scripts/demo.sh`, `scripts/seed-demo.ts` |

**Database change:** migration `0006` adds "what you'll learn" text to modules and a table for module pictures. It's applied locally and on the live database.

**No new packages** were added.

## 10. Decisions and known limits

- **The orange play button** is a Bunny setting, and the site can't change it. In Bunny: your Stream library → Player → set the main colour to white.
- **Pro and Mentorship open the same lessons**, because the pricing page says Pro has all 6 modules. Mentorship adds the calls. To make a module Mentorship-only, change "Who can watch" on the module, and the pricing text.
- **Module pictures are kept in the database**, made small first. Fine for a course this size, and no extra service to pay for.
- **Uploads stop when the tab is closed.** Choosing the same file again continues where it stopped.
- **Prices** can't be changed in the admin. They're fixed in Razorpay plans.
