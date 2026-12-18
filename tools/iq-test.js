/* Test the IQ question bank and the scoring logic.
   Run: node tools/iq-test.js   (needs Node, no packages) */
'use strict';

const path = require('path');
const core = require(path.join(__dirname, '..', 'iq-core.js'));
const { IQ_BANK } = require(path.join(__dirname, '..', 'iq-bank.js'));
const { iqScale } = require(path.join(__dirname, '..', 'iq-scale.js'));
const POINTS = require(path.join(__dirname, '..', 'points.js'));
const PLAN = require(path.join(__dirname, '..', 'plan.js'));
const { IQ_ADULT_BANK, iqAdultBand } = require(path.join(__dirname, '..', 'adult-bank.js'));

let fails = 0;
function ok(cond, label) {
  if (!cond) { fails++; console.log('FAIL  ' + label); }
}
function eq(got, want, label) {
  if (got !== want) { fails++; console.log('FAIL  ' + label + ' (got ' + got + ', want ' + want + ')'); }
}

/* ---------- bank structure ---------- */
const total = IQ_BANK.length;
ok(total >= 100, 'bank has 100 or more questions (has ' + total + ')');

const byCat = {};
IQ_BANK.forEach(q => { byCat[q.cat] = (byCat[q.cat] || 0) + 1; });
eq(Object.keys(byCat).length, 5, 'bank has 5 categories');
core.IQ_CATS.forEach(c => {
  ok((byCat[c.id] || 0) >= 20, c.id + ' has 20 or more questions (has ' + (byCat[c.id] || 0) + ')');
});

const pictorial = IQ_BANK.filter(q => q.fig).length;
ok(pictorial >= 10, 'at least 10 pictorial questions (has ' + pictorial + ')');

IQ_BANK.forEach(q => {
  const label = q.q.slice(0, 45);
  ok(typeof q.q === 'string' && q.q.trim().length > 5, 'question text: ' + label);
  ok(q.q.trim().slice(-1) === '?', 'question ends with ?: ' + label);
  ok(core.IQ_CATS.some(c => c.id === q.cat), 'known category: ' + label);
  eq(q.choices.length, 4, 'four choices: ' + label);
  ok(q.answer >= 0 && q.answer < q.choices.length, 'answer index in range: ' + label);
  const right = q.choices[q.answer];
  ok(typeof right === 'string' && right.trim().length > 0, 'answer text is not empty: ' + label);
  let rightCount = 0;
  q.choices.forEach(c => { if (c === right) rightCount++; });
  eq(rightCount, 1, 'the correct choice appears once: ' + label);
  q.choices.forEach(c => {
    ok(typeof c === 'string' && c.trim().length > 0, 'no empty choice: ' + label);
    if (c !== right) ok(c !== right, 'distractor is different from the answer: ' + label);
  });
  if (q.fig) ok(q.fig.indexOf('<svg') === 0, 'picture is inline svg: ' + label);
});

/* no question text should be used twice, or a test can show the same wording twice */
const texts = new Set();
IQ_BANK.forEach(q => {
  ok(!texts.has(q.q), 'question text is unique: ' + q.q.slice(0, 50));
  texts.add(q.q);
});

/* ---------- deal ---------- */
function testDeal(seedRng) {
  const dealt = core.iqDeal(IQ_BANK, seedRng);
  eq(dealt.length, 25, 'deal gives 25 questions');
  const perCat = {};
  const seen = new Set();
  dealt.forEach(q => {
    perCat[q.cat] = (perCat[q.cat] || 0) + 1;
    ok(!seen.has(q.id), 'no repeated question in one test: ' + q.q.slice(0, 40));
    seen.add(q.id);
  });
  core.IQ_CATS.forEach(c => eq(perCat[c.id] || 0, 5, 'five questions from ' + c.id));
  dealt.forEach(q => {
    eq(q.options.length, 4, 'four options after shuffle');
    eq(q.options.filter(o => o.right).length, 1, 'exactly one right option');
    ok(q.options.every(o => typeof o.html === 'string' && o.html.length > 0), 'every option has text');
  });
  return dealt;
}

