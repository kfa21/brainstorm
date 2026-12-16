# Brain Storm

Brain Storm is a set of 13 small brain games for kids, made by Farhan Kazi for
his 9-year-old. It is a plain static web site: one HTML page, one style sheet
and two scripts. There is no build step and no server.

Each game gives XP for correct answers. XP moves the player up the brain ranks,
from Brain Rookie to IQ Legend. Best scores and XP are saved in the browser
storage on the device.

The site also has an IQ test page: `iq.html`. It is a timed test of 25 questions,
5 from each of 5 topics, drawn from a bank of more than 100 questions. A kid can
make an account with a username, a password and a name, and then the results
follow them to any device. A test can still be played without an account; those
results stay on that one device.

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

## The IQ test

Open `iq.html`, or tap the purple IQ Test banner on the home page.

- 25 questions, 5 from each of 5 topics: Numbers & maths, Logic & patterns,
  Shapes & space, Words & language, Memory & observation.
- 25 minutes for the whole test. Every test picks new questions and mixes the
  answer order, so two tests are never the same.
- Most picture questions draw their own shapes with inline SVG. There are no
  image files.
- The result shows an IQ-style score on the usual scale (mean 100, standard
  deviation 15, so 15 right out of 25 = 100) with the raw score beside it, for
  example "IQ 100 (15/25)". It also shows a score for each topic and a
  kid-friendly band such as "Sharp Thinker". The IQ score is an estimate for fun
  and practice. It is not a clinical IQ test.
- Finished tests stay in the browser. "My results" shows your best score and a
  short history.

## Accounts

A kid makes an account on `iq.html` with a username, a password and a name. No
email is needed. The sign-in screen has two tabs: "Sign in" and "Make an
account".

The accounts run on Supabase (project `kqifndeycnohvjtcqixt`):

- Sign-up, sign-in, refresh and password change use Supabase Auth over plain
  HTTPS calls, with the publishable key. There is no other server.
- A kid has no email, so the username is turned into a login address under the
  hood: `username@brainstorm.kids`, all lowercase. The page never shows this
  address and never sends mail to it. The kid only ever sees the username.
- A database trigger (`handle_new_user`) makes the `profiles` row at sign-up,
  from the user metadata keys `username` and `display_name`. The page never
  writes to `profiles`.
- Row rules on `results` let a kid read and add only their own rows, so a kid
  cannot see another kid's scores.

Data kept per test in `results`:

| Field | Meaning |
| --- | --- |
| `score`, `total` | Right answers, out of 25. |
| `iq_score` | IQ-style score: mean 100, standard deviation 15. 15/25 = 100. |
| `taken_at` | When the test was finished. An imported old result keeps its own date. |
| `seconds` | Time taken. |
| `band` | Words for the result, for example "Sharp Thinker". |
| `topics` | Right answers for each topic: `{ numbers, logic, shapes, words, memory }`. |

Other account rules:

- On the Account screen a kid can change their name and their password while
  signed in. The username stays the same.
- No password reset by email. If a password is lost, a grown-up deletes the
  account with the admin tools on the Account screen, and the kid signs up
  again with the same username.
- Only an account with `profiles.is_admin` true can delete a kid. The page calls
  `admin_delete_kid`, which deletes the auth user, and with it the profile and
  the results.
- An admin also sees a list of all kids on the Account screen: username, display
  name, tests taken, best IQ score and last test date. Tapping a kid shows that
  kid's results. The list comes from `admin_list_kids` and `admin_kid_results`,
  two functions that check `profiles.is_admin`. The row rules (RLS) do not
  change: a normal kid still reads only their own rows.
- The browser keeps the username and a session token, so a kid stays signed in
  and types only the password next time. A password is never kept in the browser.
- A result made with no internet is kept on the device and sent to the account
  the next time the page opens online.
- The button "Save my old results to my account" moves results from before the
  accounts piece into the account one time, with their original dates.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The home page, and the play and results screens of the games. |
| `styles.css` | All the styling. |
| `app.js` | The game engine: scoring, XP, ranks and saving. |
| `games.js` | The 13 games. |
| `iq.html` | The IQ test page. |
| `iq.css` | Styling for the IQ test page. |
| `iq-core.js` | IQ test logic: dealing questions, scoring, result bands. |
| `iq-bank.js` | The question bank and the inline SVG pictures. |
| `iq.js` | IQ test page: name, timer, answers, results, history and account screens. |
| `iq-scale.js` | IQ-style score on the standard scale (mean 100, standard deviation 15). |
| `account.js` | Accounts: sign up, sign in, password change, results, admin list and admin delete. |
| `sql/iq-score-admin-list.sql` | One-time database change: `results.iq_score` column, backfill and the two admin functions. |
| `account.css` | Styling for the sign-in and account screens. |
| `tools/iq-test.js` | A small Node script that checks the bank and the scoring. |

The keyboard keys `1` to `4` pick the first four answers. Run
`node tools/iq-test.js` to check the question bank and the scoring.
