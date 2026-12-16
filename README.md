# Brain Storm

Brain Storm is a set of 13 small brain games for kids, made by Farhan Kazi for
his 9-year-old. It is a plain static web site: one HTML page, one style sheet
and two scripts. There is no build step and no server.

Each game gives XP for correct answers. XP moves the player up the brain ranks,
from Brain Rookie to IQ Legend. Best scores and XP are saved in the browser
storage on the device.

The site also has an IQ test page: `iq.html`. It is a timed test of 25 questions,
5 from each of 5 topics, drawn from a bank of more than 100 questions. It saves
results in the browser only. There is no account and no server yet.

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
- The result is a score out of 25, a score for each topic, and a kid-friendly
  band such as "Sharp Thinker". It is not a clinical IQ score.
- Finished tests stay in the browser. "My results" shows your best score and a
  short history.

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
| `iq.js` | IQ test page: name, timer, answers, results and history. |
| `tools/iq-test.js` | A small Node script that checks the bank and the scoring. |

The keyboard keys `1` to `4` pick the first four answers. Run
`node tools/iq-test.js` to check the question bank and the scoring.
