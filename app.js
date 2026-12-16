/* =========================================================
   Brain Quest — core engine
   ========================================================= */

/* ---------------- tiny helpers ---------------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const rnd = n => Math.floor(Math.random() * n);
const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = arr => arr[rnd(arr.length)];
const shuffle = arr => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined && text !== null) n.textContent = text;
  return n;
}
function ask(host, html) {
  const p = el('p', 'ask');
  p.innerHTML = html;
  host.appendChild(p);
  return p;
}

/* ---------------- sound ---------------- */
let muted = localStorage.getItem('bq_muted') === '1';
let actx = null;
function tone(freq, dur = 0.12, type = 'sine', vol = 0.08) {
  if (muted) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = type;
    o.frequency.value = freq;
    o.connect(g);
    g.connect(actx.destination);
    const t = actx.currentTime;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t);
    o.stop(t + dur + 0.02);
  } catch (e) { /* audio is a bonus, never a blocker */ }
}
const sfxTap = () => tone(560, 0.05, 'triangle', 0.05);
const sfxGood = () => { tone(680, 0.1); setTimeout(() => tone(920, 0.14), 90); };
const sfxBad = () => tone(200, 0.2, 'square', 0.045);
const sfxWin = () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.18), i * 110));
function applyMute() {
  $('#muteBtn').textContent = muted ? '🔇' : '🔊';
}

/* ---------------- save data ---------------- */
const SAVE_KEY = 'brainquest_v1';
let save = { xp: 0, best: {}, plays: {} };
try {
  const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
  if (raw && typeof raw === 'object') {
    save.xp = Number(raw.xp) || 0;
    save.best = raw.best || {};
    save.plays = raw.plays || {};
  }
} catch (e) { /* fresh start */ }
function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
}

const RANKS = [
  { xp: 0, name: 'Brain Rookie', emoji: '🌱' },
  { xp: 120, name: 'Sharp Thinker', emoji: '💡' },
  { xp: 300, name: 'Puzzle Pro', emoji: '🧩' },
  { xp: 600, name: 'Logic Ninja', emoji: '🥷' },
  { xp: 1000, name: 'Brain Boss', emoji: '🧠' },
  { xp: 1600, name: 'IQ Legend', emoji: '👑' }
];
function rankInfo(xp) {
  let i = 0;
  RANKS.forEach((r, k) => { if (xp >= r.xp) i = k; });
  return { ...RANKS[i], next: RANKS[i + 1] || null };
}

