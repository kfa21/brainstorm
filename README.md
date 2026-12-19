# Brain Storm

**Live site:** https://kfa21.github.io/brainstorm/ — kids games, the Kids IQ Test (Brain Storm Junior) and the Adult 18+ IQ Test (Brain Storm Pro).

**Direct adult test link:** https://kfa21.github.io/brainstorm/iq.html?mode=adult

Brain Storm is a small business project for individual kids and schools, owned by
Farhan Kazi. It is a plain static web site with Supabase for accounts and scores.
There is no build step and no server of our own.

## Plan: 7-day trial, free plan, USD 9 unlock

The rules live in one small file, `plan.js`. The database copy lives in
`sql/plan-and-admin.sql`.

- **Trial:** every new account gets full access for the first 7 days from sign-up.
  Existing accounts use their `created_at` as the start.
- **Free plan after the trial:** all 13 kids games, daily check-in points and
  streak. The Kids IQ test is a short 10-question test with no topic report, at
  most 1 test per day. The Pro adult test is locked. Results history shows only
  the last 3 results. No printable report.
- **Unlocked (USD 9 once per account, forever):** full 25-question Brain Storm
  Junior test with topic results, full Brain Storm Pro adult test, full results
  history, printable progress report and certificate, all future question packs.

The home page and the IQ page show a plan banner: days left in the trial, or the
free plan with an Unlock button, or "Unlocked". The Unlock button sits behind a
parent check (a small arithmetic question). Checkout is not connected yet: the
panel says the unlock costs USD 9 once, checkout is coming soon, and gives a
contact note. To switch to a real checkout later, change `CHECKOUT` in
`plan-ui.js` to mode `link` and add the URL.

Server-side guards: `my_plan()` returns `plan`, `trial_ends_at` and
`unlocked_at`. A trigger on `results` blocks Pro adult results and over-limit
free tests (more than 1 per server day or total not 10) and clears topic results
for free tests. A trigger on `profiles` stops a kid from changing `unlocked_at`,
`is_admin` or `created_at`.

## Legal pages and sign-up

`privacy.html` and `terms.html` are linked in the footer of every page and on
the sign-up form. Privacy: username, password (stored hashed by Supabase) and
display name only; no child email or birthday; no ads to children; data is
stored in Supabase; a parent can ask for deletion; the site is a tool for
practice and fun. Terms: trial and free plan limits, USD 9 one-time unlock, IQ
score is an estimate for fun and not a clinical test, no warranty, and support
is "contact the site owner".

## Classroom plan

The classroom plan for tuition centres and schools lives in `classroom.html`,
`class.html` and `docs/classroom-offer.md` / `docs/classroom-email.md`. All
database changes are in ONE file: `sql/classroom.sql`.

- `profiles.role` is `kid`, `teacher` or `centre` (default `kid`). Only an
  admin can change a role. Existing accounts stay `kid`; admin accounts keep
  `is_admin`.
- `profiles.centre_until` is the licence end time (null = no licence). Only an
  admin can change it. No price is stored in the database.
- A teacher or centre account lands on `class.html` when signed in and does not
  play the kids games or tests.
- A teacher makes classes with a short code like `BS-4K7Q`. Kids join from the
  Account page "My class" box with the code. A kid is in at most one class and
  can leave. A teacher can remove a kid. A class holds up to 30 kids.
- A teacher without a licence sees at most 3 kids (trial). With an active
  licence all 30 kids show and the class gets unlocked features: full
  25-question Brain Storm Junior test, full history, printable reports.
- `admin.html` has a Licence section: change roles, mark a teacher or centre
  account licensed for 12 months, edit or end the licence, and see all classes
  with kid count and licence end date.
- All class functions are `security definer` and check the signed-in user is the
  teacher of that class or an admin. If `sql/classroom.sql` has not been run
  yet, the class page, Account "My class" box and Licence section show a clear
  message without breaking the other pages.

## Owner admin page

`admin.html` is a separate page for Farhan only. It is linked only from the
Account page for admin accounts, and every admin query is checked in the
database with `profiles.is_admin`. It shows summary tiles (total kids, unlocked
accounts, accounts in trial, trials ending in the next 3 days, check-ins today,
games or tests played today), a searchable kids table, tap-through results,
mark unlocked / undo unlock, delete with confirmation, and CSV export.

## PWA and offline games

`manifest.json` gives the name "Brain Storm" (short name "Brain Storm"),
standalone display, theme colour `#4C1D95`, background `#FAF7FF`, start URL and
real PNG icons (192 px, 512 px and a maskable icon). `sw.js` caches the app
shell and games so the site opens and the games work offline. It never caches
account, auth or results API responses. `pwa.js` registers the worker.

