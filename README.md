# Brain Storm

Brain Storm is a set of 13 small brain games for kids, made by Farhan Kazi for
his 9-year-old. It is a plain static web site: one HTML page, one style sheet
and two scripts. There is no build step and no server.

Each game gives XP for correct answers. XP moves the player up the brain ranks,
from Brain Rookie to IQ Legend. Best scores and XP are saved in the browser
storage on the device.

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

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page: home, play and results screens. |
| `styles.css` | All the styling. |
| `app.js` | The game engine: scoring, XP, ranks and saving. |
| `games.js` | The 13 games. |

The keyboard keys `1` to `4` pick the first four answers.
