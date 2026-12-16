/* =========================================================
   Brain Quest — the 13 games
   Each game exposes: id, name, emoji, color, rounds, blurb
   and round(host, roundNumber)
   ========================================================= */

/* ---------------- shared bits ---------------- */
const WORDS = [
  { w: 'TIGER', e: '🐯' }, { w: 'PLANET', e: '🪐' }, { w: 'ROCKET', e: '🚀' },
  { w: 'GIRAFFE', e: '🦒' }, { w: 'PUZZLE', e: '🧩' }, { w: 'DRAGON', e: '🐲' },
  { w: 'CASTLE', e: '🏰' }, { w: 'ORANGE', e: '🍊' }, { w: 'PENCIL', e: '✏️' },
  { w: 'GUITAR', e: '🎸' }, { w: 'RAINBOW', e: '🌈' }, { w: 'DOLPHIN', e: '🐬' },
  { w: 'VOLCANO', e: '🌋' }, { w: 'PENGUIN', e: '🐧' }, { w: 'BICYCLE', e: '🚲' },
  { w: 'MONKEY', e: '🐒' }, { w: 'FLOWER', e: '🌸' }, { w: 'CACTUS', e: '🌵' },
  { w: 'SUMMER', e: '🏖️' }, { w: 'WINTER', e: '❄️' }
];

const ODD_PAIRS = [
  ['🍎', '🍏'], ['🐻', '🐨'], ['🐸', '🐢'], ['🍋', '🍊'],
  ['⚽', '🏀'], ['🌻', '🌼'], ['🐟', '🐠'], ['🚗', '🚙'],
  ['🐶', '🐺'], ['🎈', '🎁'], ['🐝', '🦋'], ['⭐', '🌟'],
  ['🍩', '🍪'], ['🐷', '🐮'], ['🍕', '🥧'], ['🧢', '👒']
];

const SHAPES = ['⭐', '❤️', '🔵', '🟩', '🔺', '🟣', '🟡', '🟠'];

const PATTERN_SETS = [
  ['🔴', '🔵', '🟡'],
  ['🍎', '🍌', '🍇'],
  ['⭐', '🌙', '☀️'],
  ['🐶', '🐱', '🐭'],
  ['🔺', '🟦', '🟢'],
  ['🎈', '🎁', '🎂'],
  ['⚽', '🏀', '🎾'],
  ['🌸', '🌻', '🍀']
];

const LOGIC_KINDS = [
  { cmp: 'is taller than', qHigh: 'Who is the TALLEST?', qLow: 'Who is the SHORTEST?' },
  { cmp: 'is older than', qHigh: 'Who is the OLDEST?', qLow: 'Who is the YOUNGEST?' },
  { cmp: 'is faster than', qHigh: 'Who is the FASTEST?', qLow: 'Who is the SLOWEST?' },
  { cmp: 'is heavier than', qHigh: 'Who is the HEAVIEST?', qLow: 'Who is the LIGHTEST?' },
  { cmp: 'is in front of', qHigh: 'Who is FIRST in line?', qLow: 'Who is LAST in line?' },
  { cmp: 'has more points than', qHigh: 'Who has the MOST points?', qLow: 'Who has the FEWEST points?' }
];

const KID_NAMES = ['Mia', 'Leo', 'Zoe', 'Kai', 'Ava', 'Noah', 'Ivy', 'Sam', 'Ruby', 'Finn', 'Luna', 'Max'];

