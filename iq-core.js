/* =========================================================
   Brain Storm IQ test — shared logic
   No DOM here, so the same code runs in the page and in tests.
   ========================================================= */

const IQ_CATS = [
  { id: 'numbers', name: 'Numbers & maths', emoji: '🔢', color: '#f59e0b' },
  { id: 'logic',   name: 'Logic & patterns', emoji: '🧩', color: '#7c3aed' },
  { id: 'shapes',  name: 'Shapes & space',   emoji: '🔷', color: '#0ea5e9' },
  { id: 'words',   name: 'Words & language', emoji: '🔤', color: '#ec4899' },
  { id: 'memory',  name: 'Memory & observation', emoji: '👀', color: '#14b8a6' }
];

const IQ_PER_CAT = 5;        // questions taken from each category
const IQ_PER_TEST = 25;      // 5 categories x 5 questions
const IQ_MINUTES = 25;       // whole-test countdown, in minutes
const IQ_SHORT_PER_CAT = 2;  // free-plan short test: 2 from each topic
const IQ_SHORT_TEST = 10;    // 5 categories x 2 questions
const IQ_SHORT_MINUTES = 10; // short-test countdown, in minutes

/* ---------- shuffle (Fisher-Yates) ---------- */
function iqShuffle(arr, rnd) {
  const r = rnd || Math.random;
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

/* ---------- deal one test ----------
   Takes perCat questions from every category (no repeats),
   shuffles the questions, and shuffles each answer list. */
function iqDealCount(bank, rnd, perCat) {
  const r = rnd || Math.random;
  const picked = [];
  IQ_CATS.forEach(cat => {
    const pool = bank.filter(q => q.cat === cat.id);
    if (pool.length < perCat) {
      throw new Error('Not enough questions in category ' + cat.id + ' (need ' + perCat + ', have ' + pool.length + ')');
    }
    picked.push.apply(picked, iqShuffle(pool, r).slice(0, perCat));
  });
  return iqShuffle(picked, r).map(q => ({
    id: q.id,
    cat: q.cat,
    q: q.q,
    fig: q.fig || null,
    options: iqShuffle(q.choices.map((html, i) => ({ html: html, right: i === q.answer })), r)
  }));
}

function iqDeal(bank, rnd) {
  return iqDealCount(bank, rnd, IQ_PER_CAT);
}

function iqDealShort(bank, rnd) {
  return iqDealCount(bank, rnd, IQ_SHORT_PER_CAT);
}

/* ---------- score a finished test ----------
   answers[i] is the chosen option index for question i, or null/undefined. */
function iqScore(dealt, answers) {
  const tally = {};
  IQ_CATS.forEach(c => { tally[c.id] = { id: c.id, name: c.name, emoji: c.emoji, color: c.color, got: 0, total: 0 }; });
  let score = 0;
  dealt.forEach((q, i) => {
    tally[q.cat].total++;
    const a = answers[i];
    if (a !== null && a !== undefined && q.options[a] && q.options[a].right) {
      score++;
      tally[q.cat].got++;
    }
  });
  return {
    score: score,
    total: dealt.length,
    byCat: IQ_CATS.map(c => tally[c.id])
  };
}

/* ---------- result bands (kid words, not a clinical score) ---------- */
function iqBand(score, total) {
  const ratio = total ? score / total : 0;
  if (ratio >= 0.92) return {
    key: 'champion', name: 'Brain Storm Champion', emoji: '🏆',
    msg: 'Wow! You solved almost everything. Your brain is on fire today.'
  };
  if (ratio >= 0.76) return {
    key: 'sharp', name: 'Sharp Thinker', emoji: '💡',
    msg: 'Great work! You think fast and you spot the tricks.'
  };
  if (ratio >= 0.56) return {
    key: 'solid', name: 'Solid Solver', emoji: '🧩',
    msg: 'Good job! You got more than half right. One more try will lift your score.'
  };
  if (ratio >= 0.36) return {
    key: 'growing', name: 'Growing Brain', emoji: '🌱',
    msg: 'Nice start! Every test makes your brain a little stronger.'
  };
  return {
    key: 'explorer', name: 'Brain Explorer', emoji: '🧭',
    msg: 'You finished the whole test. That is brave. Try again and watch your score grow.'
  };
}

/* ---------- time helpers ---------- */
function iqClockText(sec) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m + ':' + (r < 10 ? '0' : '') + r;
}
function iqTakenText(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m === 0) return r + 's';
  return m + 'm ' + (r < 10 ? '0' : '') + r + 's';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    IQ_CATS: IQ_CATS,
    IQ_PER_CAT: IQ_PER_CAT,
    IQ_PER_TEST: IQ_PER_TEST,
    IQ_MINUTES: IQ_MINUTES,
    IQ_SHORT_PER_CAT: IQ_SHORT_PER_CAT,
    IQ_SHORT_TEST: IQ_SHORT_TEST,
    IQ_SHORT_MINUTES: IQ_SHORT_MINUTES,
    iqShuffle: iqShuffle,
    iqDeal: iqDeal,
    iqDealShort: iqDealShort,
    iqScore: iqScore,
    iqBand: iqBand,
    iqClockText: iqClockText,
    iqTakenText: iqTakenText
  };
}
