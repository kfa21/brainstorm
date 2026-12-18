/* =========================================================
   Brain Storm kids home panel
   Shows the kid name, overall score, points today, the daily
   check-in button and the browser reminder. Works for guests
   too (reminder only, no points).
   ========================================================= */
(function () {
  'use strict';

  const $ = function (s) { return document.querySelector(s); };
  const REMIND_KEY = 'brainstorm_reminder_v1';
  const REMIND_LAST = 'brainstorm_reminder_last_v1';

  let summary = { overall: 0, today: 0, checkinPoints: 0, streak: 0, checkedInToday: false };
  let signedIn = false;
  let loaded = false;
  let timerId = null;

  function todayStr() { return POINTS.todayStr(new Date()); }

  /* ---------------- reminder settings (this device only) ---------------- */
  function readReminder() {
    try {
      const raw = JSON.parse(localStorage.getItem(REMIND_KEY) || 'null');
      if (raw && typeof raw === 'object') {
        return {
          on: !!raw.on,
          time: /^\d{2}:\d{2}$/.test(raw.time || '') ? raw.time : '17:00'
        };
      }
    } catch (e) { /* ignore */ }
    return { on: false, time: '17:00' };
  }
  function writeReminder(r) {
    try { localStorage.setItem(REMIND_KEY, JSON.stringify(r)); } catch (e) { /* ignore */ }
  }

  function reminderText() {
    if (signedIn && summary.streak > 0) {
      return 'Your streak is ' + summary.streak + ' day' + (summary.streak === 1 ? '' : 's') +
        '. Check in today to keep it going!';
    }
    return 'Time to play! Check in on Brain Storm today.';
  }

  function checkReminder() {
    const r = readReminder();
    if (!r.on) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const now = new Date();
    const hm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    if (hm < r.time) return;
    const today = todayStr();
    if (signedIn && loaded && summary.checkedInToday) return;
    let last = '';
    try { last = localStorage.getItem(REMIND_LAST) || ''; } catch (e) { /* ignore */ }
    if (last === today) return;
    try { localStorage.setItem(REMIND_LAST, today); } catch (e) { /* ignore */ }
    try {
      new Notification('Brain Storm 🧠', { body: reminderText(), tag: 'brainstorm-reminder' });
    } catch (e) {
      const hint = $('#remindHint');
      if (hint) hint.textContent = reminderText();
    }
  }

  async function onRemindToggle() {
    const box = $('#remindOn');
    const hint = $('#remindHint');
    const time = $('#remindTime').value || '17:00';
    if (!box.checked) {
      writeReminder({ on: false, time: time });
      hint.textContent = 'Reminder is off.';
      return;
    }
    if (!('Notification' in window)) {
      box.checked = false;
      writeReminder({ on: false, time: time });
      hint.textContent = 'This browser cannot show reminders.';
      return;
    }
    let perm = Notification.permission;
    if (perm === 'default') {
      try { perm = await Notification.requestPermission(); } catch (e) { perm = 'denied'; }
    }
    if (perm !== 'granted') {
      box.checked = false;
      writeReminder({ on: false, time: time });
      hint.textContent = 'Reminders are blocked in this browser. You can allow them in the browser settings.';
      return;
    }
    writeReminder({ on: true, time: time });
    hint.textContent = 'Reminder is on for ' + time + ' each day.';
    checkReminder();
  }

  /* ---------------- panel ---------------- */
  function render() {
    const hello = $('#kidsHello');
    const sub = $('#kidsSub');
    const link = $('#kidsSignIn');
    const stats = $('#kidsStats');
    const btn = $('#kidsCheckin');
    const hint = $('#kidsHint');
    if (!hello) return;

    if (!signedIn) {
      hello.textContent = 'Hi! 👋';
      sub.textContent = 'Sign in to keep your points and check in every day.';
      link.hidden = false;
      stats.hidden = true;
      btn.hidden = true;
      hint.textContent = '';
      return;
    }

    const u = ACCOUNT.user();
    hello.textContent = 'Hi ' + ((u && (u.display_name || u.username)) || '') + ' 👋';
    sub.textContent = 'Play games and the IQ test to grow your overall score.';
    link.hidden = true;
    stats.hidden = false;
    btn.hidden = false;
    $('#kidsOverall').textContent = String(summary.overall);
    $('#kidsPoints').textContent = String(summary.today);
    $('#kidsStreak').textContent = String(summary.streak);

    if (summary.checkedInToday) {
      btn.disabled = true;
      btn.textContent = 'Checked in today ✅';
      hint.textContent = 'You checked in today. Streak: ' + summary.streak +
        ' day' + (summary.streak === 1 ? '' : 's') + '.';
    } else {
      btn.disabled = false;
      btn.textContent = 'Check in today ✅';
      hint.textContent = summary.streak > 0
        ? '🔥 ' + summary.streak + ' day' + (summary.streak === 1 ? '' : 's') +
          ' in a row. Check in today to keep it going.'
        : 'Check in today to start a streak.';
    }
  }

  async function refresh() {
    signedIn = ACCOUNT.isSignedIn();
    loaded = false;
    if (typeof PLAN_UI !== 'undefined') await PLAN_UI.refresh();
    if (signedIn) {
      await ACCOUNT.ensureFresh();
      await ACCOUNT.loadProfile();
      const teacher = ACCOUNT.user();
      if (teacher && !teacher.is_admin && (teacher.role === 'teacher' || teacher.role === 'centre')) {
        window.location.href = 'class.html';
        return;
      }
      const out = await ACCOUNT.myPoints(todayStr());
      if (out.ok) {
        summary = {
          overall: out.overall,
          today: out.today,
          checkinPoints: out.checkinPoints,
          streak: out.streak,
          checkedInToday: out.checkedInToday
        };
        loaded = true;
      } else {
        summary = { overall: 0, today: 0, checkinPoints: 0, streak: 0, checkedInToday: false };
      }
    }
    render();
    if (signedIn && !loaded) {
      $('#kidsHint').textContent = 'No internet. Your points show when you are online.';
    }
    checkReminder();
  }

  async function checkIn() {
    if (!ACCOUNT.isSignedIn()) { window.location.href = 'iq.html'; return; }
    const btn = $('#kidsCheckin');
    btn.disabled = true;
    btn.textContent = 'Checking in…';
    const out = await ACCOUNT.addPoints('checkin', POINTS.forCheckin(), todayStr());
    if (!out.ok) {
      render();
      $('#kidsHint').textContent = out.error || 'Could not check in. Try again.';
      return;
    }
    await refresh();
    if (loaded) {
      $('#kidsHint').textContent = 'You checked in today! Streak: ' + summary.streak +
        ' day' + (summary.streak === 1 ? '' : 's') + '.';
    }
  }

  /* ---------------- points for a finished game ---------------- */
  function awardGame() {
    try {
      if (!ACCOUNT.isSignedIn()) return;
      const total = (typeof totalRounds === 'function') ? totalRounds() : 8;
      const pts = POINTS.forGame(correctCount, total);
      ACCOUNT.addPoints('game', pts, todayStr()).then(function () { refresh(); });
    } catch (e) { /* points are a bonus, never a blocker */ }
  }

  if (typeof window.endGame === 'function') {
    const origEnd = window.endGame;
    window.endGame = function () {
      const out = origEnd.apply(this, arguments);
      awardGame();
      return out;
    };
  }

  /* ---------------- boot ---------------- */
  function initKids() {
    if (!$('#kidsPanel')) return;
    const r = readReminder();
    $('#remindOn').checked = r.on;
    $('#remindTime').value = r.time;
    $('#remindOn').addEventListener('change', onRemindToggle);
    $('#remindTime').addEventListener('change', function () {
      const cur = readReminder();
      const time = this.value || '17:00';
      writeReminder({ on: cur.on, time: time });
      if (cur.on) $('#remindHint').textContent = 'Reminder is on for ' + time + ' each day.';
    });
    $('#kidsCheckin').addEventListener('click', checkIn);
    refresh();
    if (timerId) clearInterval(timerId);
    timerId = setInterval(checkReminder, 30000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) refresh();
    });
  }

  document.addEventListener('DOMContentLoaded', initKids);
})();