/* analog clock drawing */
function clockFace(h, m) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 200 200');
  svg.setAttribute('class', 'clockface');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'analog clock');

  const add = (tag, attrs) => {
    const node = document.createElementNS(NS, tag);
    for (const k in attrs) node.setAttribute(k, attrs[k]);
    svg.appendChild(node);
    return node;
  };

  add('circle', { cx: 100, cy: 100, r: 94, fill: '#ffffff', stroke: '#e6dcff', 'stroke-width': 8 });
  for (let i = 0; i < 12; i++) {
    const long = i % 3 === 0;
    add('line', {
      x1: 100, y1: long ? 16 : 20, x2: 100, y2: 28,
      stroke: long ? '#c4b5fd' : '#ddd3f7',
      'stroke-width': long ? 6 : 3,
      'stroke-linecap': 'round',
      transform: 'rotate(' + i * 30 + ' 100 100)'
    });
  }
  [[12, 100, 48], [3, 158, 108], [6, 100, 172], [9, 42, 108]].forEach(([n, x, y]) => {
    const t = add('text', { x, y, 'text-anchor': 'middle', 'font-size': 23 });
    t.textContent = n;
  });

  const hourAngle = (h % 12) * 30 + m * 0.5;
  const minAngle = m * 6;
  add('line', {
    x1: 100, y1: 100, x2: 100, y2: 58, stroke: '#4c1d95',
    'stroke-width': 10, 'stroke-linecap': 'round',
    transform: 'rotate(' + hourAngle + ' 100 100)'
  });
  add('line', {
    x1: 100, y1: 100, x2: 100, y2: 34, stroke: '#7c3aed',
    'stroke-width': 6, 'stroke-linecap': 'round',
    transform: 'rotate(' + minAngle + ' 100 100)'
  });
  add('circle', { cx: 100, cy: 100, r: 7, fill: '#ec4899' });
  return svg;
}
function timeLabel(h, m) {
  const hh = ((h % 12) + 12) % 12 || 12;
  return hh + ':' + String(m).padStart(2, '0');
}

/* =========================================================
   THE GAMES
   ========================================================= */
