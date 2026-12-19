/* =========================================================
   Brain Storm owner admin page
   Loads the summary and kids list through admin-only database
   functions. The database checks profiles.is_admin on every call.
   ========================================================= */
(function () {
  'use strict';

  const $ = function (s) { return document.querySelector(s); };
  let kids = [];
  let currentKid = null;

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
    if (k.plan === 'trial') {
      const n = PLAN.daysLeft(k.trial_ends_at);
      return 'Trial · ' + n + ' day' + (n === 1 ? '' : 's') + ' left';
    }
    return 'Free';
  }
  function roleSelect(id, role) {
    const roles = ['kid', 'teacher', 'centre'];
    const cur = role || 'kid';
    return '<select class="rolesel" data-role-id="' + esc(id) + '" aria-label="Account role">' +
      roles.map(function (r) {
        return '<option value="' + r + '"' + (r === cur ? ' selected' : '') + '>' + r + '</option>';
      }).join('') +
      '</select>';
  }
  function dateInputValue(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function plus12MonthsStr() {
    const d = new Date();
    const later = new Date(d.getFullYear() + 1, d.getMonth(), d.getDate());
    return later.getFullYear() + '-' + String(later.getMonth() + 1).padStart(2, '0') + '-' + String(later.getDate()).padStart(2, '0');
  }
  function endOfDayIso(dateStr) {
    const parts = String(dateStr || '').split('-').map(Number);
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
    const d = new Date(parts[0], parts[1] - 1, parts[2], 23, 59, 59, 0);
    if (isNaN(d.getTime())) return null;
    return d.toISOString();
  }

  function showGate(message) {
    $('#adminPanel').hidden = true;
    $('#adminGate').hidden = false;
    $('#adminSignOutRow').hidden = !ACCOUNT.isSignedIn();
    if (message) $('#gateText').textContent = message;
    $('#adminWho').hidden = true;
  }

  function showPanel() {
    $('#adminGate').hidden = true;
    $('#adminPanel').hidden = false;
    const u = ACCOUNT.user();
    $('#adminWho').hidden = false;
    $('#adminWho').textContent = '👑 ' + ((u && (u.display_name || u.username)) || 'Admin');
  }

  /* ---------------- sign in / session ---------------- */
  async function checkSession() {
    if (!ACCOUNT.isSignedIn()) {
      showGate('This page is for the site owner only. Sign in with an admin account.');
      return;
    }
    await ACCOUNT.ensureFresh();
    await ACCOUNT.loadProfile();
    const u = ACCOUNT.user();
    if (!u || !u.is_admin) {
      showGate('This account is not an admin. This page is for the site owner only.');
      return;
    }
    showPanel();
    await loadAll();
  }

  async function submitSignIn(e) {
    if (e) e.preventDefault();
    const username = $('#adminUsername').value.trim();
    const password = $('#adminPassword').value;
    const hint = $('#adminAuthHint');
    const btn = $('#adminSignBtn');
    if (!username) { hint.textContent = 'Please type the admin username or email.'; return; }
    if (!password) { hint.textContent = 'Please type the password.'; return; }
    hint.textContent = '';
    btn.disabled = true;
    btn.textContent = 'Signing in…';
    const out = await ACCOUNT.signIn(username, password);
    btn.disabled = false;
    btn.textContent = 'Sign in';
    if (!out.ok) { hint.textContent = out.error; return; }
    $('#adminPassword').value = '';
    await checkSession();
    if (!ACCOUNT.user() || !ACCOUNT.user().is_admin) {
      await ACCOUNT.signOut();
      showGate('This account is not an admin. This page is for the site owner only.');
    }
  }

  async function signOut() {
    await ACCOUNT.signOut();
    $('#adminUsername').value = '';
    $('#adminPassword').value = '';
    showGate('Signed out. Sign in again to open the admin page.');
  }

  /* ---------------- summary tiles ---------------- */
  async function loadSummary() {
    const out = await ACCOUNT.adminSummary(todayStr());
    if (!out.ok) {
      $('#adminHint').textContent = out.error;
      return false;
    }
    const s = out.summary || {};
    $('#tileTotal').textContent = String(Number(s.total_kids) || 0);
    $('#tileUnlocked').textContent = String(Number(s.unlocked_accounts) || 0);
    $('#tileTrial').textContent = String(Number(s.trial_accounts) || 0);
    $('#tileEnding').textContent = String(Number(s.trials_ending_soon) || 0);
    $('#tileCheckins').textContent = String(Number(s.checkins_today) || 0);
    $('#tilePlayed').textContent = String(Number(s.games_tests_today) || 0);
    return true;
  }

  /* ---------------- kids table ---------------- */
  async function loadKids() {
    const out = await ACCOUNT.adminKids(todayStr());
    if (!out.ok) {
      $('#adminHint').textContent = out.error;
      kids = [];
      renderKids();
      return false;
    }
    kids = out.kids || [];
    renderKids();
    return true;
  }

  async function loadAll() {
    $('#adminHint').textContent = 'Loading…';
    $('#kidSearch').value = '';
    $('#kidResults').hidden = true;
    $('#adminListCard').classList.remove('showing-kid');
    currentKid = null;
    const ok1 = await loadSummary();
    const ok2 = await loadKids();
    if (ok1 && ok2) $('#adminHint').textContent = '';
    else if (!ok1 && !ok2) $('#adminHint').textContent = 'The admin data is not ready. Run sql/plan-and-admin.sql in Supabase first.';
    await loadLicences();
    await loadMessages();
  }

  function renderKids() {
    const body = $('#kidsBody');
    const q = String($('#kidSearch').value || '').trim().toLowerCase();
    const list = kids.filter(function (k) {
      if (!q) return true;
      return String(k.username || '').toLowerCase().indexOf(q) >= 0 ||
        String(k.display_name || '').toLowerCase().indexOf(q) >= 0;
    });
    body.innerHTML = '';
    if (list.length === 0) {
      const tr = document.createElement('tr');
      tr.innerHTML = '<td colspan="10" class="empty">' + (kids.length === 0 ? 'No kid account yet.' : 'No kid matches that search.') + '</td>';
      body.appendChild(tr);
      return;
    }
    list.forEach(function (k) {
      const tr = document.createElement('tr');
      tr.className = 'kidtr';
      tr.tabIndex = 0;
      tr.setAttribute('role', 'button');
      const unlocked = k.plan === 'unlocked';
      tr.innerHTML =
        '<td><b>@' + esc(k.username) + '</b></td>' +
        '<td>' + esc(k.display_name || '—') + '</td>' +
        '<td>' + roleSelect(k.id, k.role || 'kid') + '</td>' +
        '<td><span class="planpill plan-' + esc(k.plan) + '">' + esc(planLabel(k)) + '</span></td>' +
        '<td>' + esc(dateText(k.trial_ends_at)) + '</td>' +
        '<td>' + (Number(k.overall_score) || 0) + '</td>' +
        '<td>' + (Number(k.points_today) || 0) + '</td>' +
        '<td>' + esc(dateTimeText(k.last_activity)) + '</td>' +
        '<td>' + (k.checked_in_today ? 'Yes' : 'No') + '</td>' +
        '<td class="kidactions">' +
          '<button class="tinybtn" type="button" data-act="toggle" data-id="' + esc(k.id) + '">' +
            (unlocked ? 'Undo unlock' : 'Mark unlocked') + '</button>' +
          '<button class="tinybtn danger" type="button" data-act="delete" data-id="' + esc(k.id) + '">Delete</button>' +
        '</td>';
      tr.addEventListener('click', function (e) {
        if (e.target && e.target.closest && e.target.closest('button, select')) return;
        openKid(k);
      });
      tr.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          if (e.target && e.target.closest && e.target.closest('button, select')) return;
          e.preventDefault();
          openKid(k);
        }
      });
      body.appendChild(tr);
    });
  }

  function kidById(id) {
    for (let i = 0; i < kids.length; i++) if (String(kids[i].id) === String(id)) return kids[i];
    return null;
  }

  async function onTableClick(e) {
    const btn = e.target && e.target.closest ? e.target.closest('button[data-act]') : null;
    if (!btn) return;
    e.stopPropagation();
    const kid = kidById(btn.getAttribute('data-id'));
    if (!kid) return;
    const act = btn.getAttribute('data-act');
    if (act === 'toggle') {
      const wantUnlocked = kid.plan !== 'unlocked';
      const question = wantUnlocked
        ? 'Mark ' + kid.username + ' as unlocked? Use this after a manual payment.'
        : 'Undo the unlock for ' + kid.username + '? The account goes back to trial or free.';
      if (!window.confirm(question)) return;
      btn.disabled = true;
      const out = await ACCOUNT.adminSetUnlocked(kid.id, wantUnlocked);
      btn.disabled = false;
      if (!out.ok) { $('#adminHint').textContent = out.error; return; }
      await loadAll();
      $('#adminHint').textContent = wantUnlocked
        ? kid.username + ' is unlocked now.'
        : 'The unlock for ' + kid.username + ' is undone.';
    } else if (act === 'delete') {
      if (!window.confirm('Delete ' + kid.username + ' and all of their results? This cannot be undone.')) return;
      btn.disabled = true;
      const out = await ACCOUNT.deleteKid(kid.id);
      btn.disabled = false;
      if (!out.ok) { $('#adminHint').textContent = out.error; return; }
      await loadAll();
      $('#adminHint').textContent = kid.username + ' is deleted.';
    }
  }

  /* ---------------- kid results ---------------- */
  async function openKid(k) {
    currentKid = k;
    $('#kidResultsName').textContent = (k.display_name || k.username) + ' (@' + k.username + ') · ' + planLabel(k);
    $('#kidResultsBody').innerHTML = '<tr><td colspan="6" class="empty">Loading results…</td></tr>';
    $('#kidResultsHint').textContent = '';
    $('#kidResults').hidden = false;
    $('#adminListCard').classList.add('showing-kid');
    $('#kidResults').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    const out = await ACCOUNT.kidResults(k.id);
    if (!out.ok) {
      $('#kidResultsBody').innerHTML = '';
      $('#kidResultsHint').textContent = out.error;
      return;
    }
    if (out.rows.length === 0) {
      $('#kidResultsBody').innerHTML = '<tr><td colspan="6" class="empty">No finished test yet.</td></tr>';
      return;
    }
    const body = $('#kidResultsBody');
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
    currentKid = null;
    $('#kidResults').hidden = true;
    $('#adminListCard').classList.remove('showing-kid');
    $('#kidResultsHint').textContent = '';
  }

  /* ---------------- licences and classes ---------------- */
  let teachers = [];
  let classes = [];

  async function loadLicences() {
    const hint = $('#licenceHint');
    const t = await ACCOUNT.adminTeachers();
    const c = await ACCOUNT.adminClasses();
    if (!t.ok || !c.ok) {
      hint.textContent = t.error || c.error || 'Could not load licences.';
      if (!t.ok) {
        teachers = [];
        $('#teachersBody').innerHTML = '<tr><td colspan="7" class="empty">Licence list is not ready yet.</td></tr>';
      } else {
        teachers = t.teachers || [];
        renderTeachers();
      }
      if (!c.ok) {
        classes = [];
        $('#classesBody').innerHTML = '<tr><td colspan="6" class="empty">Class list is not ready yet.</td></tr>';
      } else {
        classes = c.classes || [];
        renderClasses();
      }
      return;
    }
    hint.textContent = '';
    teachers = t.teachers || [];
    classes = c.classes || [];
    renderTeachers();
    renderClasses();
  }

  function renderTeachers() {
    const body = $('#teachersBody');
    body.innerHTML = '';
    if (teachers.length === 0) {
      body.innerHTML = '<tr><td colspan="7" class="empty">No teacher or centre account yet. Change a kid account to teacher or centre in the kids list above.</td></tr>';
      return;
    }
    teachers.forEach(function (t) {
      const tr = document.createElement('tr');
      const inputVal = dateInputValue(t.centre_until) || plus12MonthsStr();
      let licCell;
      if (!t.centre_until) {
        licCell = '<span class="planpill plan-free">No licence</span>';
      } else {
        licCell = esc(dateText(t.centre_until)) + ' ' +
          '<span class="planpill ' + (t.licensed ? 'plan-unlocked">Active' : 'plan-free">Ended') + '</span>';
      }
      tr.innerHTML =
        '<td><b>@' + esc(t.username) + '</b></td>' +
        '<td>' + esc(t.display_name || '—') + '</td>' +
        '<td>' + roleSelect(t.id, t.role) + '</td>' +
        '<td>' + licCell + '</td>' +
        '<td>' + (Number(t.class_count) || 0) + '</td>' +
        '<td>' + (Number(t.kid_count) || 0) + '</td>' +
        '<td class="kidactions licactions">' +
          '<input type="date" class="licdate" value="' + esc(inputVal) + '" aria-label="Licence end date" />' +
          '<button class="tinybtn" type="button" data-lic="save" data-id="' + esc(t.id) + '">Save date</button>' +
          '<button class="tinybtn" type="button" data-lic="year" data-id="' + esc(t.id) + '">Set 12 months</button>' +
          '<button class="tinybtn danger" type="button" data-lic="end" data-id="' + esc(t.id) + '"' +
            (t.centre_until ? '' : ' disabled') + '>End licence</button>' +
        '</td>';
      body.appendChild(tr);
    });
  }

  function renderClasses() {
    const body = $('#classesBody');
    body.innerHTML = '';
    if (classes.length === 0) {
      body.innerHTML = '<tr><td colspan="6" class="empty">No class yet. Teachers make classes from their class page.</td></tr>';
      return;
    }
    classes.forEach(function (c) {
      const tr = document.createElement('tr');
      const licCell = c.licence_until ? esc(dateText(c.licence_until)) : 'No licence';
      tr.innerHTML =
        '<td><b>' + esc(c.name) + '</b></td>' +
        '<td>' + esc(c.code) + '</td>' +
        '<td>@' + esc(c.teacher_username) + (c.teacher_display_name ? '<br><small>' + esc(c.teacher_display_name) + '</small>' : '') + '</td>' +
        '<td>' + esc(c.teacher_role || '—') + '</td>' +
        '<td>' + (Number(c.kid_count) || 0) + '</td>' +
        '<td>' + licCell + '</td>';
      body.appendChild(tr);
    });
  }

  function teacherById(id) {
    for (let i = 0; i < teachers.length; i++) if (String(teachers[i].id) === String(id)) return teachers[i];
    return null;
  }

  async function onKidsChange(e) {
    const sel = e.target && e.target.closest ? e.target.closest('select.rolesel') : null;
    if (!sel) return;
    const id = sel.getAttribute('data-role-id');
    const role = sel.value;
    const kid = kidById(id);
    if (!kid) return;
    const label = role === 'kid' ? 'a kid account' : (role === 'teacher' ? 'a teacher account' : 'a centre account');
    if (!window.confirm('Change @' + kid.username + ' to ' + label + '? Only an admin can change a role.')) {
      sel.value = kid.role || 'kid';
      return;
    }
    sel.disabled = true;
    const out = await ACCOUNT.adminSetRole(id, role);
    sel.disabled = false;
    if (!out.ok) { $('#adminHint').textContent = out.error; sel.value = kid.role || 'kid'; return; }
    await loadAll();
    $('#adminHint').textContent = '@' + kid.username + ' is now ' + label + '.';
  }

  async function onTeachersChange(e) {
    const sel = e.target && e.target.closest ? e.target.closest('select.rolesel') : null;
    if (!sel) return;
    const id = sel.getAttribute('data-role-id');
    const role = sel.value;
    const t = teacherById(id);
    if (!t) return;
    const label = role === 'kid' ? 'a kid account' : (role === 'teacher' ? 'a teacher account' : 'a centre account');
    if (!window.confirm('Change @' + t.username + ' to ' + label + '? Only an admin can change a role.')) {
      sel.value = t.role;
      return;
    }
    sel.disabled = true;
    const out = await ACCOUNT.adminSetRole(id, role);
    sel.disabled = false;
    if (!out.ok) { $('#licenceHint').textContent = out.error; sel.value = t.role; return; }
    await loadAll();
    $('#adminHint').textContent = '@' + t.username + ' is now ' + label + '.';
  }

  async function onTeacherClick(e) {
    const btn = e.target && e.target.closest ? e.target.closest('button[data-lic]') : null;
    if (!btn) return;
    const id = btn.getAttribute('data-id');
    const t = teacherById(id);
    if (!t) return;
    const act = btn.getAttribute('data-lic');
    const tr = btn.closest('tr');
    const dateBox = tr ? tr.querySelector('.licdate') : null;
    let until = null;
    if (act === 'year') {
      const d = plus12MonthsStr();
      if (dateBox) dateBox.value = d;
      until = endOfDayIso(d);
    } else if (act === 'save') {
      const d = dateBox ? dateBox.value : '';
      if (!d) { $('#licenceHint').textContent = 'Pick a licence end date first.'; return; }
      until = endOfDayIso(d);
      if (!until) { $('#licenceHint').textContent = 'That date is not valid. Try again.'; return; }
    } else if (act === 'end') {
      if (!window.confirm('End the licence for @' + t.username + ' now? The class goes back to the 3-kid trial.')) return;
      until = null;
    } else {
      return;
    }
    btn.disabled = true;
    const out = await ACCOUNT.adminSetLicence(id, until);
    btn.disabled = false;
    if (!out.ok) { $('#licenceHint').textContent = out.error; return; }
    await loadAll();
    $('#licenceHint').textContent = act === 'end'
      ? 'Licence ended for @' + t.username + '.'
      : 'Licence saved for @' + t.username + ' until ' + dateText(until) + '.';
  }

  /* ---------------- contact messages ---------------- */
  async function loadMessages() {
    const hint = $('#messagesHint');
    const list = $('#messagesList');
    if (!hint || !list) return;
    const out = await ACCOUNT.adminMessages();
    if (!out.ok) {
      hint.textContent = out.error;
      list.innerHTML = '';
      return;
    }
    hint.textContent = '';
    const rows = out.messages || [];
    list.innerHTML = '';
    if (rows.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = 'No contact message yet.';
      list.appendChild(empty);
      return;
    }
    rows.forEach(function (m) {
      const card = document.createElement('div');
      card.className = 'msgcard';
      const reply = m.reply_email
        ? '<a href="mailto:' + esc(m.reply_email) + '">' + esc(m.reply_email) + '</a>'
        : 'No reply email';
      card.innerHTML =
        '<div class="msghead"><b>' + esc(m.topic || 'Message') + '</b>' +
          '<span>' + esc(dateTimeText(m.created_at)) + '</span></div>' +
        '<div class="msgmeta">' + (m.name ? 'From: ' + esc(m.name) + ' · ' : '') + reply + '</div>' +
        '<p class="msgbody">' + esc(m.message || '') + '</p>' +
        '<button class="tinybtn danger" type="button" data-msg-del="' + esc(m.id) + '">Delete</button>';
      list.appendChild(card);
    });
  }

  async function onMessagesClick(e) {
    const btn = e.target && e.target.closest ? e.target.closest('[data-msg-del]') : null;
    if (!btn) return;
    if (!window.confirm('Delete this contact message?')) return;
    btn.disabled = true;
    const out = await ACCOUNT.adminDeleteMessage(btn.getAttribute('data-msg-del'));
    if (!out.ok) {
      $('#messagesHint').textContent = out.error;
      btn.disabled = false;
      return;
    }
    await loadMessages();
  }

  /* ---------------- CSV export ---------------- */
  function csvCell(v) {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    if (/[",\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  function exportCsv() {
    if (kids.length === 0) { $('#adminHint').textContent = 'No kids to export yet.'; return; }
    const header = ['username', 'display_name', 'plan', 'trial_ends_at', 'unlocked_at',
      'overall_score', 'points_today', 'tests', 'best_iq', 'last_activity', 'checked_in_today'];
    const lines = [header.join(',')];
    kids.forEach(function (k) {
      lines.push([
        k.username, k.display_name || '', k.plan || '', k.trial_ends_at || '', k.unlocked_at || '',
        Number(k.overall_score) || 0, Number(k.points_today) || 0, Number(k.tests) || 0,
        (k.best_iq == null ? '' : k.best_iq), k.last_activity || '',
        k.checked_in_today ? 'yes' : 'no'
      ].map(csvCell).join(','));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'brainstorm-kids-' + todayStr() + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  /* ---------------- boot ---------------- */
  function init() {
    $('#adminSignForm').addEventListener('submit', submitSignIn);
    $('#adminGoogleBtn').addEventListener('click', function () {
      ACCOUNT.startGoogle('recover.html?flow=google&next=admin.html');
    });
    $('#adminSignOut').addEventListener('click', signOut);
    $('#adminRefresh').addEventListener('click', loadAll);
    $('#adminCsv').addEventListener('click', exportCsv);
    $('#kidSearch').addEventListener('input', renderKids);
    $('#kidsBody').addEventListener('click', onTableClick);
    $('#kidsBody').addEventListener('change', onKidsChange);
    $('#teachersBody').addEventListener('click', onTeacherClick);
    $('#teachersBody').addEventListener('change', onTeachersChange);
    $('#kidBack').addEventListener('click', closeKid);
    if ($('#messagesList')) $('#messagesList').addEventListener('click', onMessagesClick);
    const u = ACCOUNT.user();
    if (u && u.username) $('#adminUsername').value = u.username;
    checkSession().catch(function () {
      showGate('Could not check the sign-in. Try again when you are online.');
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