## How to open it

- Offline: open `index.html` in any modern browser (Chrome, Safari, Firefox,
  Edge). Double-click the file, or drag it into the browser window.
- Online: open the GitHub Pages link for this repository.

You can also serve the folder with any static file server, for example
`python3 -m http.server`, and open the address it prints.

## The 13 games

1. **Number Train** (`🚂`) — Spot the pattern and find the next number.
2. **Memory Flash** (`🧠`) — Watch the tiles light up, then tap them back.
3. **Odd One Out** (`🔍`) — One picture is not like the others.
4. **Math Sprint** (`⚡`) — Beat the timer with fast and simple maths.
5. **Word Scramble** (`🔤`) — Unscramble the letters to build a real word.
6. **Shape Count** (`🔢`) — Count one shape hidden among lots of others.
7. **Clock Hunt** (`⏰`) — Read the hands and pick the matching time.
8. **Robot Path** (`🤖`) — Pick the arrow code that walks the robot to the gem.
9. **Logic Detective** (`🕵️`) — Read the clues and work out the answer.
10. **What Comes Next** (`🎨`) — Follow the repeating pattern and pick the next picture.
11. **Mirror Match** (`🪞`) — Find the mirror image of the pattern.
12. **Speed Sort** (`🚦`) — Tap the numbers 1 to 9 in order, as fast as you can.
13. **Pattern Blocks** (`🧱`) — Use rows and columns to count big groups fast.

## Brain Storm Junior — Kids IQ Test (under 18)

