/* =========================================================
   Brain Storm — forgot password and Google sign-in page
   Handles three flows:
     1. Ask for a recovery email -> Supabase sends a reset link.
     2. Open a reset link -> set a new password.
     3. Return from Google -> finish the session and go on.
   ========================================================= */
(function () {
  'use strict';

  const $ = function (sel) { return document.querySelector(sel); };
  const NEXT_OK = ['iq.html', 'class.html', 'admin.html', 'classroom.html'];
  let resetToken = '';

  function queryParam(name) {
    try { return new URLSearchParams(window.location.search).get(name) || ''; } catch (e) { return ''; }
  }
  function hashParams() {
    try { return new URLSearchParams(String(window.location.hash || '').replace(/^#/, '')); } catch (e) { return new URLSearchParams(''); }
  }
  function clearHash() {
    try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) { /* old browser */ }
  }
  function nextPage() {
    const n = queryParam('next');
    return NEXT_OK.indexOf(n) >= 0 ? n : 'iq.html';
  }
  function showBox(id) {
    ['checkingBox', 'recoverRequest', 'resetBox', 'doneBox'].forEach(function (x) {
      const node = $('#' + x);
      if (node) node.hidden = (x !== id);
    });
  }
  function setRecoverHint(text) { $('#recoverHint').textContent = text || ''; }
  function setResetHint(text) { $('#resetHint').textContent = text || ''; }
  function friendlyLinkError(raw) {
    const s = String(raw || '').toLowerCase();
    if (s.indexOf('access_denied') >= 0 || s.indexOf('denied') >= 0) return 'Google sign-in was cancelled. Try again.';
    if (s.indexOf('expired') >= 0 || s.indexOf('invalid') >= 0 || s.indexOf('token') >= 0 || s.indexOf('jwt') >= 0) {
      return 'This link is old or already used. Ask for a new link.';
    }
    return 'The link did not work. Try again.';
  }

  async function submitRecover(e) {
    if (e) e.preventDefault();
    const email = $('#recoverEmail').value.trim();
    const hint = $('#recoverHint');
    if (!ACCOUNT.emailLooksOk(email)) { hint.textContent = 'Type a valid email address.'; return; }
    const btn = $('#recoverBtn');
    hint.textContent = '';
    btn.disabled = true;
    btn.textContent = 'Sending…';
    const out = await ACCOUNT.requestPasswordReset(email);
    btn.disabled = false;
    btn.textContent = 'Send reset link';
    if (!out.ok) { hint.textContent = out.error; return; }
    hint.textContent = out.message;
  }

  async function submitReset(e) {
    if (e) e.preventDefault();
    const a = $('#resetPass').value;
    const b = $('#resetPass2').value;
    const hint = $('#resetHint');
    if (!a || a.length < 6) { hint.textContent = 'Use at least 6 marks for the new password.'; return; }
    if (a !== b) { hint.textContent = 'The two passwords are not the same.'; return; }
    const btn = $('#resetBtn');
    hint.textContent = '';
    btn.disabled = true;
    btn.textContent = 'Saving…';
    const out = await ACCOUNT.setPasswordWithToken(resetToken, a);
    btn.disabled = false;
    btn.textContent = 'Save new password';
    if (!out.ok) { hint.textContent = out.error; return; }
    resetToken = '';
    $('#resetPass').value = '';
    $('#resetPass2').value = '';
    try { await ACCOUNT.signOut(); } catch (err) { /* local clear is enough */ }
    showBox('doneBox');
  }

  function goGoogle() {
    ACCOUNT.startGoogle('recover.html?flow=google&next=' + encodeURIComponent(nextPage()));
  }

  async function finishGoogle(access, refresh, expires) {
    showBox('checkingBox');
    const out = await ACCOUNT.finishRedirectSession(access, refresh, expires);
    if (!out.ok) {
      showBox('recoverRequest');
      setRecoverHint(out.error);
      return;
    }
    const u = ACCOUNT.user() || {};
    const next = nextPage();
    if (u.is_admin && next === 'admin.html') { window.location.href = 'admin.html'; return; }
    if (!u.is_admin && (u.role === 'teacher' || u.role === 'centre')) { window.location.href = 'class.html'; return; }
    if (next === 'classroom.html') { window.location.href = 'classroom.html'; return; }
    if (next === 'class.html' && !u.is_admin) { window.location.href = 'class.html'; return; }
    if (next === 'admin.html' && !u.is_admin) { window.location.href = 'admin.html'; return; }
    window.location.href = 'iq.html';
  }

  async function boot() {
    $('#recoverForm').addEventListener('submit', submitRecover);
    $('#resetForm').addEventListener('submit', submitReset);
    $('#recoverGoogle').addEventListener('click', goGoogle);
    $('#recoverEmail').addEventListener('input', function () { setRecoverHint(''); });
    $('#resetPass').addEventListener('input', function () { setResetHint(''); });
    $('#resetPass2').addEventListener('input', function () { setResetHint(''); });

    const flow = queryParam('flow');
    const hp = hashParams();
    const qp = new URLSearchParams(window.location.search);
    const err = hp.get('error_description') || hp.get('error') || qp.get('error_description') || qp.get('error');
    if (err) {
      clearHash();
      showBox('recoverRequest');
      setRecoverHint(friendlyLinkError(err));
      return;
    }

    const access = hp.get('access_token') || '';
    const refresh = hp.get('refresh_token') || '';
    const expires = hp.get('expires_in') || '';
    const type = hp.get('type') || '';

    if (access && (flow === 'reset' || (!flow && type === 'recovery'))) {
      clearHash();
      resetToken = access;
      showBox('resetBox');
      $('#resetWho').textContent = 'Type a new password. After you save it, sign in with your email address.';
      $('#resetPass').focus();
      return;
    }
    if (access && (flow === 'google' || (!flow && type !== 'recovery'))) {
      clearHash();
      await finishGoogle(access, refresh, expires);
      return;
    }

    if (qp.get('code')) {
      showBox('recoverRequest');
      setRecoverHint('This sign-in link cannot be used here. Try again with Google or email.');
      return;
    }

    showBox('recoverRequest');
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
