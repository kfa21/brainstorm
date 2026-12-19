/* =========================================================
   Brain Storm teacher class page (class.html)
   Every database call goes through teacher-only functions.
   The database checks the signed-in account is the class
   teacher (or an admin). Trial accounts see at most 3 kids.
   ========================================================= */
(function () {
  'use strict';

  const $ = function (s) { return document.querySelector(s); };
  const state = {
    classes: [],
    selectedId: null,
    overview: null,
    kids: [],
    currentKid: null
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function todayStr() {
    const x = new Date();
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  }
  function dateText(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function dateTimeText(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ' ' +
      d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  }
  function secsText(seconds) {
    const s = Math.max(0, Math.round(Number(seconds) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m === 0 ? r + 's' : m + 'm ' + (r < 10 ? '0' : '') + r + 's';
  }
  function planLabel(k) {
    if (k.plan === 'unlocked') return 'Unlocked';
    if (k.plan === 'trial') return 'Trial';
    return 'Free';
  }
  function isTeacher(u) {
    return !!(u && (u.role === 'teacher' || u.role === 'centre'));
  }

  /* ---------------- gate ---------------- */
  function showGate(message) {
    $('#classPanel').hidden = true;
    $('#classGate').hidden = false;
    const signed = ACCOUNT.isSignedIn();
    $('#classGateSignOutRow').hidden = !signed;
    $('#classSignOut').hidden = !signed;
    $('#classWho').hidden = true;
    if (message) $('#gateText').textContent = message;
  }

  function showPanel() {
    $('#classGate').hidden = true;
    $('#classPanel').hidden = false;
    const u = ACCOUNT.user();
    $('#classSignOut').hidden = false;
    $('#classWho').hidden = false;
    $('#classWho').textContent = '👩‍🏫 ' + ((u && (u.username || u.display_name)) || 'Teacher');
  }

  async function checkSession() {
    if (!ACCOUNT.isSignedIn()) {
      showGate('Sign in with your teacher or centre account.');
      return;
    }
    await ACCOUNT.ensureFresh();
    await ACCOUNT.loadProfile();
    const u = ACCOUNT.user();
    if (!u) {
      showGate('Sign in with your teacher or centre account.');
      return;
    }
    if (u.is_admin && !isTeacher(u)) {
      showGate('You are signed in as the site owner. Use the admin page for owner tools and licences.');
      return;
    }
    if (!isTeacher(u)) {
      await ACCOUNT.signOut();
      showGate('This is a kid account. The class page is for teacher and centre accounts. Sign in with a teacher account, or go back to the games.');
      return;
    }
    showPanel();
    await loadAll();
  }

  async function submitSignIn(e) {
    if (e) e.preventDefault();
    const username = $('#classUsername').value.trim();
    const password = $('#classPassword').value;
    const hint = $('#classAuthHint');
    const btn = $('#classSignBtn');
    if (!username) { hint.textContent = 'Please type your teacher username or email.'; return; }
    if (!password) { hint.textContent = 'Please type your password.'; return; }
    hint.textContent = '';
    btn.disabled = true;
    btn.textContent = 'Signing in…';
    const out = await ACCOUNT.signIn(username, password);
    btn.disabled = false;
    btn.textContent = 'Sign in';
    if (!out.ok) { hint.textContent = out.error; return; }
    $('#classPassword').value = '';
    await checkSession();
  }

  async function signOut() {
    await ACCOUNT.signOut();
    $('#classUsername').value = '';
    $('#classPassword').value = '';
    $('#classAuthHint').textContent = '';
    showGate('Signed out. Sign in again to open your class page.');
  }

  /* ---------------- classes ---------------- */
  async function loadAll() {
    const note = $('#classSqlNote');
    const out = await ACCOUNT.teacherClasses();
    if (!out.ok) {
      state.classes = [];
      state.selectedId = null;
      $('#createCard').hidden = true;
      $('#classView').hidden = true;
      $('#noClassesNote').hidden = true;
      if (out.needsSql) {
        note.hidden = false;
        note.textContent = out.error;
      } else {
        note.hidden = true;
        $('#createCard').hidden = false;
        $('#createHint').textContent = out.error;
      }
      return;
    }
    note.hidden = true;
    $('#createCard').hidden = false;
    state.classes = out.classes || [];
    renderClassSelect();
    if (state.classes.length === 0) {
      $('#classView').hidden = true;
      $('#noClassesNote').hidden = false;
      return;
    }
    $('#noClassesNote').hidden = true;
    $('#classView').hidden = false;
    if (!state.classes.some(function (c) { return c.id === state.selectedId; })) {
      state.selectedId = state.classes[0].id;
    }
    renderClassSelect();
    await loadSelected();
  }

  function renderClassSelect() {
    const sel = $('#classSelect');
    sel.innerHTML = '';
    state.classes.forEach(function (c) {
      const o = document.createElement('option');
      o.value = c.id;
      o.textContent = c.name + ' (' + c.code + ')';
      if (c.id === state.selectedId) o.selected = true;
      sel.appendChild(o);
    });
  }

  function selectedClass() {
    for (let i = 0; i < state.classes.length; i++) {
      if (state.classes[i].id === state.selectedId) return state.classes[i];
    }
    return null;
  }

  async function loadSelected() {
    const cls = selectedClass();
    if (!cls) return;
    closeKid();
    const day = todayStr();
    const results = await Promise.all([
      ACCOUNT.teacherClassOverview(cls.id, day),
      ACCOUNT.teacherClassKids(cls.id, day)
    ]);
    const ov = results[0];
    const kd = results[1];
    if (!ov.ok) {
      $('#kidsHint').textContent = ov.error;
      state.kids = [];
      renderKids();
      return;
    }
    if (!kd.ok) {
      $('#kidsHint').textContent = kd.error;
      state.kids = [];
      renderKids();
      return;
    }
    state.overview = ov.overview;
    state.kids = kd.kids || [];
    paintOverview();
    paintKidsHint();
    renderKids();
  }

  function paintOverview() {
    const o = state.overview;
    if (!o) return;
    $('#className').textContent = o.name;
    $('#classCode').textContent = o.code;
    $('#copyHint').textContent = 'Give this code to your kids. They sign in, open Account and type it in the My class box.';
    $('#tileKids').textContent = String(o.kidCount);
    $('#tileActive').textContent = String(o.activeToday);
    $('#tileCheckins').textContent = String(o.checkinsToday);
    $('#tilePlayed').textContent = String(o.gamesTestsToday);
    const note = $('#licenceNote');
    note.hidden = false;
    if (o.licensed) {
      note.textContent = 'Centre licence active until ' + dateText(o.licenceUntil) + '. All kids and class features are open.';
      note.className = 'licencenote is-licensed';
    } else {
      note.textContent = 'Trial: no centre licence yet. You can see up to 3 kids. Contact the site owner for a yearly licence to show all 30 kids and unlock full features for the class.';
      note.className = 'licencenote';
    }
  }

  function paintKidsHint() {
    const o = state.overview;
    if (!o) return;
    if (!o.licensed) {
      if (o.kidCount > state.kids.length) {
        $('#kidsHint').textContent = 'Trial: showing ' + state.kids.length + ' of ' + o.kidCount +
          ' kids. A centre licence shows all 30 kids and unlocks full features for the class.';
      } else {
        $('#kidsHint').textContent = 'Trial: you can see up to 3 kids. A centre licence shows all 30 kids and unlocks full features for the class.';
      }
    } else {
      $('#kidsHint').textContent = 'All kids in this class. The centre licence unlocks the full Kids IQ test, full history and printable reports for them.';
    }
  }

  async function createClass() {
    const input = $('#newClassName');
    const hint = $('#createHint');
    const name = input.value.trim();
    if (!name) { hint.textContent = 'Please type a class name.'; return; }
    const btn = $('#createClassBtn');
    btn.disabled = true;
    btn.textContent = 'Making class…';
    hint.textContent = '';
    const out = await ACCOUNT.createClass(name);
    btn.disabled = false;
    btn.textContent = 'Make class';
    if (!out.ok) { hint.textContent = out.error; return; }
    input.value = '';
    state.selectedId = out.cls.id;
    await loadAll();
    $('#createHint').textContent = 'Class made. Give the code ' + out.cls.code + ' to your kids.';
  }

  function renderKids() {
    const body = $('#classKidsBody');
    body.innerHTML = '';
    if (state.kids.length === 0) {
      const tr = document.createElement('tr');
      tr.innerHTML = '<td colspan="8" class="empty">No kid has joined this class yet. Give them the class code.</td>';
      body.appendChild(tr);
      return;
    }
    state.kids.forEach(function (k) {
      const tr = document.createElement('tr');
      const name = k.displayName || k.username;
      tr.innerHTML =
        '<td><div class="kidmain"><b>' + esc(name) + '</b><small>@' + esc(k.username) + '</small></div></td>' +
        '<td><span class="planpill plan-' + esc(k.plan) + '">' + esc(planLabel(k)) + '</span></td>' +
        '<td>' + (Number(k.overallScore) || 0) + '</td>' +
        '<td>' + (Number(k.pointsToday) || 0) + '</td>' +
        '<td>' + (k.checkedInToday ? 'Yes' : 'No') + '</td>' +
        '<td>' + esc(dateTimeText(k.lastActivity)) + '</td>' +
        '<td>' + (k.bestIq == null ? '—' : esc(k.bestIq)) + '</td>' +
        '<td class="kidactions">' +
          '<button class="tinybtn" type="button" data-act="view" data-id="' + esc(k.id) + '">View results</button>' +
          '<button class="tinybtn danger" type="button" data-act="remove" data-id="' + esc(k.id) + '">Remove</button>' +
        '</td>';
      body.appendChild(tr);
    });
  }

  function kidById(id) {
    for (let i = 0; i < state.kids.length; i++) {
      if (String(state.kids[i].id) === String(id)) return state.kids[i];
    }
    return null;
  }

  async function onKidsClick(e) {
    const btn = e.target && e.target.closest ? e.target.closest('button[data-act]') : null;
    if (!btn) return;
    const kid = kidById(btn.getAttribute('data-id'));
    if (!kid) return;
    const act = btn.getAttribute('data-act');
    if (act === 'view') {
      openKid(kid);
    } else if (act === 'remove') {
      const name = kid.displayName || kid.username;
      if (!window.confirm('Remove ' + name + ' from this class? They can join again with the class code.')) return;
      btn.disabled = true;
      const out = await ACCOUNT.teacherRemoveKid(state.selectedId, kid.id);
      btn.disabled = false;
      if (!out.ok) { $('#kidsHint').textContent = out.error; return; }
      if (state.currentKid && String(state.currentKid.id) === String(kid.id)) closeKid();
      await loadSelected();
      $('#kidsHint').textContent = name + ' is removed from this class.';
    }
  }

  /* ---------------- one kid's results ---------------- */
  async function openKid(k) {
    state.currentKid = k;
    const name = k.displayName || k.username;
    $('#classKidResultsName').textContent = name + ' (@' + k.username + ') · ' + planLabel(k);
    $('#classKidResultsBody').innerHTML = '<tr><td colspan="6" class="empty">Loading results…</td></tr>';
    $('#classKidResultsHint').textContent = '';
    $('#classKidResults').hidden = false;
    $('#classKidResults').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    const out = await ACCOUNT.teacherKidResults(k.id);
    if (!out.ok) {
      $('#classKidResultsBody').innerHTML = '';
      $('#classKidResultsHint').textContent = out.error;
      return;
    }
    if (out.rows.length === 0) {
      $('#classKidResultsBody').innerHTML = '<tr><td colspan="6" class="empty">No finished test yet.</td></tr>';
      return;
    }
    const body = $('#classKidResultsBody');
    body.innerHTML = '';
    out.rows.forEach(function (r) {
      const tr = document.createElement('tr');
      const iq = (r.iq_score === null || r.iq_score === undefined) ? '—' : r.iq_score;
      tr.innerHTML =
        '<td>' + esc(dateTimeText(r.taken_at)) + '</td>' +
        '<td>' + (r.mode === 'adult' ? 'Pro (18+)' : 'Junior') + ' · ' + esc(r.total) + ' Q</td>' +
        '<td>' + esc(r.score) + '/' + esc(r.total) + '</td>' +
        '<td>' + esc(iq) + '</td>' +
        '<td>' + esc(r.band || '—') + '</td>' +
        '<td>' + esc(secsText(r.seconds)) + '</td>';
      body.appendChild(tr);
    });
  }

  function closeKid() {
    state.currentKid = null;
    $('#classKidResults').hidden = true;
    $('#classKidResultsHint').textContent = '';
  }

  /* ---------------- copy class code ---------------- */
  async function copyCode() {
    const code = $('#classCode').textContent.trim();
    if (!code) return;
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(code);
        ok = true;
      }
    } catch (e) { ok = false; }
    if (!ok) {
      try {
        const area = document.createElement('textarea');
        area.value = code;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        ok = document.execCommand('copy');
        document.body.removeChild(area);
      } catch (e) { ok = false; }
    }
    $('#copyHint').textContent = ok
      ? 'Code copied: ' + code + '. Give it to your kids. They sign in, open Account and type it in the My class box.'
      : 'Could not copy. The class code is ' + code + '.';
  }

  /* ---------------- CSV export ---------------- */
  function csvCell(v) {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    if (/[",\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  function exportCsv() {
    if (state.kids.length === 0) {
      $('#kidsHint').textContent = 'No kids to export yet.';
      return;
    }
    const header = ['username', 'display_name', 'plan', 'overall_score', 'points_today',
      'checked_in_today', 'last_activity', 'best_kids_iq'];
    const lines = [header.join(',')];
    state.kids.forEach(function (k) {
      lines.push([
        k.username, k.displayName || '', planLabel(k).toLowerCase(),
        Number(k.overallScore) || 0, Number(k.pointsToday) || 0,
        k.checkedInToday ? 'yes' : 'no', k.lastActivity || '',
        k.bestIq == null ? '' : k.bestIq
      ].map(csvCell).join(','));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const cls = selectedClass();
    a.href = url;
    a.download = 'brainstorm-class-' + ((cls && cls.code) || 'list') + '-' + todayStr() + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  /* ---------------- boot ---------------- */
  function init() {
    $('#classSignForm').addEventListener('submit', submitSignIn);
    $('#classGoogleBtn').addEventListener('click', function () {
      ACCOUNT.startGoogle('recover.html?flow=google&next=class.html');
    });
    $('#classSignOut').addEventListener('click', signOut);
    $('#classGateSignOut').addEventListener('click', signOut);
    $('#classRefresh').addEventListener('click', loadAll);
    $('#createClassBtn').addEventListener('click', createClass);
    $('#newClassName').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); createClass(); }
    });
    $('#classSelect').addEventListener('change', function () {
      state.selectedId = this.value;
      loadSelected();
    });
    $('#copyCodeBtn').addEventListener('click', copyCode);
    $('#classCsv').addEventListener('click', exportCsv);
    $('#classKidsBody').addEventListener('click', onKidsClick);
    $('#classKidBack').addEventListener('click', closeKid);
    const u = ACCOUNT.user();
    if (u && u.username) $('#classUsername').value = u.username;
    checkSession().catch(function () {
      showGate('Could not check the sign-in. Try again when you are online.');
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