Open `iq.html`, or tap the blue and yellow Brain Storm Junior banner on the home
page. The Kids section uses blue (#2563EB) as its main colour and yellow
(#FACC15) as its accent.

- Full test: 25 questions, 5 from each of 5 topics: Numbers & maths,
  Logic & patterns, Shapes & space, Words & language, Memory & observation.
  25 minutes for the whole test. Every test picks new questions and mixes the
  answer order, so two tests are never the same.
- Free plan short test: 10 questions, 2 from each of the 5 topics, 10 minutes,
  no topic report, at most 1 test per day.
- Most picture questions draw their own shapes with inline SVG. There are no
  image files.
- The result shows an IQ-style score on the usual scale (mean 100, standard
  deviation 15, so 15 right out of 25 = 100) with the raw score beside it, for
  example "IQ 100 (15/25)". Full access also shows a score for each topic and a
  kid-friendly band such as "Sharp Thinker". The IQ score is an estimate for fun
  and practice. It is not a clinical IQ test.
- Finished tests stay in the browser for guests. "My results" shows your best
  score and a history. Free plan shows only the last 3 results.
- A finished test while signed in also adds points to the kid's overall score
  (15 points plus up to 5 for a better IQ score).

## Brain Storm Pro — Adult IQ Test (18+)

The same IQ page has a second section for adults aged 18 and over. Tap
"Brain Storm Pro (18+)" on the top of `iq.html`, or use the purple and silver
Brain Storm Pro banner on the home page (`iq.html?mode=adult`). The Adult
section uses purple (#4C1D95) as its main colour and silver (#CBD5E1) as its
accent. The adult test is open in the trial and unlocked plans and locked on
the free plan.

- The adult test has the same format: 25 questions, 5 from each of the 5 topics,
  25 minutes. The questions come from a separate, harder bank of 75 questions in
  `adult-bank.js`.
- It uses the same IQ-style score, results, account and points as the kids test.
- Adult result bands use adult words: Exceptional Thinker, Strong Reasoner,
  Solid Reasoner, Developing Thinker and Getting Started.
- The age note says the test is for adults aged 18 and over. The score is an
  estimate for fun and practice. It is not a clinical IQ test.

## Kids home page

The home page `index.html` has a plan banner and a kids panel at the top. A
signed-in kid sees their name, their overall score, their points today, their
check-in streak and a big "Check in today" button. A guest sees the panel and an
invite to sign in to keep points. The 13 game cards and the IQ Test banner still
work as before.

- **Overall score** is one number that grows from all play. Every finished game
  adds 5 points plus 0 to 3 for the score (5 to 8). Every finished IQ test adds
  15 points plus 0 to 5 for the IQ score (15 to 20). Every daily check-in adds
  5 points. **Points today** shows the points earned since midnight on the
  device's date.
- **Daily check-in** gives 5 points once per calendar day, using the device
  date. The streak counts days in a row. If a day is missed, the next check-in
  starts a streak of 1. No points are lost.
- **Reminder**: "Remind me to play" asks the browser for notification
  permission and saves the choice and time (default 5 pm) on the device only.
  At that time, if the page is open and the kid has not checked in today, the
  browser shows a notification with the streak. It works for guests too. The
  reminder only fires while the site is open in the browser, and works best
  when the site is added to the home screen. No account data goes to any
  outside service.
- Points are stored in the Supabase table `point_events` (kid id, kind, points,
  day, created_at). A kid reads and adds only their own rows; an admin reads
  all. A database trigger sets the points for each kind and caps game and IQ
  rows per day (20 games and 10 IQ tests). A kid who edits the page can still
  call the API directly and add rows up to those caps, so the score is a fun
  score, not a locked one.

## Accounts

A kid makes an account on `iq.html` with a username, a password and a name. No
email is needed. The sign-in screen has two tabs: "Sign in" and "Make an
account". The sign-in box accepts a username or a recovery email.

The accounts run on Supabase (project `kqifndeycnohvjtcqixt`):

- Sign-up, sign-in, refresh, password change, password reset and Google sign-in
  use Supabase Auth over plain HTTPS calls, with the publishable key. There is
  no other server.
- A kid has no email, so the username is turned into a login address under the
  hood: `username@brainstorm.kids`, all lowercase. The page never shows this
  address and never sends mail to it. The kid only ever sees the username.
- A user can add an optional recovery email on the Account screen. For an
  adult, teacher or centre account it is their own email. For a kid account, it
  is a parent or guardian's email. To change it, the user must type the current
  password first. The page checks that password with the email address from the
  server, not from the saved browser session. Supabase sends one confirmation
  link. After the user confirms it, sign-in uses that email address instead of
  the username. That email also enables password reset and Google sign-in.
- `recover.html` handles "Forgot password?" and the Google return. It asks for
  the email and calls Supabase `POST /auth/v1/recover`. The email link returns
  to `recover.html` with a recovery token, where the user sets a new password.
- "Continue with Google" starts Supabase OAuth. When the Google email is the
  same as the confirmed recovery email, Supabase links it to the existing
  account. A new Google user gets a generated username from the profile trigger.
- Supabase Dashboard setup is needed once (not SQL):
  1. Run `sql/account-recovery.sql` so Google sign-ups get a profile.
  2. Auth > Providers > Email: turn OFF **Secure email change**. Existing
     username-only accounts have no real inbox, so they cannot confirm the old
     address. Keep Confirm email on.
  3. Auth > Providers > Google: enable Google with your Google OAuth client ID
     and secret. Add `https://kqifndeycnohvjtcqixt.supabase.co/auth/v1/callback`
     as an authorized redirect URI in Google Cloud.
  4. Auth > URL Configuration: add
     `https://kfa21.github.io/brainstorm/recover.html` (and the local URL while
     testing) to the redirect URLs.
  5. Auth > SMTP: set your own mail server for reliable reset emails.
- A database trigger (`handle_new_user`) makes the `profiles` row at sign-up,
  from the user metadata keys `username` and `display_name`. The page never
  writes to `profiles`.
- Row rules on `results` let a kid read and add only their own rows, so a kid
  cannot see another kid's scores.

Data kept per test in `results`:

| Field | Meaning |
| --- | --- |
| `score`, `total` | Right answers, out of 25 (or out of 10 for the free short test). |
| `iq_score` | IQ-style score: mean 100, standard deviation 15. 15/25 = 100. |
| `taken_at` | When the test was finished. An imported old result keeps its own date. |
| `seconds` | Time taken. |
| `band` | Words for the result, for example "Sharp Thinker". |
| `topics` | Right answers for each topic: `{ numbers, logic, shapes, words, memory }`. Empty for free short tests. |
| `mode` | `kid` for Brain Storm Junior, `adult` for Brain Storm Pro. |
| `created_at` | Server insert time, used for the free plan daily limit. |

Points are kept per event in `point_events`:

| Field | Meaning |
| --- | --- |
| `user_id` | The kid's profile id. |
| `kind` | `game`, `iq` or `checkin`. |
| `points` | Points for the event. The trigger sets 5 for a check-in, 5 to 8 for a game and 15 to 20 for an IQ test. |
| `day` | The device date of the event, as a date. |
| `created_at` | When the row was made. |

Other account rules:

- On the Account screen a kid can change their name, their password and their
  recovery email while signed in. To change the password or the recovery email,
  the user must type the current password first. The page checks it with the
  email address from the server, so a stolen session cannot set a new password
  or change the email. The username stays the same.
- A forgotten password can be reset by email on `recover.html`. The account must
  have a recovery email first. A user with no email can still sign in with the
  username and password, then add one in Account. Paid accounts should add one
  so they do not lose access.
- Only an account with `profiles.is_admin` true can see the owner admin page and
  call its functions. `admin_delete_kid` deletes the auth user, and with it the
  profile, results and points.
- The browser keeps the username and a session token, so a kid stays signed in
  and types only the password next time. A password is never kept in the browser.
- A result made with no internet is kept on the device and sent to the account
  the next time the page opens online.
- The button "Save my old results to my account" moves results from before the
  accounts piece into the account one time, with their original dates.

## Contact page

`contact.html` lets a visitor send a message to the site owner for account help,
an unlock or payment question, a classroom quote, an account deletion request or
a problem report. There is no support email address yet, so messages are saved
in the Supabase table `contact_messages` (see `sql/contact.sql`). Anyone can send
one message. Only an admin can read or delete messages, on `admin.html` under
"Contact messages". A message can include an optional reply email. Do not ask a
child for their own email.

Run `sql/contact.sql` in Supabase once before the Contact page can send messages.
Without it, the page shows a clear "not ready" message. Anyone can send a
message, so the owner should check for spam and delete junk messages.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The home page, and the play and results screens of the games. |
| `styles.css` | All the styling. |
| `app.js` | The game engine: scoring, XP, ranks and saving. |
| `games.js` | The 13 games. |
| `iq.html` | The IQ test page. |
| `recover.html` | Forgot password, reset password and Google sign-in return page. |
| `recover.js` | Logic for `recover.html`. |
| `iq.css` | Styling for the IQ test page. |
| `iq-core.js` | IQ test logic: dealing questions (25 or 10), scoring, result bands. |
| `iq-bank.js` | The question bank and the inline SVG pictures. |
| `adult-bank.js` | The adult (18+) question bank and adult result bands. |
| `iq.js` | IQ test page: name, timer, answers, results, history, account, plan locks and print report. |
| `iq-scale.js` | IQ-style score on the standard scale (mean 100, standard deviation 15). |
| `points.js` | Point rules for games, IQ tests and check-ins, and the streak helper. |
| `plan.js` | Plan rules in one place: 7-day trial, free limits, USD 9 unlock. Also runs in Node tests. |
| `plan-ui.js` | Plan banner, parent gate and unlock panel for the home and IQ pages. |
| `plan.css` | Styles for the plan banner, parent gate, print report and certificate. |
| `kids.js` | Kids panel on the home page: overall score, check-in and reminder. |
| `kids.css` | Styling for the kids panel. |
| `account.js` | Accounts: sign up, sign in, password change, results, plan calls and admin calls. |
| `admin.html` | Separate owner admin page, linked only from the Account page for admins. |
| `admin.js` | Owner admin page logic: tiles, kids table, search, results, unlock, delete, CSV, roles and licences. |
| `admin.css` | Styles for the owner admin page. |
| `classroom.html` | Plain-English classroom plan page for centres and schools. |
| `classroom.css` | Styles for the classroom plan page. |
| `class.html` | Teacher/centre class page: class code, tiles, kids list, results and CSV. |
| `class.js` | Teacher/centre class page logic. |
| `class.css` | Styles for the class page. |
| `docs/classroom-offer.md` | One-page classroom offer sheet for centres. |
| `docs/classroom-email.md` | Short classroom email for centres and schools. |
| `contact.html` | Contact page: quick help and a message form for the site owner. |
| `contact.js` | Contact page logic: checks the form and sends the message. |
| `privacy.html` | Plain-English privacy notice. |
| `terms.html` | Plain-English terms of use. |
| `legal.css` | Styles for the legal and contact pages. |
| `manifest.json` | Web app manifest for the PWA. |
| `sw.js` | Service worker: caches the app shell and games, never account or results API responses. |
| `pwa.js` | Registers the service worker. |
| `icons/` | Real PNG icons: 192 px, 512 px and maskable 512 px. |
| `sql/iq-score-admin-list.sql` | One-time database change: `results.iq_score` column, backfill and the first admin functions. |
| `sql/points-checkin.sql` | One-time database change: `point_events` table, guard trigger, `my_points` and the admin list columns. |
| `sql/plan-and-admin.sql` | One-time database change for plans and the owner admin page: unlock column, guards, `my_plan`, admin summary, kids overview and unlock functions. Run this file in Supabase first. |
| `sql/classroom.sql` | One-time database change for the classroom plan: roles, `centre_until`, classes, class members, teacher/kid/admin class functions, licence functions and class-licensed plan rules. Run this file in Supabase before the classroom pages can work. |
| `sql/contact.sql` | One-time database change for the contact page: `contact_messages` table with send-only for visitors and read/delete for the owner admin. |
| `tools/iq-test.js` | A small Node script that checks the bank, scoring and plan rules. |

The keyboard keys `1` to `4` pick the first four answers. Run
`node tools/iq-test.js` to check the question bank, the scoring and the plan
rules.
