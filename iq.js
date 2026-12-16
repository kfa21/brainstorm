/* =========================================================
   Brain Storm IQ test — page logic
   ========================================================= */
(function () {
  'use strict';

  const $ = function (sel, root) { return (root || document).querySelector(sel); };
  const $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  const SAVE_KEY = 'brainstorm_iq_v1';

  /* ---------------- saved data (browser only) ---------------- */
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
  let dealt = [];        // 25 dealt questions with shuffled options
  let answers = [];      // chosen option index per question, or null
  let idx = 0;           // current question
  let startedAt = 0;     // ms timestamp
  let endsAt = 0;        // ms timestamp for the countdown
  let tickId = null;
  let finished = false;
  let playerName = '';

  /* ---------------- helpers ---------------- */
  function show(id) {
    ['start', 'quiz', 'finish', 'history'].forEach(function (s) {
      const node = $('#' + s);
      if (node) node.hidden = (s !== id);
    });
    /* the countdown pill only belongs to the test screen */
    const pill = $('#timerPill');
    if (pill) pill.hidden = (id === 'finish' || id === 'history');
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

  /* ---------------- name + start ---------------- */
  function startTest() {
    const input = $('#nameInput');
    const name = (input.value || '').trim().replace(/\s+/g, ' ');
    if (!name) {
      input.classList.add('shake');
      setTimeout(function () { input.classList.remove('shake'); }, 400);
      input.focus();
      $('#startHint').textContent = 'Please type your name first.';
      return;
    }
    playerName = name;
    store.name = name;
    persist();

    dealt = iqDeal(IQ_BANK);
    answers = dealt.map(function () { return null; });
    idx = 0;
    finished = false;
    startedAt = Date.now();
    $('#startHint').textContent = '';
    show('quiz');
    startTimer();
    renderQuestion();
  }

  /* ---------------- countdown for the whole test ---------------- */
  function startTimer() {
    endsAt = Date.now() + IQ_MINUTES * 60000;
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
  function finishTest(timeUp) {
    if (finished) return;
    finished = true;
    stopTimer();

    const now = Date.now();
    const takenMs = timeUp
      ? IQ_MINUTES * 60000
      : Math.min(now - startedAt, IQ_MINUTES * 60000);

    const res = iqScore(dealt, answers);
    const band = iqBand(res.score, res.total);

    const rec = {
      name: playerName,
      date: new Date(now).toISOString(),
      score: res.score,
      total: res.total,
      ms: takenMs,
      byCat: res.byCat.map(function (c) { return { id: c.id, got: c.got, total: c.total }; })
    };
    store.name = playerName;
    store.results.push(rec);
    if (store.results.length > 200) store.results = store.results.slice(-200);
    persist();

    renderFinish(rec, band, res, timeUp);
    show('finish');
  }

  function renderFinish(rec, band, res, timeUp) {
    $('#finishEmoji').textContent = band.emoji;
    $('#finishScore').textContent = res.score + ' / ' + res.total;
    $('#finishBand').textContent = band.name;
    $('#finishMsg').textContent = band.msg;
    $('#finishTime').textContent = timeUp
      ? 'Time is up. Your answers so far were scored.'
      : 'You finished in ' + iqTakenText(rec.ms) + '.';

    const rows = $('#finishCats');
    rows.innerHTML = '';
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

  /* ---------------- my results ---------------- */
  function renderHistory() {
    const select = $('#nameFilter');
    const names = [];
    store.results.forEach(function (r) {
      if (names.indexOf(r.name) < 0) names.push(r.name);
    });
    select.innerHTML = '';
    if (names.length === 0) {
      $('#historyBody').innerHTML = '<p class="empty">No finished test yet. Take the test once and your result will show here.</p>';
      $('#historyBest').textContent = '–';
      $('#historyCount').textContent = '0';
      $('#historyLast').textContent = '–';
      select.hidden = true;
      return;
    }
    select.hidden = names.length < 2;
    names.forEach(function (n) {
      const o = document.createElement('option');
      o.value = n;
      o.textContent = n;
      select.appendChild(o);
    });
    /* pick the saved name, or the first name that has a result */
    let target = store.name;
    if (names.indexOf(target) < 0) target = names[0];
    select.value = target;
    renderHistoryFor(target);
  }

  function renderHistoryFor(name) {
    const mine = store.results.filter(function (r) { return r.name === name; })
      .sort(function (a, b) { return new Date(b.date) - new Date(a.date); });

    if (mine.length === 0) {
      $('#historyBody').innerHTML = '<p class="empty">No test for this name yet.</p>';
      $('#historyBest').textContent = '–';
      $('#historyCount').textContent = '0';
      $('#historyLast').textContent = '–';
      return;
    }

    let best = mine[0];
    mine.forEach(function (r) { if (r.score > best.score) best = r; });
    $('#historyBest').textContent = best.score + '/' + best.total;
    $('#historyCount').textContent = String(mine.length);
    $('#historyLast').textContent = dateText(mine[0].date);

    const body = $('#historyBody');
    body.innerHTML = '';
    mine.slice(0, 10).forEach(function (r) {
      const band = iqBand(r.score, r.total);
      const row = document.createElement('div');
      row.className = 'histrow';
      row.innerHTML =
        '<span class="histsym">' + band.emoji + '</span>' +
        '<span class="histmain"><b>' + r.score + ' / ' + r.total + '</b>' +
        '<small>' + dateText(r.date) + ' · ' + iqTakenText(r.ms) + '</small></span>' +
        '<span class="histband">' + band.name + '</span>';
      body.appendChild(row);
    });
    if (mine.length > 10) {
      const more = document.createElement('p');
      more.className = 'empty';
      more.textContent = 'Showing the last 10 tests.';
      body.appendChild(more);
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
    $('#nameInput').value = store.name || '';
    $('#nameInput').addEventListener('input', function () { $('#startHint').textContent = ''; });
    $('#nameInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') startTest(); });
    $('#startBtn').addEventListener('click', startTest);
    $('#nextBtn').addEventListener('click', nextQuestion);
    $('#resultsBtn').addEventListener('click', function () {
      $('#nameFilter').value = store.name || '';
      renderHistory();
      show('history');
    });
    $('#historyBack').addEventListener('click', function () {
      if (dealt.length && finished) show('finish');
      else { show('start'); }
    });
    $('#againBtn').addEventListener('click', function () {
      $('#nameInput').value = store.name || playerName;
      show('start');
    });
    $('#historyFromFinish').addEventListener('click', function () {
      $('#nameFilter').value = store.name || '';
      renderHistory();
      show('history');
    });
    $('#nameFilter').addEventListener('change', function () { renderHistoryFor(this.value); });
    document.addEventListener('keydown', keys);

    /* Questions per category, shown on the start screen */
    const total = IQ_BANK.length;
    $('#bankLine').textContent = total + ' questions in the bank, 5 from each topic in every test.';
    show('start');
  }

  document.addEventListener('DOMContentLoaded', init);
})();
