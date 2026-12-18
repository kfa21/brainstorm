/* =========================================================
   Brain Storm plan rules — one place for the whole site
   Every new account gets 7 days of full access (trial).
   After the trial the account is on the free plan.
   A one-time USD 9 unlock opens everything forever.

   The database copy of these rules lives in sql/plan-and-admin.sql.
   Keep the numbers the same in both places.
   ========================================================= */
const PLAN = (function () {
  'use strict';

  const TRIAL_DAYS = 7;
  const UNLOCK_PRICE_USD = 9;
  const DAY_MS = 24 * 60 * 60 * 1000;

  const FREE = {
    law: 'free',
    kidQuestions: 10,
    kidMinutes: 10,
    kidTestsPerDay: 1,
    topicReport: false,
    adultTest: false,
    printableReport: false,
    historyLimit: 3
  };

  const FULL = {
    kidQuestions: 25,
    kidMinutes: 25,
    kidTestsPerDay: null,
    topicReport: true,
    adultTest: true,
    printableReport: true,
    historyLimit: null
  };

  function trialEndsAt(createdAt) {
    const t = Date.parse(createdAt || '');
    if (isNaN(t)) return null;
    return new Date(t + TRIAL_DAYS * DAY_MS);
  }

  function daysLeft(end, now) {
    const e = (end instanceof Date) ? end.getTime() : Date.parse(end || '');
    if (isNaN(e)) return 0;
    const n = (now instanceof Date) ? now.getTime() : (now || Date.now());
    return Math.max(0, Math.ceil((e - n) / DAY_MS));
  }

  /* Row from the database my_plan() call, or a local fallback:
     { plan, trial_ends_at, unlocked_at }. */
  function normalize(row, now) {
    row = row || {};
    const plan = (row.plan === 'unlocked' || row.plan === 'trial' || row.plan === 'free')
      ? row.plan : (row.unlocked_at ? 'unlocked' : 'free');
    const trialEnd = row.trial_ends_at ? new Date(row.trial_ends_at) : row.trialEndsAt || null;
    const unlockedAt = row.unlocked_at ? new Date(row.unlocked_at) : row.unlockedAt || null;
    const full = plan !== 'free';
    const rules = full ? FULL : FREE;
    return {
      plan: plan,
      trialEndsAt: trialEnd && !isNaN(trialEnd.getTime()) ? trialEnd.toISOString() : null,
      unlockedAt: unlockedAt && !isNaN(unlockedAt.getTime()) ? unlockedAt.toISOString() : null,
      daysLeft: plan === 'trial' ? daysLeft(trialEnd, now) : 0,
      full: full,
      kidQuestions: rules.kidQuestions,
      kidMinutes: rules.kidMinutes,
      kidTestsPerDay: rules.kidTestsPerDay,
      topicReport: rules.topicReport,
      adultTest: rules.adultTest,
      printableReport: rules.printableReport,
      historyLimit: rules.historyLimit
    };
  }

  /* Fallback if my_plan() is not ready yet: use profile created_at. */
  function fromCreatedAt(createdAt, now) {
    const end = trialEndsAt(createdAt);
    if (end && end.getTime() > (now || Date.now())) {
      return normalize({ plan: 'trial', trial_ends_at: end.toISOString(), unlocked_at: null }, now);
    }
    return normalize({ plan: 'free', trial_ends_at: end ? end.toISOString() : null, unlocked_at: null }, now);
  }

  function priceText() {
    return '$' + UNLOCK_PRICE_USD;
  }

  return {
    TRIAL_DAYS: TRIAL_DAYS,
    UNLOCK_PRICE_USD: UNLOCK_PRICE_USD,
    FREE: FREE,
    FULL: FULL,
    trialEndsAt: trialEndsAt,
    daysLeft: daysLeft,
    normalize: normalize,
    fromCreatedAt: fromCreatedAt,
    priceText: priceText
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = PLAN;
}