/* ---------------- screens ---------------- */
function show(id) {
  ['home', 'play', 'results'].forEach(s => { $('#' + s).hidden = (s !== id); });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderHome() {
  const grid = $('#gameGrid');
  grid.innerHTML = '';
  GAMES.forEach(g => {
    const card = el('button', 'gcard');
    card.style.setProperty('--accent', g.color);
    const best = save.best[g.id];
    card.innerHTML =
      '<div class="gemoji">' + g.emoji + '</div>' +
      '<div class="gbody">' +
        '<div class="gname">' + g.name + '</div>' +
        '<div class="gblurb">' + g.blurb + '</div>' +
        '<div class="gfoot">' + (best ? '⭐ Best ' + best + '/' + g.rounds : 'Tap to play →') + '</div>' +
      '</div>';
    card.addEventListener('click', () => { sfxTap(); startGame(g.id); });
    grid.appendChild(card);
  });

  const info = rankInfo(save.xp);
  $('#xp').textContent = save.xp;
  $('#rankName').textContent = info.emoji + ' ' + info.name;
  const pct = info.next ? ((save.xp - info.xp) / (info.next.xp - info.xp)) * 100 : 100;
  $('#rankBar').style.width = Math.max(4, Math.min(100, pct)) + '%';
  $('#rankNext').textContent = info.next
    ? (info.next.xp - save.xp) + ' XP to ' + info.next.name
    : 'Top rank reached — you are an IQ Legend! 👑';
}

function goHome() {
  clearTimers();
  locked = true;
  current = null;
  renderHome();
  show('home');
}

/* ---------------- game loop ---------------- */
let current = null;
let round = 0;
let correctCount = 0;
let locked = true;
let timers = [];

function later(fn, ms) {
  const id = setTimeout(fn, ms);
  timers.push(id);
  return id;
}
function clearTimers() {
  timers.forEach(clearTimeout);
  timers = [];
}
const totalRounds = () => (current && current.rounds) || 8;

function setFeedback(text, state) {
  const f = $('#feedback');
  f.textContent = text || '';
  f.dataset.state = state || '';
}

function updateHud() {
  const total = totalRounds();
  $('#scoreLine').textContent = '✅ ' + correctCount + '/' + total;
  $('#roundLine').textContent = 'Round ' + Math.min(round, total) + ' of ' + total;
  $('#bar').style.width = Math.min(100, ((round - 1) / total) * 100) + '%';
}

function startGame(id) {
  current = GAMES.find(g => g.id === id);
  if (!current) return;
  round = 0;
  correctCount = 0;
  locked = true;
  clearTimers();
  $('#playTitle').textContent = current.emoji + ' ' + current.name;
  $('#stage').innerHTML = '';
  setFeedback('');
  show('play');
  nextRound();
}

function nextRound() {
  clearTimers();
  round++;
  if (round > totalRounds()) return endGame();
  locked = false;
  const stage = $('#stage');
  stage.innerHTML = '';
  setFeedback('');
  updateHud();
  current.round(stage, round);
}

function judge(ok, note) {
  if (locked) return;
  locked = true;
  clearTimers();
  if (ok) {
    correctCount++;
    sfxGood();
  } else {
    sfxBad();
  }
  setFeedback(
    ok
      ? pick(['Nice work! 🎉', 'Yes! ⭐', 'Brain power! 💪', 'Boom — correct ✅', 'Genius! 🌟'])
      : (note || 'Not this one — you get the next one! 💫'),
    ok ? 'good' : 'bad'
  );
  updateHud();
  later(nextRound, ok ? 950 : 1900);
}

function endGame() {
  clearTimers();
  locked = true;
  const total = totalRounds();
  const ratio = correctCount / total;
  const stars = ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : ratio >= 0.3 ? 1 : 0;
  const xpGain = correctCount * 10 + stars * 20;

  save.xp += xpGain;
  const prevBest = save.best[current.id] || 0;
  save.best[current.id] = Math.max(prevBest, correctCount);
  save.plays[current.id] = (save.plays[current.id] || 0) + 1;
  persist();

  if (stars > 0) sfxWin();

  const rankNow = rankInfo(save.xp);
  const messages = [
    'Every brain game makes you a little sharper. Try this one again and beat your score! 🌱',
    'Good start! You are already finding patterns. One more go? 💪',
    'Strong work! You are getting quick at this. 🚀',
    'Amazing! That is champion-level thinking. 🏆'
  ];

  $('#resEmoji').textContent = stars === 3 ? '🏆' : stars === 2 ? '🎉' : stars === 1 ? '👍' : '🌱';
  $('#resTitle').textContent = stars === 3 ? 'Perfect brain blast!' : 'Round complete!';
  $('#resStars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  $('#resMsg').textContent = messages[stars] + ' Your rank: ' + rankNow.emoji + ' ' + rankNow.name + '.';
  $('#resScore').textContent = correctCount + '/' + total;
  $('#resXp').textContent = '+' + xpGain;
  $('#resBest').textContent = save.best[current.id] + '/' + total;

  show('results');
}

/* ---------------- shared UI blocks ---------------- */

/* Multiple choice. options may be strings (HTML) or DOM nodes. */
function mcq(host, options, correctIdx, layoutClass) {
  const wrap = el('div', 'choices' + (layoutClass ? ' ' + layoutClass : ''));
  options.forEach((opt, i) => {
    const b = el('button', 'choice');
    if (typeof opt === 'string') b.innerHTML = opt;
    else b.appendChild(opt);
    b.addEventListener('click', () => {
      if (locked) return;
      if (i === correctIdx) {
        b.classList.add('correct');
        judge(true);
      } else {
        b.classList.add('wrong');
        if (wrap.children[correctIdx]) wrap.children[correctIdx].classList.add('correct');
        judge(false);
      }
    });
    wrap.appendChild(b);
  });
  host.appendChild(wrap);
  return wrap;
}

/* Build 4 unique numeric options that always include the answer. */
function numberOptions(answer, maker) {
  const set = new Set([answer]);
  let guard = 0;
  while (set.size < 4 && guard++ < 300) {
    const v = maker();
    if (Number.isFinite(v) && v > 0 && v !== answer) set.add(v);
  }
  const arr = shuffle([...set]);
  return { options: arr.map(String), correct: arr.indexOf(answer) };
}

/* ---------------- boot ---------------- */
function initApp() {
  applyMute();
  renderHome();
  $('#backBtn').addEventListener('click', goHome);
  $('#homeBtn').addEventListener('click', goHome);
  $('#againBtn').addEventListener('click', () => { if (current) startGame(current.id); });
  $('#muteBtn').addEventListener('click', () => {
    muted = !muted;
    localStorage.setItem('bq_muted', muted ? '1' : '0');
    applyMute();
    if (!muted) sfxTap();
  });
  // keyboard shortcut: 1-4 picks choices
  document.addEventListener('keydown', e => {
    if ($('#play').hidden || locked) return;
    const n = Number(e.key);
    if (n >= 1 && n <= 4) {
      const btns = $$('#stage .choices .choice');
      if (btns[n - 1]) btns[n - 1].click();
    }
  });
}

document.addEventListener('DOMContentLoaded', initApp);
