# Admin and student redesign: black and white

Finished on 26 Dec 2026, on the branch `feat/ui-v3-light`. Not on `main` yet: it's waiting for review.

**In short:** every admin and student page was rebuilt on one shared design in black, white and grey. Along the way, seven older bugs were fixed and the admin got the tools that were missing to run a subscription business: a module editor that looks like the student's page, multi-video upload, a subscriptions page and a list of what needs attention. The landing page, login and legal pages keep their blue.

The module pages were built twice. The first version was still too complicated, so they were rebuilt from the start. That second version is described under [Modules](#modules).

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
npm run demo:setup   # fills the demo database, or starts it fresh (what you added there is gone)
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
1. Admin → Modules → **New module**: type a title, add a background picture, upload one or two short videos, then press "Preview" and "Publish module".
2. Admin → Modules → open one that's live: change a text, give a sub module its own picture, drag one to another place.
3. Admin → Overview: the chart and "Needs your attention".
4. Admin → Students → open one → "Give access".
5. Student: Dashboard → Resume lesson → write a note → "Finish & next".
6. Free student: open a locked lesson → "See plans".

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

### Modules

You tried the first version and it was still complicated, and you couldn't find where to set a module's background picture. So these pages were built again. The "before" pictures here show that first version.

**Sub modules** are the videos inside a module. Students see them as "lessons".

![Making a module in four steps](images/ui-monochrome/admin-module-steps.jpg)

**How to make a module**

1. **New module** opens an empty page that looks like the one students get. The cursor is already in the title.
2. Type the title and description, and press **Add background picture**. Everything saves by itself, so there's no Save button to forget.
3. Press **Upload videos** and choose several files at once. Each one becomes a sub module, named and ordered by its file name. **Add sub module** makes a single one.
4. Open a sub module to give it its own picture, description and downloads.
5. **Preview** shows the page the way a student sees it. **Publish module** lists the finished sub modules, and the ones you tick go live. Until then students see nothing.

To change something later, open the module and type. On a live module students see changes right away, and the page says so.

![Modules page before and after](images/ui-monochrome/admin-modules.jpg)
![New module before and after](images/ui-monochrome/admin-new-module.jpg)
![Module before and after](images/ui-monochrome/admin-module.jpg)
![Sub module before and after](images/ui-monochrome/admin-sub-module.jpg)

| Problem | Now | Why |
|---|---|---|
| The module's background picture was in a small side card and missing from "New module". | A picture box beside the title on every module, and a button on its card on the Modules page. Students see the picture on the card and behind the title. | You looked for it and didn't find it. |
| Sub modules couldn't have a picture. | Each can have its own, in the list and before the video starts. Without one, students see a frame from the video. | You asked for it. |
| Making a module took a pop-up, a list, "Edit", two forms with "Save changes", and a third page for each lesson. | One page with everything on it. Clicking a sub module opens it in the same place, with the list still beside it. | Fewer pages and nothing to save. |
| The editor looked nothing like the student's page. | The same layout: title and picture on top, videos on the right, texts below. | You see what students get while you type. |
| "About this module", "Before you start" and "Who it's for" were fixed in the code. | Written on the page. The ones you leave empty don't show. | It's Roshan's course. |
| A Draft/Live switch on every row, for modules and lessons. | Everything is **Live** or **Hidden**, with one button: Publish or Hide. | Fewer words, and nothing goes live by accident. |
| Uploading asked for the module and the files in a pop-up. | Upload on the module's page and follow it in the list. On other pages a small panel shows it. | It happens where the video belongs. |
| Replacing a video deleted the old one first. | The old one stays until the new one is ready to play. | Students never find a gap. |
| Problems only showed on the Overview. | Also on the module's card and above its list: failed, unfinished, live without a video, finished but still hidden. Each leads to the fix. | You're already there. |
| Moving a lesson to another module meant dragging it past 100 rows. | Choose the module under "More options" and press "Move". | Quicker, and hard to do by mistake. |

Everything works on a phone too:

![The module pages on a phone](images/ui-monochrome/admin-modules-phone.jpg)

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
| The module's picture only showed on its card. | It's also behind the title, darker so the text stays easy to read. | The page belongs to that module. |
| The video list was text only. | Each video has a small picture. | Easier to find one again. |
| After finishing a lesson there was no clear way on. | A black **Next lesson** button. While watching it's **Finish & next**. | Keeps students going. |
| Blue marked the current lesson, the buttons and the progress ring. | A grey row with a black edge marks the lesson you're on. | Monochrome, and still easy to spot. |
| An admin saw drafts mixed in with the real course. | An admin sees exactly what students see. A strip on top says what's hidden and leads to the editor. | You can check a page before students do. |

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
| A lesson's video kept playing after leaving its page. | Its sound went on while reading another page. | The player pauses when its page is left. |
| Replacing a video deleted the old one first. | Students had no video until the new one was ready, or for good if the upload failed. | The new video waits beside the old one and takes over once it's ready (`lib/videos.ts`). |
| Letters typed right after opening the search with ⌘K were lost. | The search field stayed empty. | The field is ready at once. |

**Found by two reviews of the new module pages.** One went through them as a first-time user, the other read the code. All of these are fixed and tested:

| Found | Now |
|---|---|
| Publishing a module again also brought back sub modules that were hidden on purpose. | They stay hidden unless you tick them. |
| A deleted sub module or module stayed in the list until the page was reloaded. | Gone at once. |
| In "Move to another module", the first key pressed already moved it. | It only moves with the "Move" button. |
| A stopped upload wasn't visible in a narrow window, or while the old video was still there. | It's always shown, with "Try again" and "Give up". |
| Losing the connection while deleting or adding something replaced the whole page with an error. | A short message, and the page and your text stay. |
| A cancelled upload still counted as "uploading". Deleting or moving a sub module during its upload left the upload behind. | Cancelled, deleted or moved along with it, also at Bunny. |
| After cancelling and choosing another file, the first file could still be sent. | Only the last one is sent. |
| The file's name replaced a title that was just being typed. | Your title stays. |
| "Preview" right after typing a title opened "Page not found". | It waits until the title is saved. |
| "Saved" could appear although two tries had failed. | It only appears once it's saved. |
| An error message stayed on the screen on the next page. | It goes with its page. |
| A wrong link emptied the download form. | What you typed stays. |
| "Add sub module" in a second, older tab opened a page that didn't exist. | It opens the right one. |
| The page jumped while dragging a card, and long lists didn't scroll along. | It stays still, and long lists scroll. |
| The first click after filling in a list did nothing. | It works. |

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
| "Export publishReady doesn't exist": for a few minutes the demo showed an error on every page. | Two files that belong together were saved one after the other. | Finished both. Since then such changes are saved together. |
| The "… is live" message closed by itself. | A browser dialog reports "closed" late, and the report reached the next dialog. | Each dialog only listens to its own. |
| Empty sections folded when switching to another window. | The browser says the field was left, although it's still the active one. | That case is left out. |
| A broken picture for a moment after a video got ready. | Bunny makes the video's picture a few seconds later. | A drawing shows until it's there. |
| A removed picture stayed in the player. | Two changes reached Bunny in the wrong order. | It checks again after sending, so the newest choice wins. |
| Vercel builds of `main` fail. | Vercel has no environment variables. The same build fails here without them and works with them. Vercel's own log wasn't readable without a login. | Add the variables: see `launch-checklist.md`, step 3. |
| `launch-checklist.md` said Root Directory = `web`. | The git repository already starts inside `web`. | Corrected: leave it empty. |

**Still visible in the browser console:** Bunny's player logs "Failed to send tracking data (403)". It comes from Bunny's own statistics, and playing and saving progress work.

## 8. What was tested

| Check | Result |
|---|---|
| Type check, lint | No errors |
| Unit tests | 61 of 61 pass (33 are new) |
| Production build | Works. With the live settings it was last tried before the module pages were rebuilt. |
| End-to-end tests (sign up, locked lesson, admin gives access, device limit) | 5 of 5 pass |
| 60 page views, at 1440, 1024 and 390px wide | No sideways scrolling, no errors from our code |
| Colour check of those pages, pixel by pixel | Only the video and Bunny's play button have colour |
| The module pages in a real browser: making a module, pictures, texts, order, publishing, hiding, moving, deleting, no connection, two tabs, what a student can't open | 83 steps, all pass |
| The other pages in a real browser: access, announcements, notes, search, passwords, locked lessons, the player | 30 steps, all pass |
| Real uploads to Bunny: two at once, pause, cancel, tab closed and continued, replace, remove, delete | 25 steps, all pass. The short clips were ready after 13 to 21 seconds, and all of them were removed again. |
| White text on the module's picture, with a pure white picture | Contrast of at least 4.9:1 (4.5:1 is the usual minimum) |

**Not tested:** paying (Razorpay isn't connected), Safari and Firefox, a real phone, dragging with a finger, screen readers, and very large video files.

To try the production build here without sending emails or error reports, run `NEXT_PUBLIC_SENTRY_DSN= npm run build`, then `RESEND_API_KEY= npx next start`.

## 9. Where things are in the code

| What | Where |
|---|---|
| Colours | `app/theme-mono.css` |
| Buttons, fields, cards, dialogs, icons | `components/kit/` |
| Menu, top bar, search, bell, profile | `components/app/` |
| Admin parts | `components/admin/` |
| The module pages: cards, and the editor for modules and sub modules | `components/admin/ModuleGallery.tsx`, `components/admin/editor/` |
| What they do on the server | `app/(admin)/admin/content/actions.ts` |
| Saving by itself | `lib/autosave.ts` |
| Rules: what goes live, the numbers students see, what needs attention | `lib/lesson-state.ts` |
| Making pictures small before they're sent | `lib/picture-file.ts` |
| Course parts and player | `components/learn/` |
| Numbers for the admin pages | `lib/admin.ts`, `lib/subscribers.ts` |
| Uploads that survive page changes, and replacing videos | `lib/uploads.ts`, `lib/videos.ts` |
| Demo database | `scripts/demo.sh`, `scripts/seed-demo.ts` |

In the code a sub module is called a **lesson**, as on the student's side.

**Database changes**

| Migration | Adds | Local | Live database |
|---|---|---|---|
| `0006` | "What you'll learn" and module pictures | Done | Done |
| `0007` | "About this module", "Before you start", "Who it's for", and pictures for sub modules. It also copies the texts that were fixed in the code, so nothing is lost. | Done | **Open** |
| `0008` | A place for a new video to wait while the old one stays | Done | **Open** |

`0007` and `0008` must run on the live database **before** this version goes live (`launch-checklist.md`, step 2). The version that's live now keeps working with them.

**No new packages** were added.

## 10. Decisions and known limits

- **The orange play button** is a Bunny setting, and the site can't change it. In Bunny: your Stream library → Player → set the main colour to white.
- **Pro and Mentorship open the same lessons**, because the pricing page says Pro has all 6 modules. Mentorship adds the calls. To make a module Mentorship-only, change "Who can watch" on the module, and the pricing text.
- **Pictures are kept in the database**, made small first. Fine for a course this size, and no extra service to pay for.
- **Pictures are JPG, PNG or WebP** and are cropped to a wide shape around the middle. You can't choose another part yet, so pick a wide picture without text.
- **Students see pictures in black and white.** The picture inside the video player, before it starts, keeps its colours.
- **Uploads stop when the tab is closed.** Choosing the same file again continues where it stopped.
- **Prices** can't be changed in the admin. They're fixed in Razorpay plans.
