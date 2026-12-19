/* =========================================================
   Brain Storm IQ test — page logic
   Works signed in (results in the account) or as a guest
   (results on this device only).
   ========================================================= */
(function () {
  'use strict';

  const $ = function (sel, root) { return (root || document).querySelector(sel); };
  const $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  const SAVE_KEY = 'brainstorm_iq_v1';

  /* ---------------- local results (guest, and offline copy) ---------------- */
  let store = { name: '', results: [] };
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    if (raw && typeof raw === 'object') {
      store.name = typeof raw.name === 'string' ? raw.name : '';
      store.results = Array.isArray(raw.results) ? raw.results : [];
    }
  } catch (e) { /* start fresh */ }
  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(store)); } catch (e) { /* storage full or blocked */ }
  }

  /* ---------------- state ---------------- */
  let dealt = [];
  let answers = [];
  let idx = 0;
  let startedAt = 0;
  let endsAt = 0;
  let tickId = null;
  let finished = false;
  let playerName = '';
  let guestMode = false;      // only this page view
  let authTab = 'in';         // 'in' or 'up'
  let adminTarget = null;
  let adultMode = false;      // false = kids test, true = adult test (18+)
  let testsToday = 0;         // free plan: Kids tests finished today (device date)
  let testMinutes = IQ_MINUTES;
  let lastHistoryRows = [];
  let lastHistoryLocal = false;

  /* ---------------- helpers ---------------- */
  function show(id) {
    ['start', 'quiz', 'finish', 'history', 'account'].forEach(function (s) {
      const node = $('#' + s);
      if (node) node.hidden = (s !== id);
    });
    const pill = $('#timerPill');
    if (pill) pill.hidden = (id !== 'quiz' && id !== 'start');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function catOf(id) {
    for (let i = 0; i < IQ_CATS.length; i++) if (IQ_CATS[i].id === id) return IQ_CATS[i];
    return IQ_CATS[0];
  }
  function dateText(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function secsText(seconds) {
    const s = Math.max(0, Math.round(Number(seconds) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    if (m === 0) return r + 's';
    return m + 'm ' + (r < 10 ? '0' : '') + r + 's';
  }
  function planNow() {
    if (typeof PLAN_UI !== 'undefined') return PLAN_UI.current();
    const u = ACCOUNT.user();
    return u ? PLAN.fromCreatedAt(u.created_at) : PLAN.normalize({ plan: 'free' });
  }
  function guestTestsToday() {
    const today = POINTS.todayStr(new Date());
    return store.results.filter(function (r) {
      const d = new Date(r.date);
      return r.mode !== 'adult' && !isNaN(d.getTime()) && POINTS.todayStr(d) === today;
    }).length;
  }
  function freeTestsUsed() {
    const u = ACCOUNT.user();
    return u ? testsToday : guestTestsToday();
  }
  async function refreshTestsToday() {
    const u = ACCOUNT.user();
    if (!u) { testsToday = 0; return; }
    const out = await ACCOUNT.listResults();
    if (!out.ok) return;
    const today = POINTS.todayStr(new Date());
    testsToday = out.rows.filter(function (r) {
      const d = new Date(r.taken_at);
      return !isNaN(d.getTime()) && POINTS.todayStr(d) === today;
    }).length;
  }

  /* ---------------- test mode: kids or adults 18+ ---------------- */
  function bandFor(score, total, adult) {
    if (adult && typeof iqAdultBand === 'function') return iqAdultBand(score, total);
    return iqBand(score, total);
  }
  const ADULT_EMOJI = {
    'Exceptional Thinker': '🏆', 'Strong Reasoner': '💡', 'Solid Reasoner': '🧩',
    'Developing Thinker': '🌱', 'Getting Started': '🧭'
  };
  function bandEmoji(name, score, total) {
    if (name && ADULT_EMOJI[name]) return ADULT_EMOJI[name];
    return iqBand(score, total).emoji;
  }
  function setMode(adult, updateUrl) {
    adultMode = !!adult && typeof IQ_ADULT_BANK !== 'undefined';
    const kidBtn = $('#modeKid');
    const adultBtn = $('#modeAdult');
    if (kidBtn) {
      kidBtn.classList.toggle('is-on', !adultMode);
      kidBtn.setAttribute('aria-selected', adultMode ? 'false' : 'true');
    }
    if (adultBtn) {
      adultBtn.classList.toggle('is-on', adultMode);
      adultBtn.setAttribute('aria-selected', adultMode ? 'true' : 'false');
    }
    const age = $('#modeAge');
    if (age) age.hidden = !adultMode;
    document.body.classList.toggle('mode-pro', adultMode);
    document.body.classList.toggle('mode-junior', !adultMode);
    const card = $('#finishCard');
    if (card) card.className = 'resultcard ' + (adultMode ? 'finish-pro' : 'finish-junior');
    if (adultMode) {
      document.title = 'Brain Storm Pro 🧠 — Adult IQ Test (18+)';
      $('#heroTitle').textContent = 'Brain Storm Pro 🧠';
      $('#heroText').textContent = 'Adult IQ Test for 18 and over. 25 harder questions. 5 topics. 25 minutes. Sign in and your score follows you to any device.';
      $('#finishHeading').textContent = 'Your Brain Storm Pro score';
    } else {
      document.title = 'Brain Storm Junior 🧠 — Kids IQ Test (under 18)';
      $('#heroTitle').textContent = 'Brain Storm Junior 🧠';
      $('#heroText').textContent = 'Kids IQ Test for under 18. 25 questions. 5 topics. 25 minutes. Sign in and your score follows you to any device.';
      $('#finishHeading').textContent = 'Your Brain Storm Junior score';
    }
    if (updateUrl) {
      try {
        const url = new URL(window.location.href);
        if (adultMode) url.searchParams.set('mode', 'adult');
        else url.searchParams.delete('mode');
        window.history.replaceState(null, '', url.toString());
      } catch (e) { /* old browser or file url */ }
    }
    applyPlan();
  }

  /* ---------------- plan rules on the page ---------------- */
  function applyPlan() {
    const p = planNow();
    const u = ACCOUNT.user();
    const lockedAdult = adultMode && !p.adultTest;
    const isFreeKid = !adultMode && !p.full;
    const used = freeTestsUsed();
    const limitReached = isFreeKid && used >= PLAN.FREE.kidTestsPerDay;

    const lock = $('#planLockCard');
    if (lock) {
      lock.hidden = !lockedAdult;
      if (lockedAdult) {
        const guest = !u;
        $('#planLockTitle').textContent = guest ? 'Brain Storm Pro needs an account' : 'Brain Storm Pro is locked';
        $('#planLockText').textContent = guest
          ? 'Sign in or make an account to start a 7-day free trial. After the trial, the adult test is part of the unlocked plan.'
          : 'The adult test is part of the unlocked plan. Unlock once for $9 forever, or start a new account for a 7-day free trial.';
        $('#planLockBtn').textContent = guest ? 'Sign in / Create account' : ('Unlock · ' + PLAN.priceText());
        $('#planLockBtn').dataset.guest = guest ? '1' : '';
      }
    }

    const member = $('#memberCard');
    if (member && u && guestMode === false) member.hidden = lockedAdult;
    const guest = $('#guestCard');
    if (guest && guestMode && !u) guest.hidden = lockedAdult;

    if (u && !lockedAdult) {
      const startBtn = $('#startBtn');
      const hint = $('#planHint');
      const fullQuestions = adultMode ? 25 : p.kidQuestions;
      if ($('#questionsLine')) $('#questionsLine').textContent = fullQuestions + ' questions';
      if ($('#topicsLine')) {
        $('#topicsLine').textContent = (!adultMode && !p.topicReport)
          ? ', 2 from each of the 5 topics. No topic report.'
          : ', 5 from each of the 5 topics.';
      }
      if ($('#minutesLine')) $('#minutesLine').textContent = (adultMode ? IQ_MINUTES : p.kidMinutes) + ' minutes';
      if (startBtn) {
        startBtn.disabled = limitReached;
        startBtn.textContent = limitReached ? 'Come back tomorrow' : 'Start the test 🚀';
      }
      if (hint) {
        hint.hidden = !limitReached;
        hint.textContent = limitReached
          ? 'Free plan: 1 Brain Storm Junior test per day. Unlock for more tests today, or come back tomorrow.'
          : '';
      }
    }
    if (guestMode && !u) {
      const guestQ = $('#questionsLineGuest');
      if (guestQ) guestQ.textContent = (adultMode ? 25 : p.kidQuestions) + ' questions';
      if ($('#topicsLineGuest')) {
        $('#topicsLineGuest').textContent = (!adultMode && !p.topicReport)
          ? ', 2 from each of the 5 topics. No topic report.'
          : ', 5 from each of the 5 topics.';
      }
      if ($('#minutesLineGuest')) $('#minutesLineGuest').textContent = (adultMode ? IQ_MINUTES : p.kidMinutes) + ' minutes';
    }

    if ($('#quiz').hidden) {
      const pill = $('#timerPill');
      if (pill) pill.textContent = '⏱ ' + iqClockText((adultMode ? IQ_MINUTES : p.kidMinutes) * 60);
    }
  }

  /* ---------------- which start card ---------------- */
  function refreshChrome() {
    const u = ACCOUNT.user();
    const signedIn = !!u;
    $('#authCard').hidden = signedIn || guestMode;
    $('#memberCard').hidden = !signedIn || guestMode;
    $('#guestCard').hidden = !(guestMode && !signedIn);

    $('#whoPill').hidden = !signedIn;
    if (signedIn) $('#whoPill').textContent = '👤 ' + (u.username || u.display_name);

    if (signedIn) {
      $('#helloName').textContent = 'Hi ' + (u.display_name || u.username) + ' 👋';
      updateImportHint();
    }
    if (guestMode && !signedIn) {
      $('#guestNameInput').value = $('#guestNameInput').value || store.name || '';
    }
    applyPlan();
  }

  /* ---------------- sign in / sign up form ---------------- */
  function setAuthTab(which) {
    authTab = which;
    $('#tabSignIn').classList.toggle('is-on', which === 'in');
    $('#tabSignUp').classList.toggle('is-on', which === 'up');
    $('#nameRow').hidden = (which !== 'up');
    $('#authSubmit').textContent = (which === 'up') ? 'Make my account' : 'Sign in';
    $('#passwordInput').setAttribute('autocomplete', which === 'up' ? 'new-password' : 'current-password');
    $('#loginLabel').textContent = (which === 'up') ? 'Username' : 'Username or email';
    $('#usernameInput').setAttribute('placeholder', (which === 'up') ? 'For example: mia9' : 'Username or email');
    $('#authHint').textContent = '';
  }
  function setAuthHint(text) {
    $('#authHint').textContent = text || '';
  }

  async function submitAuth(e) {
    if (e) e.preventDefault();
    const username = $('#usernameInput').value.trim();
    const password = $('#passwordInput').value;
    const display = $('#nameInput').value.trim();
    const btn = $('#authSubmit');

    if (!username) return setAuthHint(authTab === 'up' ? 'Please type a username.' : 'Please type your username or email.');
    if (authTab === 'up' && !ACCOUNT.usernameLooksOk(username)) {
      return setAuthHint('Use 3 to 20 letters, numbers, dots or _ for the username.');
    }
    if (authTab === 'in' && username.indexOf('@') >= 0 && !ACCOUNT.emailLooksOk(username)) {
      return setAuthHint('Type a valid email address.');
    }
    if (!password || password.length < 6) return setAuthHint('Use at least 6 marks for the password.');
    if (authTab === 'up' && !display) return setAuthHint('Please type your name.');

    setAuthHint('');
    btn.disabled = true;
    btn.textContent = (authTab === 'up') ? 'Making your account…' : 'Signing in…';

    const out = (authTab === 'up')
      ? await ACCOUNT.signUp(username, password, display)
      : await ACCOUNT.signIn(username, password);

    btn.disabled = false;
    btn.textContent = (authTab === 'up') ? 'Make my account' : 'Sign in';

    if (!out.ok) {
      setAuthHint(out.error);
      return;
    }
    $('#passwordInput').value = '';
    $('#nameInput').value = '';
    guestMode = false;
    await afterSignIn();
  }

  function isTeacherUser(u) {
    return !!(u && !u.is_admin && (u.role === 'teacher' || u.role === 'centre'));
  }

  async function afterSignIn() {
    await ACCOUNT.ensureFresh();
    await ACCOUNT.loadProfile();
    if (isTeacherUser(ACCOUNT.user())) { window.location.href = 'class.html'; return; }
    await ACCOUNT.flush();
    if (typeof PLAN_UI !== 'undefined') await PLAN_UI.refresh();
    await refreshTestsToday();
    rememberUsername();
    refreshChrome();
    show('start');
  }

  /* the browser remembers the username, so the kid types less next time */
  function rememberUsername() {
    const u = ACCOUNT.user();
    if (!u) return;
    try { localStorage.setItem('brainstorm_last_username', u.username || ''); } catch (e) { /* ignore */ }
  }
  function lastUsername() {
    try { return localStorage.getItem('brainstorm_last_username') || ''; } catch (e) { return ''; }
  }

  async function doSignOut() {
    await ACCOUNT.signOut();
    guestMode = false;
    adminTarget = null;
    testsToday = 0;
    if (typeof PLAN_UI !== 'undefined') await PLAN_UI.refresh();
    refreshChrome();
    setAuthHint('');
    show('start');
  }

  /* ---------------- start the test ---------------- */
  function startTest(nameFromGuest) {
    const u = ACCOUNT.user();
    const plan = planNow();
    if (adultMode && !plan.adultTest) {
      if (typeof PLAN_UI !== 'undefined') PLAN_UI.openGate();
      return;
    }
    if (!adultMode && !plan.full && freeTestsUsed() >= PLAN.FREE.kidTestsPerDay) {
      const msg = 'Free plan: 1 Brain Storm Junior test per day. Unlock for more tests today, or come back tomorrow.';
      if (u) {
        const hint = $('#planHint');
        if (hint) { hint.hidden = false; hint.textContent = msg; }
      } else {
        const gh = $('#guestHint');
        if (gh) gh.textContent = msg;
      }
      applyPlan();
      return;
    }
    let name = '';
    if (u) {
      name = (u.display_name || u.username || '').trim();
    } else {
      const box = $('#guestNameInput');
      name = (nameFromGuest || box.value || '').trim().replace(/\s+/g, ' ');
      if (!name) {
        box.classList.add('shake');
        setTimeout(function () { box.classList.remove('shake'); }, 400);
        box.focus();
        $('#guestHint').textContent = 'Please type your name first.';
        return;
      }
      $('#guestHint').textContent = '';
    }
    playerName = name;
    store.name = name;
    persist();

    const bank = (adultMode && typeof IQ_ADULT_BANK !== 'undefined') ? IQ_ADULT_BANK : IQ_BANK;
    const shortKid = !adultMode && !plan.full;
    dealt = shortKid ? iqDealShort(bank) : iqDeal(bank);
    testMinutes = adultMode ? IQ_MINUTES : (shortKid ? IQ_SHORT_MINUTES : IQ_MINUTES);
    answers = dealt.map(function () { return null; });
    idx = 0;
    finished = false;
    startedAt = Date.now();
    show('quiz');
    startTimer();
    renderQuestion();
  }

  /* ---------------- countdown ---------------- */
  function startTimer() {
    endsAt = Date.now() + testMinutes * 60000;
    paintTimer();
    if (tickId) clearInterval(tickId);
    tickId = setInterval(paintTimer, 500);
  }
  function paintTimer() {
    if (finished) return;
    const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
    const pill = $('#timerPill');
    pill.textContent = '⏱ ' + iqClockText(left);
    pill.classList.toggle('low', left <= 120);
    if (left <= 0) finishTest(true);
  }
  function stopTimer() {
    if (tickId) { clearInterval(tickId); tickId = null; }
  }

  /* ---------------- one question ---------------- */
  function renderQuestion() {
    const q = dealt[idx];
    const cat = catOf(q.cat);

    $('#qCount').textContent = 'Question ' + (idx + 1) + ' of ' + dealt.length;
    $('#qBar').style.width = (idx / dealt.length * 100) + '%';

    const chip = $('#qCat');
    chip.textContent = cat.emoji + ' ' + cat.name;
    chip.style.setProperty('--cc', cat.color);

    const fig = $('#qFig');
    if (q.fig) {
      fig.innerHTML = q.fig;
      fig.hidden = false;
    } else {
      fig.innerHTML = '';
      fig.hidden = true;
    }

    $('#qText').textContent = q.q;

    const box = $('#qOptions');
    box.innerHTML = '';
    const hasPic = q.options.some(function (o) { return o.html.indexOf('<svg') >= 0; });
    box.className = 'options' + (hasPic ? ' pics' : '');

    q.options.forEach(function (opt, i) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt' + (hasPic ? ' pic' : '');
      if (opt.html.indexOf('<') >= 0) b.innerHTML = opt.html;
      else b.textContent = opt.html;
      if (answers[idx] === i) b.classList.add('selected');
      b.addEventListener('click', function () {
        answers[idx] = i;
        $$('#qOptions .opt').forEach(function (node) { node.classList.remove('selected'); });
        b.classList.add('selected');
        $('#nextBtn').focus();
        updateHint();
      });
      box.appendChild(b);
    });

    $('#nextBtn').textContent = (idx === dealt.length - 1) ? 'Finish ✓' : 'Next →';
    updateHint();
  }

  function updateHint() {
    $('#skipHint').textContent = (answers[idx] === null)
      ? 'Pick an answer. You can change it until you press Next.'
      : 'You can still change your answer before Next.';
  }

  function nextQuestion() {
    if (finished) return;
    if (idx < dealt.length - 1) {
      idx++;
      renderQuestion();
    } else {
      finishTest(false);
    }
  }

  /* ---------------- finish ---------------- */
  function toRow(rec, userId) {
    const band = bandFor(Number(rec.score) || 0, Number(rec.total) || 25, rec.mode === 'adult');
    /* topics keeps the score of each topic, as { numbers: 4, logic: 3, ... } */
    const topics = {};
    (rec.byCat || []).forEach(function (c) { topics[c.id] = Number(c.got) || 0; });
    const score = Number(rec.score) || 0;
    const total = Number(rec.total) || 25;
    return {
      user_id: userId,
      score: score,
      total: total,
      iq_score: iqScale(score, total),
      taken_at: rec.date || new Date().toISOString(),
      seconds: Math.round((Number(rec.ms) || 0) / 1000),
      band: band.name,
      topics: topics,
      mode: rec.mode === 'adult' ? 'adult' : 'kid'
    };
  }

  function finishTest(timeUp) {
    if (finished) return;
    finished = true;
    stopTimer();

    const now = Date.now();
    const takenMs = timeUp
      ? testMinutes * 60000
      : Math.min(now - startedAt, testMinutes * 60000);

    const res = iqScore(dealt, answers);
    const band = bandFor(res.score, res.total, adultMode);

    const rec = {
      name: playerName,
      date: new Date(now).toISOString(),
      score: res.score,
      total: res.total,
      mode: adultMode ? 'adult' : 'kid',
      ms: takenMs,
      byCat: res.byCat.map(function (c) { return { id: c.id, got: c.got, total: c.total }; })
    };
    const u = ACCOUNT.user();
    /* a result made while signed in belongs to that account already */
    if (u) rec.account = u.id;

    store.name = playerName;
    store.results.push(rec);
    if (store.results.length > 200) store.results = store.results.slice(-200);
    persist();

    renderFinish(rec, band, res, timeUp);
    show('finish');

    const note = $('#finishSaved');
    if (!u) {
      note.dataset.state = '';
      note.textContent = 'Saved on this device. Sign in to keep results on every device.';
      return;
    }
    note.dataset.state = '';
    note.textContent = 'Saving to your account…';
    const pointsNote = $('#finishPoints');
    if (pointsNote) pointsNote.textContent = '';
    ACCOUNT.insertResult(toRow(rec, u.id)).then(function (out) {
      if (out.ok) {
        note.dataset.state = 'good';
        note.textContent = 'Saved to your account. It will show on any device.';
        testsToday++;
        applyPlan();
        const pts = POINTS.forIq(res.score, res.total);
        ACCOUNT.addPoints('iq', pts, POINTS.todayStr(new Date())).then(function (p) {
          if (pointsNote) {
            pointsNote.textContent = p.ok
              ? 'You earned ' + pts + ' points for your overall score.'
              : '';
          }
        });
      } else if (out.limit) {
        note.dataset.state = '';
        note.textContent = 'Free plan limit reached. This result stays on this device. Come back tomorrow or unlock.';
      } else {
        note.dataset.state = '';
        note.textContent = 'Saved on this device. It will go to your account when the internet is back.';
      }
    });
  }

  function renderFinish(rec, band, res, timeUp) {
    const plan = planNow();
    $('#finishEmoji').textContent = band.emoji;
    $('#finishScore').innerHTML = 'IQ ' + iqScale(res.score, res.total) +
      ' <small>(' + res.score + '/' + res.total + ')</small>';
    $('#finishBand').textContent = band.name;
    $('#finishMsg').textContent = band.msg;
    $('#finishTime').textContent = timeUp
      ? 'Time is up. Your answers so far were scored.'
      : 'You finished in ' + iqTakenText(rec.ms) + '.';

    const rows = $('#finishCats');
    rows.innerHTML = '';
    rows.hidden = !plan.topicReport;
    if (plan.topicReport) {
      res.byCat.forEach(function (c) {
        const row = document.createElement('div');
        row.className = 'catrow';
        const pct = c.total ? Math.round(c.got / c.total * 100) : 0;
        row.innerHTML =
          '<span class="catname">' + c.emoji + ' ' + c.name + '</span>' +
          '<span class="catbar"><span style="width:' + pct + '%; background:' + c.color + '"></span></span>' +
          '<span class="catscore">' + c.got + '/' + c.total + '</span>';
        rows.appendChild(row);
      });
    }
    const planNote = $('#finishPlanNote');
    if (planNote) {
      planNote.textContent = plan.topicReport
        ? ''
        : 'This is the free short test (10 questions, no topic report). Unlock for the full 25-question test with topic results.';
    }
    const reports = $('#finishReports');
    if (reports) reports.hidden = !plan.printableReport;
  }

  /* ---------------- my results: account ---------------- */
  function setStats(best, count, last) {
    $('#historyBest').textContent = best === null ? '–' : best;
    $('#historyCount').textContent = String(count);
    $('#historyLast').textContent = last || '–';
  }

  function historyRow(score, total, when, seconds, bandName, iqScore, adult) {
    const band = bandName
      ? { name: bandName, emoji: bandEmoji(bandName, score, total) }
      : bandFor(Number(score) || 0, Number(total) || 25, adult);
    const iq = (iqScore === null || iqScore === undefined) ? iqScale(score, total) : Number(iqScore);
    const row = document.createElement('div');
    row.className = 'histrow';
    row.innerHTML =
      '<span class="histsym">' + (band.emoji || '🧠') + '</span>' +
      '<span class="histmain"><b>IQ ' + iq + ' (' + score + '/' + total + ')</b>' +
      '<small>' + when + ' · ' + seconds + '</small></span>' +
      '<span class="histband">' + band.name + '</span>';
    return row;
  }

  async function renderAccountHistory() {
    const body = $('#historyBody');
    body.innerHTML = '<p class="empty">Loading your results…</p>';
    $('#historyNote').textContent = '';
    const res = await ACCOUNT.listResults();

    if (!res.ok) {
      body.innerHTML = '';
      $('#historyNote').textContent = res.offline
        ? 'No internet. These results are from this device only.'
        : 'Could not reach your account. These results are from this device only.';
      renderLocalRows(body, store.results.slice().sort(function (a, b) { return new Date(b.date) - new Date(a.date); }));
      return;
    }

    const rows = res.rows.slice().sort(function (a, b) { return new Date(b.taken_at) - new Date(a.taken_at); });
    lastHistoryRows = rows;
    lastHistoryLocal = false;
    const plan = planNow();
    updateReportControls();
    if (rows.length === 0) {
      body.innerHTML = '<p class="empty">No finished test yet. Take the test once and your result will show here.</p>';
      setStats(null, 0, '');
      return;
    }
    const limit = plan.historyLimit;
    const shown = limit ? rows.slice(0, limit) : rows;
    let best = shown[0];
    shown.forEach(function (r) { if (Number(r.iq_score) > Number(best.iq_score)) best = r; });
    setStats('IQ ' + iqScale(best.score, best.total), shown.length, dateText(shown[0].taken_at));
    body.innerHTML = '';
    shown.forEach(function (r) {
      body.appendChild(historyRow(r.score, r.total, dateText(r.taken_at), secsText(r.seconds), r.band, r.iq_score, r.mode === 'adult'));
    });
    if (rows.length > shown.length) {
      const more = document.createElement('p');
      more.className = 'empty';
      more.textContent = 'The free plan shows only the last ' + limit + ' results. Unlock for full history.';
      body.appendChild(more);
    }
  }

  /* ---------------- my results: guest (this device) ---------------- */
  function renderLocalRows(body, rows) {
    lastHistoryLocal = true;
    lastHistoryRows = rows;
    updateReportControls();
    if (rows.length === 0) {
      body.innerHTML = '<p class="empty">No finished test yet. Take the test once and your result will show here.</p>';
      setStats(null, 0, '');
      return;
    }
    const plan = planNow();
    const limit = plan.historyLimit;
    const shown = limit ? rows.slice(0, limit) : rows;
    let best = shown[0];
    shown.forEach(function (r) { if (Number(r.score) / (Number(r.total) || 25) > Number(best.score) / (Number(best.total) || 25)) best = r; });
    setStats('IQ ' + iqScale(best.score, best.total), shown.length, dateText(shown[0].date));
    body.innerHTML = '';
    shown.forEach(function (r) {
      const isAdult = r.mode === 'adult';
      const band = bandFor(r.score, r.total, isAdult);
      body.appendChild(historyRow(r.score, r.total, dateText(r.date), iqTakenText(r.ms), band.name, null, isAdult));
    });
    if (rows.length > shown.length) {
      const more = document.createElement('p');
      more.className = 'empty';
      more.textContent = 'The free plan shows only the last ' + limit + ' results. Unlock for full history.';
      body.appendChild(more);
    }
  }

  function renderGuestHistory() {
    const select = $('#nameFilter');
    const names = [];
    store.results.forEach(function (r) {
      if (names.indexOf(r.name) < 0) names.push(r.name);
    });
    select.hidden = names.length < 2;
    select.innerHTML = '';
    names.forEach(function (n) {
      const o = document.createElement('option');
      o.value = n;
      o.textContent = n;
      select.appendChild(o);
    });
    const name = names.indexOf(store.name) >= 0 ? store.name : names[0];
    if (!name) {
      renderLocalRows($('#historyBody'), []);
      return;
    }
    select.value = name;
    renderGuestName(name);
  }

  function renderGuestName(name) {
    const mine = store.results
      .filter(function (r) { return r.name === name; })
      .sort(function (a, b) { return new Date(b.date) - new Date(a.date); });
    renderLocalRows($('#historyBody'), mine);
  }

  /* ---------------- old results import ---------------- */
  function localFor(name) {
    const n = String(name || '').trim().toLowerCase();
    return store.results.filter(function (r) {
      if (r.account) return false;            /* already in an account */
      return String(r.name || '').trim().toLowerCase() === n;
    }).sort(function (a, b) { return new Date(a.date) - new Date(b.date); });
  }
  function pendingImport() {
    const u = ACCOUNT.user();
    if (!u) return [];
    if (ACCOUNT.importedFor(u.id)) return [];
    return localFor(u.display_name || u.username);
  }
  function updateImportHint() {
    const u = ACCOUNT.user();
    const pending = pendingImport();
    const hint = $('#importHint');
    if (!hint) return;
    if (u && pending.length > 0) {
      hint.hidden = false;
      hint.textContent = 'This device has ' + pending.length + ' old result' +
        (pending.length === 1 ? '' : 's') + ' for you. Open My results to save them to your account.';
    } else {
      hint.hidden = true;
    }
  }
  function renderImportBox() {
    const box = $('#importBox');
    if (!box) return;
    const pending = pendingImport();
    if (pending.length === 0) {
      box.hidden = true;
      return;
    }
    $('#importText').textContent = 'This device has ' + pending.length + ' old result' +
      (pending.length === 1 ? '' : 's') + ' saved without an account. Save them to your account one time.';
    box.hidden = false;
  }
  async function doImport() {
    const u = ACCOUNT.user();
    const pending = pendingImport();
    if (!u || pending.length === 0) return;
    const btn = $('#importBtn');
    btn.disabled = true;
    btn.textContent = 'Saving…';
    let sent = 0;
    for (let i = 0; i < pending.length; i++) {
      const out = await ACCOUNT.insertResult(toRow(pending[i], u.id));
      pending[i].account = u.id;             /* do not offer it again */
      if (out.ok) sent++;
    }
    persist();
    ACCOUNT.markImported(u.id);
    btn.disabled = false;
    btn.textContent = 'Save my old results to my account';
    $('#importBox').hidden = true;
    updateImportHint();
    await renderAccountHistory();
    $('#historyNote').textContent = (sent === pending.length)
      ? 'Your old results are in your account now.'
      : 'Some old results are still on this device only. They go up when the internet is back.';
  }

  /* ---------------- printable report and certificate ---------------- */
  function updateReportControls() {
    const plan = planNow();
    const canPrint = !!plan.printableReport && !plan.guest;
    const fr = $('#finishReports');
    if (fr) fr.hidden = !canPrint;
    const hr = $('#historyReports');
    if (hr) hr.hidden = !canPrint;
    const note = $('#historyPlanNote');
    if (note) {
      note.hidden = canPrint;
      note.textContent = canPrint ? '' : 'Printable progress report and certificate are in the unlocked plan.';
    }
  }

  function printRowsFromAccount(rows) {
    return rows.map(function (r) {
      const adult = r.mode === 'adult';
      const total = Number(r.total) || 25;
      const score = Number(r.score) || 0;
      const iq = (r.iq_score === null || r.iq_score === undefined) ? iqScale(score, total) : Number(r.iq_score);
      const band = r.band || bandFor(score, total, adult).name;
      return {
        when: r.taken_at, adult: adult, total: total, score: score, iq: iq, band: band,
        seconds: Number(r.seconds) || 0, topics: r.topics || {}
      };
    }).sort(function (a, b) { return new Date(b.when) - new Date(a.when); });
  }

  function printRowsFromLocal(rows) {
    return rows.map(function (r) {
      const adult = r.mode === 'adult';
      const total = Number(r.total) || 25;
      const score = Number(r.score) || 0;
      const topics = {};
      (r.byCat || []).forEach(function (c) { topics[c.id] = Number(c.got) || 0; });
      return {
        when: r.date, adult: adult, total: total, score: score,
        iq: iqScale(score, total), band: bandFor(score, total, adult).name,
        seconds: Math.round((Number(r.ms) || 0) / 1000), topics: topics
      };
    }).sort(function (a, b) { return new Date(b.when) - new Date(a.when); });
  }

  function printHtml(kind, name, rows) {
    const plan = planNow();
    const stamp = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
    let best = rows[0];
    rows.forEach(function (r) { if (Number(r.iq) > Number(best.iq)) best = r; });
    if (kind === 'cert') {
      return '<div class="printsheet"><div class="cert">' +
        '<p class="cert-kicker">Brain Storm</p>' +
        '<h1>Certificate of Achievement</h1>' +
        '<p>This certificate is given to</p>' +
        '<div class="cert-name">' + esc(name) + '</div>' +
        '<p class="cert-score">Best IQ score: ' + esc(best.iq) + ' (' + esc(best.score) + '/' + esc(best.total) + ')</p>' +
        '<p>Tests completed: ' + rows.length + ' · ' + esc(stamp) + '</p>' +
        '<p>Plan: ' + (plan.plan === 'unlocked' ? 'Unlocked' : 'Free trial') + '</p>' +
        '<div class="cert-sign">Farhan Kazi · Brain Storm</div>' +
        '<p style="font-size:11px;color:#64748b">This score is an estimate for fun and practice. It is not a clinical IQ test.</p>' +
      '</div></div>';
    }
    let table = '<table><thead><tr><th>Date</th><th>Test</th><th>Score</th><th>IQ</th><th>Band</th><th>Time</th></tr></thead><tbody>';
    rows.forEach(function (r) {
      const d = new Date(r.when);
      const when = isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
      table += '<tr><td>' + esc(when) + '</td><td>' + (r.adult ? 'Pro (18+)' : 'Junior') + ' · ' + esc(r.total) + ' Q</td>' +
        '<td>' + esc(r.score) + '/' + esc(r.total) + '</td><td>' + esc(r.iq) + '</td><td>' + esc(r.band) + '</td><td>' + esc(secsText(r.seconds)) + '</td></tr>';
    });
    table += '</tbody></table>';
    let topicHtml = '';
    const latest = rows[0];
    if (latest && latest.topics && typeof latest.topics === 'object') {
      const keys = Object.keys(latest.topics);
      if (keys.length > 0) {
        topicHtml = '<h2>Latest test topics</h2><table><thead><tr><th>Topic</th><th>Right</th></tr></thead><tbody>';
        IQ_CATS.forEach(function (c) {
          if (Object.prototype.hasOwnProperty.call(latest.topics, c.id)) {
            topicHtml += '<tr><td>' + esc(c.name) + '</td><td>' + esc(latest.topics[c.id]) + ' / 5</td></tr>';
          }
        });
        topicHtml += '</tbody></table>';
      }
    }
    return '<div class="printsheet">' +
      '<h1>Brain Storm Progress Report</h1>' +
      '<p><b>Name:</b> ' + esc(name) + ' · <b>Plan:</b> ' + (plan.plan === 'unlocked' ? 'Unlocked' : 'Free trial') + ' · <b>Date:</b> ' + esc(stamp) + '</p>' +
      '<p><b>Tests completed:</b> ' + rows.length + ' · <b>Best IQ:</b> ' + esc(best.iq) + ' · <b>Latest test:</b> ' + esc(rows[0].iq) + '</p>' +
      '<p style="font-size:11px;color:#64748b">Practice report for fun. This IQ score is an estimate and not a clinical IQ test.</p>' +
      table + topicHtml +
    '</div>';
  }

  async function printDoc(kind) {
    const plan = planNow();
    if (!plan.printableReport || plan.guest) return;
    const u = ACCOUNT.user();
    let rows = [];
    if (u) {
      const out = await ACCOUNT.listResults();
      if (out.ok) rows = printRowsFromAccount(out.rows);
      else rows = printRowsFromLocal(localFor(u.display_name || u.username));
    }
    if (rows.length === 0) {
      const note = $('#historyNote');
      if (note) note.textContent = 'Take a test first, then print your report.';
      return;
    }
    const name = u ? (u.display_name || u.username) : (store.name || 'Brain Storm player');
    const area = $('#printArea');
    if (!area) return;
    area.innerHTML = printHtml(kind, name, rows);
    document.body.classList.add('printing');
    setTimeout(function () { window.print(); }, 40);
  }

  window.addEventListener('afterprint', function () { document.body.classList.remove('printing'); });

  /* ---------------- open screens ---------------- */
  async function openHistory() {
    const u = ACCOUNT.user();
    $('#importBox').hidden = true;
    $('#historyNote').textContent = '';
    $('#historyWho').textContent = '';

    if (u) {
      $('#nameFilter').hidden = true;
      $('#historyWho').textContent = 'Signed in as ' + (u.display_name || u.username) + ' (' + u.username + ').';
      $('#historyFoot').textContent = 'Results come from your account, so they show on every device.';
      show('history');
      await renderAccountHistory();
      renderImportBox();
    } else {
      $('#historyWho').textContent = '';
      $('#historyFoot').textContent = 'Saved on this device only. Sign in to keep results on every device.';
      renderGuestHistory();
      show('history');
    }
  }

  function renderAccount() {
    const u = ACCOUNT.user();
    if (!u) { show('start'); return; }
    $('#accWho').textContent = 'Username: ' + u.username + ' · Name: ' + (u.display_name || '—');
    $('#accSince').textContent = u.created_at ? 'Joined ' + dateText(u.created_at) : '';
    $('#adminBlock').hidden = !u.is_admin;
    $('#newName').value = u.display_name || '';
    $('#nameHint').textContent = '';
    $('#passHint').textContent = '';
    $('#currentPass').value = '';
    $('#newPass').value = '';
    $('#newPass2').value = '';
    const current = ACCOUNT.currentEmail();
    $('#recoverEmailCurrent').textContent = current ? 'Current email: ' + current : 'No recovery email yet.';
    $('#recoverEmailInput').value = current;
    $('#recoverEmailPass').value = '';
    $('#recoverEmailHint').textContent = '';
    show('account');
    loadMyClassBox();
  }

  /* ---------------- my class (kid account) ---------------- */
  async function loadMyClassBox() {
    const hint = $('#myClassHint');
    const joined = $('#myClassJoined');
    const join = $('#myClassJoin');
    if (!hint || !joined || !join) return;
    hint.textContent = 'Loading your class…';
    joined.hidden = true;
    join.hidden = true;
    $('#leaveClassHint').textContent = '';
    $('#joinClassHint').textContent = '';
    const out = await ACCOUNT.myClass();
    if (!out.ok) {
      hint.textContent = out.error;
      return;
    }
    if (out.cls) {
      hint.textContent = '';
      joined.hidden = false;
      join.hidden = true;
      $('#myClassInfo').textContent = 'Class: ' + out.cls.className + ' · Teacher: @' + out.cls.teacherUsername;
    } else {
      hint.textContent = 'You are not in a class yet. Type the code from your teacher to join.';
      joined.hidden = true;
      join.hidden = false;
    }
  }

  async function joinClassFromAccount() {
    const input = $('#classCodeInput');
    const hint = $('#joinClassHint');
    const code = input.value.trim();
    if (!code) { hint.textContent = 'Type the class code first.'; return; }
    const btn = $('#joinClassBtn');
    btn.disabled = true;
    hint.textContent = 'Joining…';
    const out = await ACCOUNT.joinClass(code);
    btn.disabled = false;
    if (!out.ok) { hint.textContent = out.error; return; }
    input.value = '';
    await loadMyClassBox();
    $('#myClassHint').textContent = 'You joined ' + out.className + '.';
  }

  async function leaveClassFromAccount() {
    const hint = $('#leaveClassHint');
    if (!window.confirm('Leave your class? You can join again with the class code.')) return;
    const btn = $('#leaveClassBtn');
    btn.disabled = true;
    hint.textContent = 'Leaving…';
    const out = await ACCOUNT.leaveClass();
    btn.disabled = false;
    if (!out.ok) { hint.textContent = out.error; return; }
    await loadMyClassBox();
    $('#myClassHint').textContent = 'You left the class.';
  }

  /* ---------------- small helpers ---------------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ---------------- account actions ---------------- */
  async function saveName() {
    const hint = $('#nameHint');
    const value = $('#newName').value.trim();
    if (!value) { hint.textContent = 'Please type your name.'; return; }
    const btn = $('#nameBtn');
    btn.disabled = true;
    hint.textContent = 'Saving…';
    const out = await ACCOUNT.changeName(value);
    btn.disabled = false;
    if (!out.ok) { hint.textContent = out.error; return; }
    hint.textContent = 'Your name is new.';
    $('#newName').value = out.name;
    const u = ACCOUNT.user();
    if (u) {
      $('#accWho').textContent = 'Username: ' + u.username + ' · Name: ' + (u.display_name || '—');
      $('#helloName').textContent = 'Hi ' + (u.display_name || u.username) + ' 👋';
    }
  }

  async function savePassword() {
    const current = $('#currentPass').value;
    const a = $('#newPass').value;
    const b = $('#newPass2').value;
    const hint = $('#passHint');
    if (a.length < 6) { hint.textContent = 'Use at least 6 marks for the new password.'; return; }
    if (a !== b) { hint.textContent = 'The two passwords are not the same.'; return; }
    if (!current) { hint.textContent = 'Type your current password to change your password.'; return; }
    const btn = $('#passBtn');
    btn.disabled = true;
    hint.textContent = 'Saving…';
    const out = await ACCOUNT.changePassword(a, current);
    btn.disabled = false;
    if (!out.ok) { hint.textContent = out.error; return; }
    hint.textContent = 'Your password is new. Write it down somewhere safe.';
    $('#currentPass').value = '';
    $('#newPass').value = '';
    $('#newPass2').value = '';
  }

  async function saveRecoveryEmail() {
    const email = $('#recoverEmailInput').value.trim();
    const password = $('#recoverEmailPass').value;
    const hint = $('#recoverEmailHint');
    if (!ACCOUNT.emailLooksOk(email)) { hint.textContent = 'Type a valid email address.'; return; }
    if (!password) { hint.textContent = 'Type your current password to change your recovery email.'; return; }
    const btn = $('#recoverEmailBtn');
    btn.disabled = true;
    hint.textContent = 'Saving…';
    const out = await ACCOUNT.setRecoveryEmail(email, password);
    btn.disabled = false;
    if (!out.ok) { hint.textContent = out.error; return; }
    $('#recoverEmailPass').value = '';
    if (out.pending) {
      hint.textContent = 'Check your email for a confirmation link. Open the link, then sign in with your email address from now on.';
    } else {
      hint.textContent = 'Saved. Sign in with this email address from now on. You can also use Google with the same email.';
      $('#recoverEmailCurrent').textContent = 'Current email: ' + out.email;
    }
  }

  /* ---------------- keyboard ---------------- */
  function keys(e) {
    if ($('#quiz').hidden) return;
    if (e.key >= '1' && e.key <= '4') {
      const btns = $$('#qOptions .opt');
      const b = btns[Number(e.key) - 1];
      if (b) b.click();
    } else if (e.key === 'Enter' || e.key === 'ArrowRight') {
      nextQuestion();
    }
  }

  /* ---------------- boot ---------------- */
  function init() {
    $('#minutesLine').textContent = IQ_MINUTES + ' minutes';
    $('#minutesLineGuest').textContent = IQ_MINUTES + ' minutes';
    $('#nameInput').value = store.name || '';
    $('#usernameInput').value = lastUsername();

    /* auth form */
    $('#tabSignIn').addEventListener('click', function () { setAuthTab('in'); });
    $('#tabSignUp').addEventListener('click', function () { setAuthTab('up'); });
    $('#authForm').addEventListener('submit', submitAuth);
    $('#googleBtn').addEventListener('click', function () {
      ACCOUNT.startGoogle('recover.html?flow=google&next=iq.html');
    });
    $('#usernameInput').addEventListener('input', function () { setAuthHint(''); });
    $('#passwordInput').addEventListener('input', function () { setAuthHint(''); });
    $('#nameInput').addEventListener('input', function () { setAuthHint(''); });
    $('#guestBtn').addEventListener('click', function () {
      guestMode = true;
      refreshChrome();
      $('#guestNameInput').focus();
    });
    $('#signInFromGuest').addEventListener('click', function () {
      guestMode = false;
      refreshChrome();
      $('#usernameInput').focus();
    });

    /* member buttons */
    $('#startBtn').addEventListener('click', function () { startTest(); });
    $('#resultsBtn').addEventListener('click', openHistory);
    $('#accountBtn').addEventListener('click', renderAccount);
    $('#accountBack').addEventListener('click', function () {
      if (ACCOUNT.user()) { refreshChrome(); show('start'); } else show('start');
    });
    $('#signOutBtn').addEventListener('click', doSignOut);

    /* guest buttons */
    $('#guestStartBtn').addEventListener('click', function () { startTest(); });
    $('#guestNameInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') startTest(); });
    $('#guestResultsBtn').addEventListener('click', openHistory);

    /* quiz */
    $('#nextBtn').addEventListener('click', nextQuestion);
    $('#againBtn').addEventListener('click', function () {
      refreshChrome();
      show('start');
    });
    $('#historyFromFinish').addEventListener('click', openHistory);
    $('#historyBack').addEventListener('click', function () {
      if (dealt.length && finished) show('finish');
      else { refreshChrome(); show('start'); }
    });
    $('#nameFilter').addEventListener('change', function () { renderGuestName(this.value); });

    /* account actions */
    $('#nameBtn').addEventListener('click', saveName);
    $('#passBtn').addEventListener('click', savePassword);
    $('#recoverEmailBtn').addEventListener('click', saveRecoveryEmail);
    $('#importBtn').addEventListener('click', doImport);
    $('#joinClassBtn').addEventListener('click', joinClassFromAccount);
    $('#leaveClassBtn').addEventListener('click', leaveClassFromAccount);
    $('#classCodeInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); joinClassFromAccount(); }
    });

    /* plan, parent gate and printable report */
    $('#planLockBtn').addEventListener('click', function () {
      if (this.dataset.guest === '1') {
        guestMode = false;
        refreshChrome();
        $('#usernameInput').focus();
        return;
      }
      if (typeof PLAN_UI !== 'undefined') PLAN_UI.openGate();
    });
    $('#printReportBtn').addEventListener('click', function () { printDoc('report'); });
    $('#printCertBtn').addEventListener('click', function () { printDoc('cert'); });
    $('#historyPrintReport').addEventListener('click', function () { printDoc('report'); });
    $('#historyPrintCert').addEventListener('click', function () { printDoc('cert'); });
    if (typeof PLAN_UI !== 'undefined') PLAN_UI.onChange(function () { applyPlan(); });

    document.addEventListener('keydown', keys);

    /* mode: kids test or adults 18+ test. ?mode=adult opens the adult test. */
    try {
      const query = new URLSearchParams(window.location.search);
      adultMode = query.get('mode') === 'adult';
    } catch (e) { adultMode = false; }
    $('#modeKid').addEventListener('click', function () { setMode(false, true); });
    $('#modeAdult').addEventListener('click', function () { setMode(true, true); });
    setMode(adultMode, false);

    const total = IQ_BANK.length;
    const line = total + ' questions in the bank, 5 from each topic in every test.';
    $('#bankLine') && ($('#bankLine').textContent = line);
    setAuthTab('in');
    refreshChrome();

    /* pick up an existing session */
    if (ACCOUNT.isSignedIn()) {
      ACCOUNT.ensureFresh().then(function () {
        return ACCOUNT.loadProfile();
      }).then(function () {
        if (isTeacherUser(ACCOUNT.user())) {
          window.location.href = 'class.html';
          return new Promise(function () {});
        }
        return ACCOUNT.flush();
      }).then(function () {
        if (typeof PLAN_UI !== 'undefined') return PLAN_UI.refresh();
      }).then(function () {
        return refreshTestsToday();
      }).then(function () {
        rememberUsername();
        refreshChrome();
        show('start');
      }).catch(function () {
        refreshChrome();
        show('start');
      });
    } else {
      if (typeof PLAN_UI !== 'undefined') {
        PLAN_UI.refresh().then(function () { refreshChrome(); show('start'); });
      } else {
        show('start');
      }
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