/* deterministic pseudo random, so a failure can be repeated */
function rngFrom(seed) {
  let s = seed;
  return function () { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
}

for (let seed = 1; seed <= 300; seed++) testDeal(rngFrom(seed));

/* short free-plan test: 10 questions, 2 from each of the 5 topics */
for (let seed = 1; seed <= 50; seed++) {
  const shortDealt = core.iqDealShort(IQ_BANK, rngFrom(seed));
  eq(shortDealt.length, 10, 'short deal gives 10 questions');
  const shortPer = {};
  const shortSeen = new Set();
  shortDealt.forEach(q => {
    shortPer[q.cat] = (shortPer[q.cat] || 0) + 1;
    ok(!shortSeen.has(q.id), 'no repeated short question');
    shortSeen.add(q.id);
  });
  core.IQ_CATS.forEach(c => eq(shortPer[c.id] || 0, 2, 'short: two questions from ' + c.id));
}
eq(core.IQ_SHORT_TEST, 10, 'short test size is 10');
eq(core.IQ_SHORT_MINUTES, 10, 'short test minutes is 10');

/* ---------- plan rules ---------- */
eq(PLAN.TRIAL_DAYS, 7, 'plan: trial is 7 days');
eq(PLAN.UNLOCK_PRICE_USD, 9, 'plan: unlock is USD 9');
eq(PLAN.priceText(), '$9', 'plan: price text');
const t0 = new Date('2026-12-01T12:00:00Z');
const end = PLAN.trialEndsAt(t0.toISOString());
eq(end.toISOString(), '2026-12-08T12:00:00.000Z', 'plan: trial ends 7 days after sign-up');
eq(PLAN.daysLeft(end, t0), 7, 'plan: 7 days left at sign-up');
eq(PLAN.daysLeft(end, new Date('2026-12-07T13:00:00Z')), 1, 'plan: 1 day left near the end');
eq(PLAN.daysLeft(end, new Date('2026-12-09T00:00:00Z')), 0, 'plan: 0 days left after the trial');
const trial = PLAN.normalize({ plan: 'trial', trial_ends_at: end.toISOString(), unlocked_at: null }, t0);
eq(trial.full, true, 'plan: trial is full access');
eq(trial.adultTest, true, 'plan: trial opens adult test');
eq(trial.printableReport, true, 'plan: trial opens printable report');
eq(trial.kidQuestions, 25, 'plan: trial has 25 kid questions');
const free = PLAN.normalize({ plan: 'free', trial_ends_at: end.toISOString(), unlocked_at: null }, new Date('2026-12-10T00:00:00Z'));
eq(free.full, false, 'plan: free is limited');
eq(free.kidQuestions, 10, 'plan: free kid test is 10 questions');
eq(free.kidTestsPerDay, 1, 'plan: free limit is 1 test a day');
eq(free.topicReport, false, 'plan: free has no topic report');
eq(free.adultTest, false, 'plan: free locks adult test');
eq(free.printableReport, false, 'plan: free has no printable report');
eq(free.historyLimit, 3, 'plan: free history shows 3 results');
const unlocked = PLAN.normalize({ plan: 'unlocked', trial_ends_at: end.toISOString(), unlocked_at: '2026-12-03T00:00:00Z' });
eq(unlocked.full, true, 'plan: unlocked is full access');
eq(unlocked.historyLimit, null, 'plan: unlocked has full history');
eq(unlocked.plan, 'unlocked', 'plan: unlocked name');
eq(PLAN.fromCreatedAt(t0.toISOString(), t0).plan, 'trial', 'plan: fallback uses created_at for trial');
eq(PLAN.fromCreatedAt(t0.toISOString(), new Date('2026-12-10T00:00:00Z')).plan, 'free', 'plan: fallback uses created_at for free');

/* two tests differ */
const a = core.iqDeal(IQ_BANK, rngFrom(7)).map(q => q.q).join('|');
const b = core.iqDeal(IQ_BANK, rngFrom(99)).map(q => q.q).join('|');
ok(a !== b, 'two deals are not the same');

/* answer order is shuffled: collect the right-option index across many deals */
const spots = new Set();
for (let seed = 1; seed <= 20; seed++) {
  core.iqDeal(IQ_BANK, rngFrom(seed)).forEach(q => spots.add(q.options.findIndex(o => o.right)));
}
eq(spots.size, 4, 'the right answer lands in all four places');

/* ---------- scoring ---------- */
function answersAllRight(dealt) { return dealt.map(q => q.options.findIndex(o => o.right)); }
function answersAllWrong(dealt) {
  return dealt.map(q => {
    for (let i = 0; i < q.options.length; i++) if (!q.options[i].right) return i;
    return -1;
  });
}

const dealt = core.iqDeal(IQ_BANK, rngFrom(42));

eq(core.iqScore(dealt, answersAllRight(dealt)).score, 25, 'all right scores 25');
eq(core.iqScore(dealt, answersAllWrong(dealt)).score, 0, 'all wrong scores 0');
const blanks = dealt.map(() => null);
eq(core.iqScore(dealt, blanks).score, 0, 'no answer scores 0');
eq(core.iqScore(dealt, []).score, 0, 'missing answers score 0');

/* the deal is shuffled, so count per category as we go */
const seenPerCat = {};
const mixed = dealt.map(q => {
  seenPerCat[q.cat] = (seenPerCat[q.cat] || 0) + 1;
  return (seenPerCat[q.cat] <= 3)
    ? q.options.findIndex(o => o.right)
    : q.options.findIndex(o => !o.right);
});
const mixedScore = core.iqScore(dealt, mixed);
eq(mixedScore.score, 15, '3 of 5 right in each category scores 15');
mixedScore.byCat.forEach(c => {
  eq(c.total, 5, 'category ' + c.id + ' totals 5');
  eq(c.got, 3, 'category ' + c.id + ' got 3');
});

/* hand-built check: known answers, known question order */
const fake = [
  { cat: 'numbers', q: 'x', fig: null, options: [{ html: 'a', right: false }, { html: 'b', right: true }] },
  { cat: 'shapes', q: 'y', fig: null, options: [{ html: 'a', right: true }, { html: 'b', right: false }] },
  { cat: 'shapes', q: 'z', fig: null, options: [{ html: 'a', right: false }, { html: 'b', right: true }] }
];
const handScore = core.iqScore(fake, [1, 0, null]);
eq(handScore.score, 2, 'hand check: score 2');
eq(handScore.total, 3, 'hand check: total 3');
const shapeRow = handScore.byCat.find(c => c.id === 'shapes');
eq(shapeRow.got, 1, 'hand check: shapes got 1');
eq(shapeRow.total, 2, 'hand check: shapes total 2');
eq(handScore.byCat.reduce((s, c) => s + c.got, 0), handScore.score, 'category scores add up to the score');

/* ---------- bands ---------- */
eq(core.iqBand(25, 25).key, 'champion', 'band 25/25');
eq(core.iqBand(23, 25).key, 'champion', 'band 23/25');
eq(core.iqBand(19, 25).key, 'sharp', 'band 19/25');
eq(core.iqBand(14, 25).key, 'solid', 'band 14/25');
eq(core.iqBand(9, 25).key, 'growing', 'band 9/25');
eq(core.iqBand(8, 25).key, 'explorer', 'band 8/25');
eq(core.iqBand(0, 25).key, 'explorer', 'band 0/25');

/* ---------- IQ-style score (mean 100, sd 15) ---------- */
eq(iqScale(15, 25), 100, 'IQ scale: 15/25 = 100');
eq(iqScale(20, 25), 115, 'IQ scale: 20/25 = 115');
eq(iqScale(10, 25), 85, 'IQ scale: 10/25 = 85');
eq(iqScale(25, 25), 130, 'IQ scale: 25/25 = 130');
eq(iqScale(0, 25), 55, 'IQ scale: 0/25 = 55');
eq(iqScale(18, 25), 109, 'IQ scale: 18/25 = 109');
eq(iqScale(17, 25), 106, 'IQ scale: 17/25 = 106');
eq(iqScale(30, 25), 130, 'IQ scale: score above total is capped');
eq(iqScale(-3, 25), 55, 'IQ scale: score below zero is capped');

/* ---------- points for games, IQ tests and check-ins ---------- */
eq(POINTS.forGame(0, 8), 5, 'points: game 0/8 = 5');
eq(POINTS.forGame(3, 8), 6, 'points: game 3/8 = 6');
eq(POINTS.forGame(5, 8), 7, 'points: game 5/8 = 7');
eq(POINTS.forGame(7, 8), 7, 'points: game 7/8 = 7');
eq(POINTS.forGame(8, 8), 8, 'points: game 8/8 = 8');
eq(POINTS.forIq(15, 25), 16, 'points: IQ 15/25 = 16');
eq(POINTS.forIq(20, 25), 18, 'points: IQ 20/25 = 18');
eq(POINTS.forIq(25, 25), 20, 'points: IQ 25/25 = 20');
eq(POINTS.forIq(5, 25), 15, 'points: IQ 5/25 = 15');
eq(POINTS.forCheckin(), 5, 'points: check-in = 5');
eq(POINTS.todayStr(new Date(2026, 11, 5)), '2026-12-05', 'points: today string');
eq(POINTS.streakFrom(['2026-12-14', '2026-12-15', '2026-12-16'], '2026-12-16'), 3, 'streak: 3 days with today');
eq(POINTS.streakFrom(['2026-12-14', '2026-12-15'], '2026-12-16'), 2, 'streak: today not done yet keeps the run');
eq(POINTS.streakFrom(['2026-12-14'], '2026-12-16'), 0, 'streak: one missed day resets to 0');
eq(POINTS.streakFrom(['2026-11-30', '2026-12-01'], '2026-12-01'), 2, 'streak: across a month end');
eq(POINTS.streakFrom([], '2026-12-16'), 0, 'streak: no check-ins = 0');

/* ---------- adult IQ bank (18+) ---------- */
ok(IQ_ADULT_BANK.length >= 60, 'adult bank has 60 or more questions (has ' + IQ_ADULT_BANK.length + ')');
const adultByCat = {};
IQ_ADULT_BANK.forEach(q => { adultByCat[q.cat] = (adultByCat[q.cat] || 0) + 1; });
eq(Object.keys(adultByCat).length, 5, 'adult bank has 5 categories');
core.IQ_CATS.forEach(c => {
  ok((adultByCat[c.id] || 0) >= 10, 'adult ' + c.id + ' has 10 or more questions (has ' + (adultByCat[c.id] || 0) + ')');
});
const adultTexts = new Set();
IQ_ADULT_BANK.forEach(q => {
  const label = 'adult: ' + q.q.slice(0, 45);
  ok(typeof q.q === 'string' && q.q.trim().length > 5, 'question text: ' + label);
  ok(q.q.trim().slice(-1) === '?', 'question ends with ?: ' + label);
  ok(core.IQ_CATS.some(c => c.id === q.cat), 'known category: ' + label);
  eq(q.choices.length, 4, 'four choices: ' + label);
  ok(q.answer >= 0 && q.answer < q.choices.length, 'answer index in range: ' + label);
  const right = q.choices[q.answer];
  let rightCount = 0;
  q.choices.forEach(c => { if (c === right) rightCount++; });
  eq(rightCount, 1, 'the correct choice appears once: ' + label);
  ok(!adultTexts.has(q.q), 'adult question text is unique: ' + label);
  adultTexts.add(q.q);
  ok(!texts.has(q.q), 'adult question text is not in the kids bank: ' + label);
});
for (let seed = 1; seed <= 100; seed++) {
  const adultDealt = core.iqDeal(IQ_ADULT_BANK, rngFrom(seed));
  eq(adultDealt.length, 25, 'adult deal gives 25 questions');
  const per = {};
  const seen = new Set();
  adultDealt.forEach(q => {
    per[q.cat] = (per[q.cat] || 0) + 1;
    ok(!seen.has(q.id), 'no repeated adult question in one test');
    seen.add(q.id);
  });
  core.IQ_CATS.forEach(c => eq(per[c.id] || 0, 5, 'adult: five questions from ' + c.id));
}
const adultDealt = core.iqDeal(IQ_ADULT_BANK, rngFrom(11));
eq(core.iqScore(adultDealt, answersAllRight(adultDealt)).score, 25, 'adult all right scores 25');
eq(core.iqScore(adultDealt, blanks).score, 0, 'adult no answer scores 0');
eq(iqAdultBand(25, 25).key, 'exceptional', 'adult band 25/25');
eq(iqAdultBand(19, 25).key, 'strong', 'adult band 19/25');
eq(iqAdultBand(15, 25).key, 'solid', 'adult band 15/25');
eq(iqAdultBand(9, 25).key, 'developing', 'adult band 9/25');
eq(iqAdultBand(0, 25).key, 'starting', 'adult band 0/25');

/* ---------- time text ---------- */
eq(core.iqClockText(1500), '25:00', 'clock text 25:00');
eq(core.iqClockText(59), '0:59', 'clock text 0:59');
eq(core.iqClockText(0), '0:00', 'clock text 0:00');
eq(core.iqTakenText(245000), '4m 05s', 'taken text');

console.log('---');
console.log('questions: ' + total + ', pictorial: ' + pictorial + ', adult questions: ' + IQ_ADULT_BANK.length);
console.log('per category: ' + core.IQ_CATS.map(c => c.id + '=' + (byCat[c.id] || 0)).join(', '));
if (fails === 0) {
  console.log('ALL CHECKS PASSED');
  process.exit(0);
} else {
  console.log(fails + ' CHECK(S) FAILED');
  process.exit(1);
}
