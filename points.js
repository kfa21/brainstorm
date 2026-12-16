/* =========================================================
   Brain Storm points — one simple rule set for the whole site
   A finished game gives 5 points plus 0 to 3 for the score.
   A finished IQ test gives 15 points plus 0 to 5 for the IQ score.
   A daily check-in gives 5 points.
   ========================================================= */
const POINTS = (function () {
  'use strict';

  const CHECKIN = 5;

  function scale(score, total) {
    if (typeof iqScale === 'function') return iqScale(score, total);
    if (typeof require === 'function') return require('./iq-scale.js').iqScale(score, total);
    return 100;
  }

  function stars(correct, total) {
    const r = total ? (Number(correct) || 0) / total : 0;
    return r >= 0.9 ? 3 : r >= 0.6 ? 2 : r >= 0.3 ? 1 : 0;
  }

  function forGame(correct, total) {
    return 5 + stars(correct, total);
  }

  function forIq(score, total) {
    const iq = scale(score, total);
    const bonus = iq >= 120 ? 5 : iq >= 110 ? 3 : iq >= 100 ? 1 : 0;
    return 15 + bonus;
  }

  function forCheckin() {
    return CHECKIN;
  }

  /* the device date as YYYY-MM-DD, in the kid's own time zone */
  function todayStr(d) {
    const x = d || new Date();
    const y = x.getFullYear();
    const m = String(x.getMonth() + 1).padStart(2, '0');
    const day = String(x.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function addDays(dayStr, n) {
    const p = String(dayStr).split('-').map(Number);
    const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
    return d.getUTCFullYear() + '-' +
      String(d.getUTCMonth() + 1).padStart(2, '0') + '-' +
      String(d.getUTCDate()).padStart(2, '0');
  }

  /* days in a row: count back from today, or from yesterday if today is not done yet */
  function streakFrom(days, today) {
    const set = {};
    (days || []).forEach(function (d) { if (d) set[String(d).slice(0, 10)] = true; });
    let cur = set[today] ? today : addDays(today, -1);
    if (!set[cur]) return 0;
    let n = 0;
    while (set[cur]) { n++; cur = addDays(cur, -1); }
    return n;
  }

  return {
    CHECKIN: CHECKIN,
    forGame: forGame,
    forIq: forIq,
    forCheckin: forCheckin,
    todayStr: todayStr,
    addDays: addDays,
    streakFrom: streakFrom
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = POINTS;
}
