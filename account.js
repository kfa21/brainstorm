/* =========================================================
   Brain Storm accounts — Supabase Auth + REST, plain fetch

   A kid signs up with a username, a password and a name.
   The username becomes the login address under the hood
   (username@brainstorm.kids). The site never shows it and
   never sends mail to it.

   Tables (already in the project):
     profiles: id (auth user id), username, display_name,
               created_at, is_admin
     results:  id, user_id, score, total, iq_score, taken_at,
               seconds, band, topics
   A trigger makes the profile row at sign-up, from the user
   metadata keys username and display_name.
   Admin list and admin kid results come from two functions that
   check profiles.is_admin (see sql/iq-score-admin-list.sql).
   Points live in point_events and my_points (see sql/points-checkin.sql).
   ========================================================= */
const ACCOUNT = (function () {
  'use strict';

  const SB_URL = 'https://kqifndeycnohvjtcqixt.supabase.co';
  const SB_KEY = 'sb_publishable_hDesel_koW-8-ZOkRYGAvw_hEa9aSHK';
  const DOMAIN = 'brainstorm.kids';

  const SESSION_KEY = 'brainstorm_session_v1';
  const OUTBOX_KEY = 'brainstorm_outbox_v1';
  const IMPORT_KEY = 'brainstorm_imported_v1';

  /* ---------------- saved session (browser only) ---------------- */
  let session = null;
  try {
    const raw = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    if (raw && raw.access_token && raw.user && raw.user.id) session = raw;
  } catch (e) { session = null; }

  function store(next) {
    session = next;
    try {
      if (next) localStorage.setItem(SESSION_KEY, JSON.stringify(next));
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) { /* storage blocked or full */ }
  }

  function user() { return session ? session.user : null; }
  function isSignedIn() { return !!(session && session.user && session.user.id); }

  function cleanUsername(name) {
    return String(name || '').trim().toLowerCase().replace(/\s+/g, '');
  }
  function emailFor(name) { return cleanUsername(name) + '@' + DOMAIN; }
  function usernameLooksOk(name) {
    return /^[a-z0-9][a-z0-9_.]{2,19}$/.test(cleanUsername(name));
  }

  /* ---------------- small helpers ---------------- */
  function baseHeaders() {
    const h = { apikey: SB_KEY, 'Content-Type': 'application/json' };
    if (session && session.access_token) h.Authorization = 'Bearer ' + session.access_token;
    return h;
  }
  async function toJson(res) {
    try { return await res.json(); } catch (e) { return null; }
  }
  function friendly(body, fallback) {
    const raw = body ? (body.msg || body.error_description || body.message || body.error || '') : '';
    const s = String(raw).toLowerCase();
    if (s.indexOf('already registered') >= 0 || s.indexOf('already been registered') >= 0 || s.indexOf('user already exists') >= 0) {
      return 'That username is taken. Pick another one.';
    }
    if (s.indexOf('invalid login') >= 0 || s.indexOf('invalid credentials') >= 0) {
      return 'That username and password do not match.';
    }
    if (s.indexOf('rate limit') >= 0 || s.indexOf('too many') >= 0) {
      return 'Too many tries. Wait a minute, then try again.';
    }
    if (s.indexOf('password') >= 0) {
      return 'Use at least 6 marks for the password.';
    }
    if (s.indexOf('username') >= 0) {
      return 'That username is not allowed. Try another one.';
    }
    return fallback;
  }
  function netError() {
    return 'No internet. Your result stays on this device.';
  }

  /* ---------------- request wrappers ---------------- */
  async function api(path, opts) {
    opts = opts || {};
    const headers = Object.assign(baseHeaders(), opts.headers || {});
    let res;
    try {
      res = await fetch(SB_URL + path, Object.assign({}, opts, { headers: headers }));
    } catch (e) {
      return { ok: false, offline: true, status: 0, body: null, error: netError() };
    }
    if (res.status === 401 && session && session.refresh_token) {
      const fresh = await refresh();
      if (fresh) {
        const again = await fetch(SB_URL + path, Object.assign({}, opts, {
          headers: Object.assign(baseHeaders(), opts.headers || {})
        })).catch(function () { return null; });
        if (again) return { ok: again.ok, status: again.status, body: await toJson(again), error: null };
      }
    }
    return { ok: res.ok, status: res.status, body: await toJson(res), error: null };
  }

  async function authCall(path, body) {
    let res;
    try {
      res = await fetch(SB_URL + path, {
        method: 'POST',
        headers: baseHeaders(),
        body: JSON.stringify(body || {})
      });
    } catch (e) {
      return { ok: false, offline: true, body: null };
    }
    return { ok: res.ok, status: res.status, body: await toJson(res) };
  }

  function sessionFrom(body, before) {
    const meta = (body.user && body.user.user_metadata) || {};
    const old = (before && before.user) || {};
    return {
      access_token: body.access_token,
      refresh_token: body.refresh_token || (before && before.refresh_token) || null,
      expires_at: Math.floor(Date.now() / 1000) + (Number(body.expires_in) || 3600),
      user: {
        id: body.user.id,
        username: meta.username || old.username || '',
        display_name: meta.display_name || old.display_name || '',
        is_admin: old.is_admin || false,
        role: old.role || 'kid',
        centre_until: old.centre_until || null,
        created_at: old.created_at || null
      }
    };
  }

  /* ---------------- sign up, sign in, refresh ---------------- */
  async function signUp(username, password, displayName) {
    const name = cleanUsername(username);
    const shown = String(displayName || '').trim();
    if (!usernameLooksOk(name)) return { ok: false, error: 'Use 3 to 20 letters, numbers, dots or _ for the username.' };
    if (!password || password.length < 6) return { ok: false, error: 'Use at least 6 marks for the password.' };
    if (!shown) return { ok: false, error: 'Please type your name.' };

    const out = await authCall('/auth/v1/signup', {
      email: emailFor(name),
      password: password,
      data: { username: name, display_name: shown }
    });
    if (out.offline) return { ok: false, error: 'No internet. You can play without an account.' };
    if (!out.ok) return { ok: false, error: friendly(out.body, 'The account was not made. Try again.') };
    if (!out.body || !out.body.access_token) {
      return { ok: false, error: 'The account was made. Now sign in with your password.' };
    }
    store(sessionFrom(out.body, null));
    await loadProfile();
    return { ok: true };
  }

  async function signIn(username, password) {
    const name = cleanUsername(username);
    if (!name) return { ok: false, error: 'Please type your username.' };
    if (!password) return { ok: false, error: 'Please type your password.' };

    const out = await authCall('/auth/v1/token?grant_type=password', {
      email: emailFor(name),
      password: password
    });
    if (out.offline) return { ok: false, error: 'No internet. You can play without an account.' };
    if (!out.ok || !out.body || !out.body.access_token) {
      return { ok: false, error: friendly(out.body, 'That username and password do not match.') };
    }
    store(sessionFrom(out.body, null));
    await loadProfile();
    return { ok: true };
  }

  async function refresh() {
    if (!session || !session.refresh_token) return false;
    const out = await authCall('/auth/v1/token?grant_type=refresh_token', {
      refresh_token: session.refresh_token
    });
    /* no internet is not the same as a dead session: keep the kid signed in */
    if (out.offline) return false;
    if (!out.ok || !out.body || !out.body.access_token) {
      store(null);
      return false;
    }
    store(sessionFrom(out.body, session));
    return true;
  }

  async function ensureFresh() {
    if (!session) return false;
    const left = (session.expires_at || 0) - Math.floor(Date.now() / 1000);
    if (left < 120) return refresh();
    return true;
  }

  async function signOut() {
    if (session) {
      try {
        await fetch(SB_URL + '/auth/v1/logout', { method: 'POST', headers: baseHeaders() });
      } catch (e) { /* local sign out is enough */ }
    }
    store(null);
  }

  async function changePassword(password) {
    if (!isSignedIn()) return { ok: false, error: 'Please sign in first.' };
    if (!password || password.length < 6) return { ok: false, error: 'Use at least 6 marks for the new password.' };
    await ensureFresh();
    let res;
    try {
      res = await fetch(SB_URL + '/auth/v1/user', {
        method: 'PUT',
        headers: baseHeaders(),
        body: JSON.stringify({ password: password })
      });
    } catch (e) {
      return { ok: false, error: 'No internet. Try again when you are online.' };
    }
    const body = await toJson(res);
    if (!res.ok) return { ok: false, error: friendly(body, 'The password did not change. Try again.') };
    return { ok: true };
  }

  async function changeName(displayName) {
    if (!isSignedIn()) return { ok: false, error: 'Please sign in first.' };
    const name = String(displayName || '').trim().replace(/\s+/g, ' ');
    if (!name) return { ok: false, error: 'Please type your name.' };
    if (name.length > 20) return { ok: false, error: 'Use 20 marks or less for the name.' };
    await ensureFresh();
    const u = user();
    const res = await api('/rest/v1/profiles?id=eq.' + encodeURIComponent(u.id), {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ display_name: name })
    });
    if (!res.ok) {
      return { ok: false, error: res.offline ? 'No internet. Try again when you are online.' : 'The name did not change. Try again.' };
    }
    /* keep the sign-up metadata in step with the profile */
    try {
      await fetch(SB_URL + '/auth/v1/user', {
        method: 'PUT',
        headers: baseHeaders(),
        body: JSON.stringify({ data: { display_name: name } })
      });
    } catch (e) { /* the profile row is the one the page reads */ }
    store(Object.assign({}, session, { user: Object.assign({}, u, { display_name: name }) }));
    return { ok: true, name: name };
  }

  /* ---------------- profile ---------------- */
  async function loadProfile() {
    const u = user();
    if (!u) return null;
    let res = await api('/rest/v1/profiles?select=id,username,display_name,created_at,is_admin,role,centre_until&id=eq.' +
      encodeURIComponent(u.id));
    /* Before sql/classroom.sql is run, the role and centre_until columns may not
       exist yet. Fall back to the old columns so existing pages keep working. */
    if (!res.ok) {
      res = await api('/rest/v1/profiles?select=id,username,display_name,created_at,is_admin&id=eq.' +
        encodeURIComponent(u.id));
    }
    if (res.ok && Array.isArray(res.body) && res.body.length > 0) {
      const p = res.body[0];
      store(Object.assign({}, session, {
        user: Object.assign({}, u, {
          username: p.username || u.username,
          display_name: p.display_name || u.display_name,
          is_admin: !!p.is_admin,
          role: p.role || u.role || 'kid',
          centre_until: p.centre_until || u.centre_until || null,
          created_at: p.created_at || u.created_at
        })
      }));
      return p;
    }
    return null;
  }

  /* ---------------- results ---------------- */
  async function listResults() {
    const u = user();
    if (!u) return { ok: false, rows: [], error: 'Not signed in.' };
    const path = '/rest/v1/results?select=id,score,total,iq_score,taken_at,seconds,band,topics,mode&user_id=eq.' +
      encodeURIComponent(u.id) + '&order=taken_at.desc&limit=200';
    const res = await api(path);
    if (!res.ok) {
      return { ok: false, rows: [], offline: !!res.offline, error: res.error || 'Could not load your results.' };
    }
    return { ok: true, rows: Array.isArray(res.body) ? res.body : [] };
  }

  async function insertRow(row) {
    const res = await api('/rest/v1/results', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify([row])
    });
    return res;
  }

  function limitMessage(res) {
    const msg = String((res.body && (res.body.message || res.body.details || res.body.hint)) || '').toLowerCase();
    if (msg.indexOf('plan limit') >= 0 || msg.indexOf('daily limit') >= 0) return msg;
    return '';
  }

  async function insertResult(row) {
    if (!isSignedIn()) return { ok: false, offline: true };
    const res = await insertRow(row);
    if (!res.ok) {
      const limit = limitMessage(res);
      if (limit) return { ok: false, limit: true, error: limit };
      queue(row);
      return { ok: false, offline: !!res.offline, error: res.error };
    }
    return { ok: true };
  }

  /* ---------------- outbox: results that could not be sent ---------------- */
  function readOutbox() {
    try {
      const list = JSON.parse(localStorage.getItem(OUTBOX_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }
  function writeOutbox(list) {
    try { localStorage.setItem(OUTBOX_KEY, JSON.stringify(list.slice(-50))); } catch (e) { /* ignore */ }
  }
  function queue(row) {
    const list = readOutbox();
    list.push(row);
    writeOutbox(list);
  }
  async function flush() {
    const u = user();
    if (!u) return 0;
    const list = readOutbox();
    if (list.length === 0) return 0;
    const keep = [];
    let sent = 0;
    for (let i = 0; i < list.length; i++) {
      const row = Object.assign({}, list[i], { user_id: u.id });
      const res = await insertRow(row);
      if (res.ok) sent++;
      else if (!limitMessage(res)) keep.push(list[i]);
    }
    writeOutbox(keep);
    return sent;
  }

  /* ---------------- old results: one-time import marker ---------------- */
  function importedFor(id) {
    try {
      const list = JSON.parse(localStorage.getItem(IMPORT_KEY) || '[]');
      return Array.isArray(list) && list.indexOf(id) >= 0;
    } catch (e) { return false; }
  }
  function markImported(id) {
    try {
      const list = JSON.parse(localStorage.getItem(IMPORT_KEY) || '[]');
      const arr = Array.isArray(list) ? list : [];
      if (arr.indexOf(id) < 0) arr.push(id);
      localStorage.setItem(IMPORT_KEY, JSON.stringify(arr));
    } catch (e) { /* ignore */ }
  }

  /* ---------------- admin: find and delete a kid ---------------- */
  async function findKid(username) {
    const name = cleanUsername(username);
    if (!name) return { ok: false, error: 'Type the kid username first.' };
    const res = await api('/rest/v1/profiles?select=id,username,display_name,created_at&username=eq.' +
      encodeURIComponent(name));
    if (!res.ok) return { ok: false, error: 'Could not look up that username.' };
    return { ok: true, kid: (Array.isArray(res.body) && res.body[0]) || null };
  }

  async function listKids(day) {
    const body = {};
    if (day) body.p_day = day;
    const res = await api('/rest/v1/rpc/admin_list_kids', {
      method: 'POST',
      body: JSON.stringify(body)
    });
    if (!res.ok) {
      const msg = String((res.body && (res.body.message || res.body.hint)) || '').toLowerCase();
      if (msg.indexOf('not allowed') >= 0 || msg.indexOf('permission') >= 0) {
        return { ok: false, kids: [], error: 'Only a grown-up admin can see all kids.' };
      }
      if (msg.indexOf('could not find the function') >= 0) {
        return { ok: false, kids: [], error: 'The kid list is not ready. The SQL file must be run in Supabase first.' };
      }
      return {
        ok: false, kids: [], offline: !!res.offline,
        error: res.offline ? 'No internet. Try again when you are online.' : 'Could not load the kid list. Try again.'
      };
    }
    return { ok: true, kids: Array.isArray(res.body) ? res.body : [] };
  }

  async function kidResults(id) {
    if (!id) return { ok: false, rows: [], error: 'No kid to show.' };
    const res = await api('/rest/v1/rpc/admin_kid_results', {
      method: 'POST',
      body: JSON.stringify({ kid: id })
    });
    if (!res.ok) {
      const msg = String((res.body && (res.body.message || res.body.hint)) || '').toLowerCase();
      if (msg.indexOf('not allowed') >= 0 || msg.indexOf('permission') >= 0) {
        return { ok: false, rows: [], error: 'Only a grown-up admin can see all kids.' };
      }
      return {
        ok: false, rows: [], offline: !!res.offline,
        error: res.offline ? 'No internet. Try again when you are online.' : 'Could not load the results. Try again.'
      };
    }
    return { ok: true, rows: Array.isArray(res.body) ? res.body : [] };
  }

  /* ---------------- points and daily check-in ---------------- */
  async function myPoints(day) {
    if (!isSignedIn()) return { ok: false, error: 'Not signed in.' };
    const res = await api('/rest/v1/rpc/my_points', {
      method: 'POST',
      body: JSON.stringify({ p_day: day })
    });
    if (!res.ok) {
      return {
        ok: false, offline: !!res.offline,
        error: res.offline ? 'No internet. Try again when you are online.' : 'Could not load your points.'
      };
    }
    const row = (Array.isArray(res.body) && res.body[0]) || {};
    return {
      ok: true,
      overall: Number(row.overall_score) || 0,
      today: Number(row.points_today) || 0,
      checkinPoints: Number(row.checkin_points) || 0,
      streak: Number(row.streak) || 0,
      checkedInToday: !!row.checked_in_today
    };
  }

  async function addPoints(kind, points, day) {
    const u = user();
    if (!u) return { ok: false, error: 'Please sign in first.' };
    await ensureFresh();
    const res = await api('/rest/v1/point_events', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify([{ user_id: u.id, kind: kind, points: points, day: day }])
    });
    if (res.ok) return { ok: true };
    const msg = String((res.body && (res.body.message || res.body.details || res.body.hint)) || '').toLowerCase();
    if (res.status === 409 || msg.indexOf('duplicate') >= 0 || msg.indexOf('unique') >= 0) {
      return { ok: true, already: true };
    }
    if (msg.indexOf('daily limit') >= 0) {
      return { ok: false, limit: true, error: 'You reached the limit for today. Come back tomorrow.' };
    }
    if (msg.indexOf('day out of range') >= 0) {
      return { ok: false, error: 'The date on this device looks wrong. Check the date and try again.' };
    }
    return {
      ok: false, offline: !!res.offline,
      error: res.offline ? 'No internet. Try again when you are online.' : 'Could not save your points. Try again.'
    };
  }

  /* ---------------- plan ---------------- */
  async function myPlan() {
    if (!isSignedIn()) return { ok: true, plan: 'free', trialEndsAt: null, unlockedAt: null, guest: true };
    await ensureFresh();
    const res = await api('/rest/v1/rpc/my_plan', {
      method: 'POST',
      body: JSON.stringify({})
    });
    if (!res.ok) {
      const msg = String((res.body && (res.body.message || res.body.hint || res.body.details)) || '').toLowerCase();
      if (msg.indexOf('could not find the function') >= 0 || msg.indexOf('schema cache') >= 0) {
        return { ok: false, needsSql: true, error: 'The plan function is not ready. Run sql/plan-and-admin.sql in Supabase first.' };
      }
      return {
        ok: false, offline: !!res.offline,
        error: res.offline ? 'No internet. Try again when you are online.' : 'Could not load your plan. Try again.'
      };
    }
    const row = (Array.isArray(res.body) && res.body[0]) || {};
    return {
      ok: true,
      plan: row.plan || 'free',
      trialEndsAt: row.trial_ends_at || null,
      unlockedAt: row.unlocked_at || null
    };
  }

  /* ---------------- classroom: teacher, centre and kid class ---------------- */
  function classroomError(res, fallback) {
    const msg = String((res.body && (res.body.message || res.body.hint || res.body.details)) || '').toLowerCase();
    if (msg.indexOf('could not find the function') >= 0 || msg.indexOf('schema cache') >= 0 || msg.indexOf('does not exist') >= 0) {
      return 'Classroom features are not ready. Run sql/classroom.sql in Supabase first.';
    }
    if (msg.indexOf('class code not found') >= 0) return 'Class code not found. Check the code and try again.';
    if (msg.indexOf('already in a class') >= 0) return 'You are already in a class. Leave it first, then join the new one.';
    if (msg.indexOf('class full') >= 0) return 'This class is full (30 kids).';
    if (msg.indexOf('class name is required') >= 0) return 'Please type a class name.';
    if (msg.indexOf('teacher not found') >= 0) return 'That account is not a teacher or centre account. Mark it as teacher or centre first.';
    if (msg.indexOf('account not found') >= 0) return 'Account not found. Refresh the list and try again.';
    if (msg.indexOf('not allowed') >= 0 || msg.indexOf('permission') >= 0) return 'This account cannot do that. Only the class teacher or the site owner can.';
    return res.offline ? 'No internet. Try again when you are online.' : fallback;
  }

  async function rpc(name, body) {
    await ensureFresh();
    return api('/rest/v1/rpc/' + name, { method: 'POST', body: JSON.stringify(body || {}) });
  }

  async function joinClass(code) {
    if (!isSignedIn()) return { ok: false, error: 'Please sign in first.' };
    const res = await rpc('join_class', { p_code: String(code || '').trim() });
    if (!res.ok) return { ok: false, error: classroomError(res, 'Could not join the class. Check the code and try again.') };
    const row = (Array.isArray(res.body) && res.body[0]) || {};
    return { ok: true, classId: row.class_id, className: row.class_name, teacherUsername: row.teacher_username };
  }

  async function leaveClass() {
    if (!isSignedIn()) return { ok: false, error: 'Please sign in first.' };
    const res = await rpc('leave_class', {});
    if (!res.ok) return { ok: false, error: classroomError(res, 'Could not leave the class. Try again.') };
    return { ok: true };
  }

  async function myClass() {
    if (!isSignedIn()) return { ok: false, cls: null, error: 'Please sign in first.' };
    const res = await rpc('my_class', {});
    if (!res.ok) {
      const err = classroomError(res, 'Could not load your class. Try again.');
      return { ok: false, cls: null, needsSql: err.indexOf('sql/classroom.sql') >= 0, error: err };
    }
    const row = (Array.isArray(res.body) && res.body[0]) || null;
    return {
      ok: true,
      cls: row ? {
        classId: row.class_id,
        className: row.class_name,
        teacherUsername: row.teacher_username,
        joinedAt: row.joined_at
      } : null
    };
  }

  async function createClass(name) {
    if (!isSignedIn()) return { ok: false, error: 'Please sign in first.' };
    const res = await rpc('create_class', { p_name: String(name || '').trim() });
    if (!res.ok) return { ok: false, error: classroomError(res, 'Could not make the class. Try again.') };
    const row = (Array.isArray(res.body) && res.body[0]) || {};
    return {
      ok: true,
      cls: { id: row.id, name: row.name, code: row.code, createdAt: row.created_at }
    };
  }

  async function teacherClasses() {
    if (!isSignedIn()) return { ok: false, classes: [], error: 'Please sign in first.' };
    const res = await rpc('teacher_classes', {});
    if (!res.ok) {
      return { ok: false, classes: [], needsSql: classroomError(res, '').indexOf('sql/classroom.sql') >= 0, error: classroomError(res, 'Could not load your classes. Try again.') };
    }
    const rows = Array.isArray(res.body) ? res.body : [];
    return {
      ok: true,
      classes: rows.map(function (r) {
        return {
          id: r.id,
          name: r.name,
          code: r.code,
          createdAt: r.created_at,
          kidCount: Number(r.kid_count) || 0,
          licensed: !!r.licensed,
          licenceUntil: r.licence_until || null
        };
      })
    };
  }

  async function teacherClassOverview(classId, day) {
    if (!classId) return { ok: false, overview: null, error: 'No class selected.' };
    const res = await rpc('teacher_class_overview', { p_class_id: classId, p_day: day });
    if (!res.ok) return { ok: false, overview: null, error: classroomError(res, 'Could not load the class summary. Try again.') };
    const r = (Array.isArray(res.body) && res.body[0]) || null;
    if (!r) return { ok: false, overview: null, error: 'Class not found.' };
    return {
      ok: true,
      overview: {
        id: r.id,
        name: r.name,
        code: r.code,
        teacherId: r.teacher_id,
        licenceUntil: r.licence_until || null,
        licensed: !!r.licensed,
        kidCount: Number(r.kid_count) || 0,
        visibleKids: Number(r.visible_kids) || 3,
        activeToday: Number(r.active_today) || 0,
        checkinsToday: Number(r.checkins_today) || 0,
        gamesTestsToday: Number(r.games_tests_today) || 0
      }
    };
  }

  async function teacherClassKids(classId, day) {
    if (!classId) return { ok: false, kids: [], error: 'No class selected.' };
    const res = await rpc('teacher_class_kids', { p_class_id: classId, p_day: day });
    if (!res.ok) return { ok: false, kids: [], error: classroomError(res, 'Could not load the kids in this class. Try again.') };
    const rows = Array.isArray(res.body) ? res.body : [];
    return {
      ok: true,
      kids: rows.map(function (r) {
        return {
          id: r.id,
          username: r.username,
          displayName: r.display_name || '',
          plan: r.plan || 'free',
          trialEndsAt: r.trial_ends_at || null,
          unlockedAt: r.unlocked_at || null,
          overallScore: Number(r.overall_score) || 0,
          pointsToday: Number(r.points_today) || 0,
          checkedInToday: !!r.checked_in_today,
          lastActivity: r.last_activity || null,
          bestIq: r.best_iq === null || r.best_iq === undefined ? null : Number(r.best_iq)
        };
      })
    };
  }

  async function teacherRemoveKid(classId, kidId) {
    if (!classId || !kidId) return { ok: false, error: 'No kid to remove.' };
    const res = await rpc('teacher_remove_kid', { p_class_id: classId, kid: kidId });
    if (!res.ok) return { ok: false, error: classroomError(res, 'Could not remove that kid. Try again.') };
    return { ok: true };
  }

  async function teacherKidResults(kidId) {
    if (!kidId) return { ok: false, rows: [], error: 'No kid to show.' };
    const res = await rpc('teacher_kid_results', { kid: kidId });
    if (!res.ok) return { ok: false, rows: [], error: classroomError(res, 'Could not load the results. Try again.') };
    return { ok: true, rows: Array.isArray(res.body) ? res.body : [] };
  }

  async function adminTeachers() {
    if (!isSignedIn()) return { ok: false, teachers: [], error: 'Please sign in first.' };
    const res = await rpc('admin_teachers_overview', {});
    if (!res.ok) {
      const err = classroomError(res, 'Could not load teacher accounts. Try again.');
      return { ok: false, teachers: [], needsSql: err.indexOf('sql/classroom.sql') >= 0, error: err };
    }
    return { ok: true, teachers: Array.isArray(res.body) ? res.body : [] };
  }

  async function adminClasses() {
    if (!isSignedIn()) return { ok: false, classes: [], error: 'Please sign in first.' };
    const res = await rpc('admin_classes_overview', {});
    if (!res.ok) {
      const err = classroomError(res, 'Could not load classes. Try again.');
      return { ok: false, classes: [], needsSql: err.indexOf('sql/classroom.sql') >= 0, error: err };
    }
    return { ok: true, classes: Array.isArray(res.body) ? res.body : [] };
  }

  async function adminSetRole(id, role) {
    if (!id) return { ok: false, error: 'No account to update.' };
    const res = await rpc('admin_set_role', { kid: id, p_role: role });
    if (!res.ok) return { ok: false, error: classroomError(res, 'Could not change the role. Try again.') };
    return { ok: true };
  }

  async function adminSetLicence(id, until) {
    if (!id) return { ok: false, error: 'No teacher account to update.' };
    const res = await rpc('admin_set_licence', { p_teacher: id, p_until: until || null });
    if (!res.ok) return { ok: false, error: classroomError(res, 'Could not change the licence. Try again.') };
    return { ok: true };
  }

  /* ---------------- admin: plan summary, kids and unlock ---------------- */
  function adminError(res, fallback) {
    const msg = String((res.body && (res.body.message || res.body.hint || res.body.details)) || '').toLowerCase();
    if (msg.indexOf('could not find the function') >= 0 || msg.indexOf('schema cache') >= 0) {
      return 'The admin plan functions are not ready. Run sql/plan-and-admin.sql in Supabase first.';
    }
    if (msg.indexOf('not allowed') >= 0 || msg.indexOf('permission') >= 0) {
      return 'Only a grown-up admin can see this page.';
    }
    if (msg.indexOf('kid not found') >= 0) return 'Kid not found. Refresh the list and try again.';
    return res.offline ? 'No internet. Try again when you are online.' : fallback;
  }

  async function adminSummary(day) {
    const body = {};
    if (day) body.p_day = day;
    const res = await api('/rest/v1/rpc/admin_plan_summary', {
      method: 'POST',
      body: JSON.stringify(body)
    });
    if (!res.ok) {
      return { ok: false, summary: null, error: adminError(res, 'Could not load the summary. Try again.') };
    }
    return { ok: true, summary: (Array.isArray(res.body) && res.body[0]) || {} };
  }

  async function adminKids(day) {
    const body = {};
    if (day) body.p_day = day;
    const res = await api('/rest/v1/rpc/admin_kids_overview', {
      method: 'POST',
      body: JSON.stringify(body)
    });
    if (!res.ok) {
      return { ok: false, kids: [], error: adminError(res, 'Could not load the kid list. Try again.') };
    }
    return { ok: true, kids: Array.isArray(res.body) ? res.body : [] };
  }

  async function adminSetUnlocked(id, unlocked) {
    if (!id) return { ok: false, error: 'No kid to update.' };
    await ensureFresh();
    const res = await api('/rest/v1/rpc/admin_set_unlocked', {
      method: 'POST',
      body: JSON.stringify({ kid: id, p_unlocked: !!unlocked })
    });
    if (!res.ok) {
      return { ok: false, error: adminError(res, 'Could not change the unlock. Try again.') };
    }
    return { ok: true };
  }

  async function deleteKid(id) {
    if (!id) return { ok: false, error: 'No kid to delete.' };
    await ensureFresh();
    let res = await api('/rest/v1/rpc/admin_delete_kid', {
      method: 'POST',
      body: JSON.stringify({ target: id })
    });
    /* the database may name the argument kid_id instead of target */
    if (!res.ok && res.body && String(res.body.message || '').indexOf('Could not find the function') >= 0) {
      res = await api('/rest/v1/rpc/admin_delete_kid', {
        method: 'POST',
        body: JSON.stringify({ kid_id: id })
      });
    }
    if (!res.ok) {
      const msg = String((res.body && (res.body.message || res.body.hint || res.body.details)) || '').toLowerCase();
      if (msg.indexOf('not allowed') >= 0 || msg.indexOf('permission') >= 0) {
        return { ok: false, error: 'Only a grown-up admin can delete an account.' };
      }
      return { ok: false, error: 'Could not delete that account. Try again.' };
    }
    return { ok: true };
  }

  return {
    user: user,
    isSignedIn: isSignedIn,
    usernameLooksOk: usernameLooksOk,
    cleanUsername: cleanUsername,
    signUp: signUp,
    signIn: signIn,
    signOut: signOut,
    refresh: refresh,
    ensureFresh: ensureFresh,
    loadProfile: loadProfile,
    changePassword: changePassword,
    changeName: changeName,
    listResults: listResults,
    insertResult: insertResult,
    flush: flush,
    importedFor: importedFor,
    markImported: markImported,
    findKid: findKid,
    deleteKid: deleteKid,
    listKids: listKids,
    kidResults: kidResults,
    myPoints: myPoints,
    addPoints: addPoints,
    myPlan: myPlan,
    adminSummary: adminSummary,
    adminKids: adminKids,
    adminSetUnlocked: adminSetUnlocked,
    joinClass: joinClass,
    leaveClass: leaveClass,
    myClass: myClass,
    createClass: createClass,
    teacherClasses: teacherClasses,
    teacherClassOverview: teacherClassOverview,
    teacherClassKids: teacherClassKids,
    teacherRemoveKid: teacherRemoveKid,
    teacherKidResults: teacherKidResults,
    adminTeachers: adminTeachers,
    adminClasses: adminClasses,
    adminSetRole: adminSetRole,
    adminSetLicence: adminSetLicence
  };
})();
