/* =========================================================
   Brain Storm IQ test — IQ-style score on a standard scale
   Mean 100, standard deviation 15. 15 right out of 25 = 100.
   This is an estimate for fun and practice, not a clinical test.
   ========================================================= */
function iqScale(score, total) {
  const t = Number(total) || 25;
  const s = Math.max(0, Math.min(t, Number(score) || 0));
  return Math.round(100 + 75 * (s / t - 0.6));
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { iqScale: iqScale };
}