const GAMES = [

  /* 1 ---------------------------------------------------- */
  {
    id: 'numbertrain', name: 'Number Train', emoji: '🚂', color: '#6366f1', rounds: 8,
    blurb: 'Spot the pattern and find the next number.',
    round(host, r) {
      const kind = r <= 2 ? 'add' : r <= 4 ? 'sub' : r <= 6 ? 'double' : 'stepup';
      let terms = [];
      let answer = 0;

      if (kind === 'add') {
        const s = randInt(1, 12), d = randInt(2, 6);
        terms = [s, s + d, s + 2 * d, s + 3 * d];
        answer = s + 4 * d;
      } else if (kind === 'sub') {
        const d = randInt(2, 6);
        const s = randInt(4 * d + 4, 4 * d + 34);
        terms = [s, s - d, s - 2 * d, s - 3 * d];
        answer = s - 4 * d;
      } else if (kind === 'double') {
        const s = randInt(1, 5);
        terms = [s, s * 2, s * 4, s * 8];
        answer = s * 16;
      } else {
        const s = randInt(1, 6), d = randInt(1, 3);
        terms = [s, s + d, s + d + (d + 1), s + d + (d + 1) + (d + 2)];
        answer = s + d + (d + 1) + (d + 2) + (d + 3);
      }

      ask(host, 'What number comes next?');
      const train = el('div', 'train');
      terms.forEach(n => train.appendChild(el('div', 'car', String(n))));
      train.appendChild(el('div', 'car q', '?'));
      host.appendChild(train);

      const opts = numberOptions(answer, () => answer + randInt(-6, 6));
      mcq(host, opts.options, opts.correct, 'grid4');
    }
  },

  /* 2 ---------------------------------------------------- */
  {
    id: 'memory', name: 'Memory Flash', emoji: '🧠', color: '#8b5cf6', rounds: 8,
    blurb: 'Watch the tiles light up, then tap them back.',
    round(host, r) {
      const size = r <= 2 ? 3 : 4;
      const total = size * size;
      const count = Math.min(total - 3, 3 + Math.floor(r / 2));
      const lit = new Set(shuffle([...Array(total).keys()]).slice(0, count));

      const msg = ask(host, '👀 Watch the tiles that light up…');
      const grid = el('div', 'memgrid');
      grid.style.setProperty('--cols', size);
      host.appendChild(grid);

      const cells = [...Array(total)].map(() => {
        const c = el('div', 'memcell');
        grid.appendChild(c);
        return c;
      });
      lit.forEach(i => cells[i].classList.add('lit'));

      let phase = 'show';
      later(() => {
        cells.forEach(c => c.classList.remove('lit'));
        phase = 'play';
        msg.innerHTML = 'Now tap the <b>' + count + '</b> tiles you saw!';
        let found = 0;
        cells.forEach((c, i) => {
          c.addEventListener('click', () => {
            if (phase !== 'play' || locked) return;
            if (lit.has(i)) {
              if (c.classList.contains('found')) return;
              c.classList.add('found', 'lit');
              found++;
              sfxTap();
              if (found === count) { phase = 'done'; judge(true); }
            } else {
              phase = 'done';
              c.classList.add('nope');
              lit.forEach(j => cells[j].classList.add('found', 'lit'));
              judge(false, 'You missed a few — watch them light up again! 👀');
            }
          });
        });
      }, 1300 + count * 130);
    }
  },

  /* 3 ---------------------------------------------------- */
  {
    id: 'oddone', name: 'Odd One Out', emoji: '🔍', color: '#f59e0b', rounds: 8,
    blurb: 'One picture is not like the others. Find it fast!',
    round(host, r) {
      const pair = pick(ODD_PAIRS);
      const cols = r <= 2 ? 3 : r <= 5 ? 4 : 5;
      const total = r <= 2 ? 9 : cols * 4;
      const oddIndex = rnd(total);

      ask(host, 'Which one is <b>different</b>?');
      const grid = el('div', 'picturegrid');
      grid.style.setProperty('--cols', cols);
      for (let i = 0; i < total; i++) {
        const b = el('button', null, i === oddIndex ? pair[1] : pair[0]);
        b.addEventListener('click', () => {
          if (locked) return;
          if (i === oddIndex) {
            b.classList.add('picked-right');
            judge(true);
          } else {
            b.classList.add('picked-wrong');
            grid.children[oddIndex].classList.add('picked-right');
            judge(false, 'Close! The odd one is highlighted in green.');
          }
        });
        grid.appendChild(b);
      }
      host.appendChild(grid);
    }
  },

  /* 4 ---------------------------------------------------- */
  {
    id: 'math', name: 'Math Sprint', emoji: '⚡', color: '#22c55e', rounds: 8,
    blurb: 'Beat the timer with fast and clever maths.',
    round(host) {
      const op = pick(['+', '-', '×', '×']);
      let a, b, ans;
      if (op === '+') { a = randInt(6, 40); b = randInt(4, 30); ans = a + b; }
      else if (op === '-') { a = randInt(18, 70); b = randInt(3, 16); ans = a - b; }
      else { a = randInt(2, 9); b = randInt(2, 9); ans = a * b; }

      ask(host, '<span class="bigmath">' + a + ' ' + op + ' ' + b + ' = ?</span>');

      const bar = el('div', 'timerbar');
      const fill = el('span');
      bar.appendChild(fill);
      host.appendChild(bar);

      const opts = numberOptions(ans, () => ans + randInt(-8, 8));
      const wrap = mcq(host, opts.options, opts.correct, 'grid4');

      requestAnimationFrame(() => requestAnimationFrame(() => {
        fill.style.transition = 'width 10s linear';
        fill.style.width = '0%';
      }));

      later(() => {
        if (wrap.children[opts.correct]) wrap.children[opts.correct].classList.add('correct');
        judge(false, '⏰ Time! ' + a + ' ' + op + ' ' + b + ' = ' + ans);
      }, 10000);
    }
  },

  /* 5 ---------------------------------------------------- */
  {
    id: 'word', name: 'Word Scramble', emoji: '🔤', color: '#ec4899', rounds: 8,
    blurb: 'Unscramble the letters to build a real word.',
    round(host) {
      const item = pick(WORDS);
      const answer = item.w;
      let letters = shuffle(answer.split(''));
      if (letters.join('') === answer) letters = shuffle(letters);

      ask(host, item.e + '<br><span class="hint">Unscramble the word — ' + answer.length + ' letters</span>');

      const slots = el('div', 'slots');
      const pool = el('div', 'pool');
      const note = el('div', 'note', '');
      const btns = el('div', 'wordbtns');
      const undoBtn = el('button', 'ghost', '↩ Undo');
      const clearBtn = el('button', 'ghost', '🗑 Clear');
      btns.append(undoBtn, clearBtn);
      host.append(slots, pool, btns, note);

      const slotEls = answer.split('').map(() => {
        const s = el('div', 'slot');
        slots.appendChild(s);
        return s;
      });
      const chosen = [];

      function render() {
        slotEls.forEach((s, i) => {
          s.textContent = chosen[i] ? chosen[i].ch : '';
          s.classList.toggle('filled', !!chosen[i]);
        });
      }
      function takeBack(silent) {
        const last = chosen.pop();
        if (!last) return;
        last.tile.disabled = false;
        last.tile.classList.remove('used');
        render();
        if (!silent) sfxTap();
      }

      letters.forEach(ch => {
        const t = el('button', 'letter', ch);
        t.addEventListener('click', () => {
          if (locked || t.disabled || chosen.length >= answer.length) return;
          sfxTap();
          t.disabled = true;
          t.classList.add('used');
          chosen.push({ ch, tile: t });
          render();
          if (chosen.length === answer.length) later(check, 200);
        });
        pool.appendChild(t);
      });

      undoBtn.addEventListener('click', () => { if (!locked) takeBack(); });
      clearBtn.addEventListener('click', () => {
        if (locked) return;
        while (chosen.length) takeBack(true);
        sfxTap();
      });

      let attempts = 0;
      function check() {
        if (locked) return;
        const guess = chosen.map(c => c.ch).join('');
        if (guess === answer) { judge(true); return; }
        attempts++;
        if (attempts < 2) {
          slots.classList.add('shake');
          later(() => slots.classList.remove('shake'), 420);
          note.textContent = 'Almost! Try a different order.';
          sfxBad();
          while (chosen.length) takeBack(true);
        } else {
          slotEls.forEach((s, i) => {
            s.textContent = answer[i];
            s.classList.add('filled');
          });
          slots.classList.add('reveal');
          note.textContent = 'The word was ' + answer + '.';
          judge(false, 'The word was ' + answer + ' — nice try!');
        }
      }
    }
  },

  /* 6 ---------------------------------------------------- */
  {
    id: 'count', name: 'Shape Count', emoji: '🔢', color: '#0ea5e9', rounds: 8,
    blurb: 'Count one shape hidden among lots of others.',
    round(host, r) {
      const target = pick(SHAPES);
      const others = SHAPES.filter(s => s !== target);
      const total = r <= 2 ? 12 : r <= 5 ? 18 : 24;
      const answer = randInt(3, 7);

      const items = [];
      for (let i = 0; i < answer; i++) items.push(target);
      while (items.length < total) items.push(pick(others));

      ask(host, 'How many ' + target + ' can you count?');
      const grid = el('div', 'picturegrid');
      grid.style.setProperty('--cols', 6);
      shuffle(items).forEach(sym => {
        const c = el('div');
        c.style.cssText = 'display:grid;place-items:center;font-size:clamp(1.1rem,3.4vw,1.7rem);aspect-ratio:1/1';
        c.textContent = sym;
        grid.appendChild(c);
      });
      host.appendChild(grid);

      const opts = numberOptions(answer, () => answer + randInt(-4, 4));
      mcq(host, opts.options, opts.correct, 'grid4');
    }
  },

  /* 7 ---------------------------------------------------- */
  {
    id: 'clock', name: 'Clock Hunt', emoji: '⏰', color: '#14b8a6', rounds: 8,
    blurb: 'Read the hands and pick the matching time.',
    round(host, r) {
      const h = randInt(1, 12);
      const m = r <= 3 ? pick([0, 15, 30, 45]) : rnd(12) * 5;
      const correct = timeLabel(h, m);

      ask(host, 'What time does this clock show?');
      host.appendChild(clockFace(h, m));

      const labels = new Set([correct]);
      let guard = 0;
      while (labels.size < 4 && guard++ < 300) {
        const dh = pick([-3, -2, -1, 1, 2, 3]);
        const dm = pick([-30, -15, -5, 5, 15, 30, 45]);
        labels.add(timeLabel(h + dh, ((m + dm) % 60 + 60) % 60));
      }
      const options = shuffle([...labels]);
      mcq(host, options, options.indexOf(correct), 'grid4');
    }
  },

  /* 8 ---------------------------------------------------- */
  {
    id: 'robot', name: 'Robot Path', emoji: '🤖', color: '#3b82f6', rounds: 8,
    blurb: 'Pick the arrow code that walks the robot to the gem.',
    round(host) {
      const N = 5;
      const stepTo = (pos, mv) => {
        const d = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1] }[mv];
        return { r: pos.r + d[0], c: pos.c + d[1] };
      };
      const ARROW = { U: '⬆️', D: '⬇️', L: '⬅️', R: '➡️' };

      let start = { r: 0, c: 0 };
      let goal = { r: 4, c: 4 };
      let rocks = [];
      let path = [];

      for (let attempt = 0; attempt < 500; attempt++) {
        const s = { r: randInt(0, N - 1), c: randInt(0, N - 1) };
        const g = { r: randInt(0, N - 1), c: randInt(0, N - 1) };
        if (Math.abs(s.r - g.r) + Math.abs(s.c - g.c) < 3) continue;

        const moves = [];
        const dr = Math.sign(g.r - s.r), dc = Math.sign(g.c - s.c);
        for (let i = 0; i < Math.abs(g.r - s.r); i++) moves.push(dr > 0 ? 'D' : 'U');
        for (let i = 0; i < Math.abs(g.c - s.c); i++) moves.push(dc > 0 ? 'R' : 'L');
        const candidate = shuffle(moves);

        let cur = { ...s };
        const used = new Set([cur.r + ',' + cur.c]);
        candidate.forEach(mv => { cur = stepTo(cur, mv); used.add(cur.r + ',' + cur.c); });

        const free = [];
        for (let rr = 0; rr < N; rr++) {
          for (let cc = 0; cc < N; cc++) {
            if (!used.has(rr + ',' + cc)) free.push({ r: rr, c: cc });
          }
        }
        if (free.length < 5) continue;

        start = s;
        goal = g;
        rocks = shuffle(free).slice(0, randInt(2, 4));
        path = candidate;
        break;
      }

      const inGrid = p => p.r >= 0 && p.r < N && p.c >= 0 && p.c < N;
      const isRock = p => rocks.some(k => k.r === p.r && k.c === p.c);
      const resultOf = moves => {
        let cur = { ...start };
        for (const mv of moves) {
          cur = stepTo(cur, mv);
          if (!inGrid(cur)) return 'out';
          if (isRock(cur)) return 'rock';
          if (cur.r === goal.r && cur.c === goal.c) return 'goal';
        }
        return 'end';
      };

      const distracts = [];
      const seen = new Set([path.join('')]);
      let guard = 0;
      while (distracts.length < 3 && guard++ < 800) {
        const m = [...path];
        const i = rnd(m.length);
        m[i] = pick(['U', 'D', 'L', 'R'].filter(d => d !== m[i]));
        const key = m.join('');
        if (seen.has(key) || resultOf(m) === 'goal') continue;
        seen.add(key);
        distracts.push(m);
      }

      /* board */
      const grid = el('div', 'pgrid');
      for (let rr = 0; rr < N; rr++) {
        for (let cc = 0; cc < N; cc++) {
          const cell = el('div', 'pcell');
          const p = { r: rr, c: cc };
          if (rr === start.r && cc === start.c) { cell.classList.add('start'); cell.textContent = '🤖'; }
          else if (rr === goal.r && cc === goal.c) { cell.classList.add('goal'); cell.textContent = '💎'; }
          else if (isRock(p)) { cell.classList.add('rock'); cell.textContent = '🪨'; }
          grid.appendChild(cell);
        }
      }

      ask(host, 'Which arrow code walks the robot to the 💎?');
      host.appendChild(grid);

      const all = shuffle([{ m: path, ok: true }, ...distracts.map(m => ({ m, ok: false }))]);
      const options = all.map(o =>
        '<span class="arrows">' + o.m.map(x => ARROW[x]).join('') + '</span>'
      );
      mcq(host, options, all.findIndex(o => o.ok), 'wide');
    }
  },

  /* 9 ---------------------------------------------------- */
  {
    id: 'logic', name: 'Logic Detective', emoji: '🕵️', color: '#a855f7', rounds: 8,
    blurb: 'Read the clues and work out the answer.',
    round(host) {
      const kind = pick(LOGIC_KINDS);
      const names = shuffle(KID_NAMES).slice(0, 4);
      const asksHigh = Math.random() < 0.55;
      const question = asksHigh ? kind.qHigh : kind.qLow;
      const answerName = asksHigh ? names[0] : names[names.length - 1];

      const clueHTML = names.slice(0, -1)
        .map((n, i) => '• ' + n + ' ' + kind.cmp + ' ' + names[i + 1])
        .join('<br>');

      ask(host, clueHTML);
      ask(host, question);

      const options = shuffle(names);
      mcq(host, options, options.indexOf(answerName), 'grid4');
    }
  },

  /* 10 --------------------------------------------------- */
  {
    id: 'pattern', name: 'What Comes Next', emoji: '🎨', color: '#f97316', rounds: 8,
    blurb: 'Follow the repeating pattern and pick the next picture.',
    round(host, r) {
      const set = pick(PATTERN_SETS);
      const period = r <= 2 ? 2 : r <= 5 ? 3 : pick([3, 4]);
      const cycle = shuffle(set).slice(0, period);
      const p = cycle.length;
      const shownCount = 8;
      const nextSym = cycle[shownCount % p];

      ask(host, 'What comes next in the pattern?');
      const row = el('div', 'train');
      for (let i = 0; i < shownCount; i++) {
        const car = el('div', 'car', cycle[i % p]);
        car.style.fontSize = '1.7rem';
        row.appendChild(car);
      }
      const q = el('div', 'car q', '?');
      q.style.fontSize = '1.7rem';
      row.appendChild(q);
      host.appendChild(row);

      const pool = ['🍎', '🌙', '🚀', '🎈', '🐸', '⭐', '🍇', '🔷', ...set];
      const answers = new Set([nextSym]);
      let guard = 0;
      while (answers.size < 4 && guard++ < 200) answers.add(pick(pool));
      const options = shuffle([...answers]);
      mcq(host, options, options.indexOf(nextSym), 'grid4');
    }
  },

  /* 11 --------------------------------------------------- */
  {
    id: 'mirror', name: 'Mirror Match', emoji: '🪞', color: '#e879f9', rounds: 8,
    blurb: 'Find the mirror image of the pattern.',
    round(host) {
      const flipH = a => [2, 1, 0, 5, 4, 3, 8, 7, 6].map(i => a[i]);
      const flipV = a => [6, 7, 8, 3, 4, 5, 0, 1, 2].map(i => a[i]);
      const rot180 = a => [...a].reverse();
      const key = a => a.join('');

      let base = [];
      let correct = [];
      let guard = 0;
      do {
        base = Array.from({ length: 9 }, () => (Math.random() < 0.45 ? 1 : 0));
        correct = flipH(base);
        guard++;
      } while (
        guard < 300 &&
        (key(correct) === key(base) ||
          base.filter(Boolean).length < 3 ||
          base.filter(Boolean).length > 5)
      );

      const dotGrid = pattern => {
        const g = el('div', 'dotgrid');
        pattern.forEach(on => g.appendChild(el('div', on ? 'dot on' : 'dot')));
        return g;
      };

      ask(host, 'Which one is the <b>mirror image</b>? 🪞');
      const given = el('div', 'mirroroption');
      given.appendChild(dotGrid(base));
      host.appendChild(given);

      const candidates = [correct, flipV(base), rot180(base), flipV(rot180(base)), shuffle(base)];
      const picked = [correct];
      const usedKeys = new Set([key(correct)]);
      candidates.forEach(c => {
        if (picked.length >= 4) return;
        if (usedKeys.has(key(c))) return;
        usedKeys.add(key(c));
        picked.push(c);
      });
      let pad = 0;
      while (picked.length < 4 && pad++ < 200) {
        const rndPattern = shuffle(base);
        if (!usedKeys.has(key(rndPattern))) {
          usedKeys.add(key(rndPattern));
          picked.push(rndPattern);
        }
      }

      const order = shuffle(picked);
      const nodeOptions = order.map(p => {
        const wrap = el('div', 'mirroroption');
        wrap.appendChild(dotGrid(p));
        return wrap;
      });
      mcq(host, nodeOptions, order.findIndex(p => key(p) === key(correct)));
    }
  },

  /* 12 --------------------------------------------------- */
  {
    id: 'sort', name: 'Speed Sort', emoji: '🚦', color: '#ef4444', rounds: 3,
    blurb: 'Tap the numbers in order — 1 to 9 — as fast as you can.',
    round(host) {
      const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      let next = 1;
      let slips = 0;
      const t0 = Date.now();

      ask(host, 'Tap the numbers <b>1 → 9</b> in order. Ready, set, go!');
      const grid = el('div', 'sortgrid');
      const info = el('div', 'note', 'Next: 1');
      host.append(grid, info);

      nums.forEach(n => {
        const b = el('button', 'numcell', String(n));
        b.addEventListener('click', () => {
          if (locked) return;
          if (n === next) {
            b.classList.add('done');
            b.disabled = true;
            next++;
            sfxTap();
            if (next > 9) {
              const secs = ((Date.now() - t0) / 1000).toFixed(1);
              info.textContent = 'Finished in ' + secs + 's' + (slips === 0 ? ' — perfect! 🌟' : ' (' + slips + ' slip' + (slips > 1 ? 's' : '') + ')');
              judge(true);
            } else {
              info.textContent = 'Next: ' + next;
            }
          } else {
            slips++;
            b.classList.add('bad');
            later(() => b.classList.remove('bad'), 320);
            sfxBad();
          }
        });
        grid.appendChild(b);
      });
    }
  },

  /* 13 --------------------------------------------------- */
  {
    id: 'blocks', name: 'Pattern Blocks', emoji: '🧱', color: '#84cc16', rounds: 8,
    blurb: 'Use rows and columns to count big groups fast.',
    round(host) {
      const sym = pick(['🍎', '🍪', '⭐', '🐟', '🎈', '🍓']);
      const rows = randInt(2, 4);
      const cols = randInt(2, 5);
      const answer = rows * cols;

      ask(host, 'How many ' + sym + ' are in this grid?<br><span class="hint">' + rows + ' rows of ' + cols + '</span>');
      const g = el('div', 'blocks');
      g.style.gridTemplateColumns = 'repeat(' + cols + ', 1fr)';
      for (let i = 0; i < answer; i++) g.appendChild(el('span', 'block', sym));
      host.appendChild(g);

      const opts = numberOptions(answer, () => answer + randInt(-6, 6));
      mcq(host, opts.options, opts.correct, 'grid4');
    }
  }
];
