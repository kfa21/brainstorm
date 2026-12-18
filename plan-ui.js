/* =========================================================
   Brain Storm plan banner and parent gate
   Shared by the home page and the IQ page.
   The unlock button always asks a small parent question first.
   To add a real checkout later, change CHECKOUT below.
   ========================================================= */
const PLAN_UI = (function () {
  'use strict';

  /* Change this one object when a payment provider is ready:
     { mode: 'link', url: 'https://...' } opens the checkout link.
     { mode: 'coming_soon', url: '' } shows the "checkout is coming soon" panel. */
  const CHECKOUT = {
    mode: 'coming_soon',
    url: ''
  };

  const CACHE_KEY = 'brainstorm_plan_v1';
  let state = null;          // { plan, trialEndsAt, unlockedAt, daysLeft, full, guest, ... }
  let userId = null;
  let listeners = [];
  let gateAnswer = null;
  let gateOpen = false;

  function $(sel) { return document.querySelector(sel); }

  function readCache(id) {
    if (!id) return null;
    try {
      const raw = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
      return raw && raw[id] ? raw[id] : null;
    } catch (e) { return null; }
  }
  function writeCache(id, data) {
    if (!id) return;
    try {
      const raw = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {};
      raw[id] = data;
      localStorage.setItem(CACHE_KEY, JSON.stringify(raw));
    } catch (e) { /* ignore */ }
  }

  function guestState() {
    const s = PLAN.normalize({ plan: 'free', trial_ends_at: null, unlocked_at: null });
    s.guest = true;
    return s;
  }

  function current() { return state || guestState(); }
  function onChange(fn) { if (typeof fn === 'function') listeners.push(fn); }
  function emit() {
    const s = current();
    listeners.forEach(function (fn) { try { fn(s); } catch (e) { /* ignore */ } });
  }

  /* Read my_plan() from the database. Until the SQL file is run, use
     profile created_at as a safe local fallback. */
  async function refresh() {
    const u = (typeof ACCOUNT !== 'undefined' && ACCOUNT.user()) ? ACCOUNT.user() : null;
    if (!u) {
      userId = null;
      state = guestState();
      renderBanner();
      emit();
      return state;
    }
    userId = u.id;
    let next = null;
    if (typeof ACCOUNT !== 'undefined' && ACCOUNT.myPlan) {
      const out = await ACCOUNT.myPlan();
      if (out && out.ok) {
        next = PLAN.normalize({
          plan: out.plan,
          trial_ends_at: out.trialEndsAt,
          unlocked_at: out.unlockedAt
        });
        writeCache(u.id, {
          plan: next.plan,
          trial_ends_at: next.trialEndsAt,
          unlocked_at: next.unlockedAt
        });
      }
    }
    if (!next) {
      const cached = readCache(u.id);
      if (cached && cached.plan) {
        next = PLAN.normalize(cached);
      } else {
        next = PLAN.fromCreatedAt(u.created_at);
      }
    }
    next.guest = false;
    state = next;
    renderBanner();
    emit();
    return state;
  }

  /* ---------------- banner ---------------- */
  function dateText(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function renderBanner() {
    const el = $('#planBanner');
    if (!el) return;
    const s = current();
    el.classList.remove('is-trial', 'is-free', 'is-unlocked');
    if (s.guest) {
      el.className = 'planbanner is-free';
      el.innerHTML =
        '<span class="planbanner-icon">🎁</span>' +
        '<span class="planbanner-text"><b>Start a ' + PLAN.TRIAL_DAYS + '-day free trial</b>' +
        '<small>All 13 games, the full Brain Storm Junior test and Brain Storm Pro. Sign in to start.</small></span>' +
        '<a class="planbanner-btn" href="iq.html">Sign in / Create account</a>';
      el.hidden = false;
      return;
    }
    if (s.plan === 'unlocked') {
      el.className = 'planbanner is-unlocked';
      el.innerHTML =
        '<span class="planbanner-icon">✅</span>' +
        '<span class="planbanner-text"><b>Unlocked</b>' +
        '<small>All features and future question packs are open forever.</small></span>';
      el.hidden = false;
      return;
    }
    if (s.plan === 'trial') {
      const days = s.daysLeft;
      el.className = 'planbanner is-trial';
      el.innerHTML =
        '<span class="planbanner-icon">🎁</span>' +
        '<span class="planbanner-text"><b>Free trial: ' + days + ' day' + (days === 1 ? '' : 's') + ' left</b>' +
        '<small>Full access until ' + dateText(s.trialEndsAt) + '. No payment needed now.</small></span>' +
        '<button class="planbanner-btn" type="button" onclick="PLAN_UI.openGate()">Unlock forever · ' + PLAN.priceText() + '</button>';
      el.hidden = false;
      return;
    }
    el.className = 'planbanner is-free';
    el.innerHTML =
      '<span class="planbanner-icon">🔒</span>' +
      '<span class="planbanner-text"><b>Free plan</b>' +
      '<small>Short Kids test (10 questions), 1 test a day. Unlock everything for ' + PLAN.priceText() + ' once.</small></span>' +
      '<button class="planbanner-btn" type="button" onclick="PLAN_UI.openGate()">Unlock · ' + PLAN.priceText() + '</button>';
    el.hidden = false;
  }

  /* ---------------- parent gate modal ---------------- */
  function ensureModal() {
    if ($('#planModal')) return;
    const wrap = document.createElement('div');
    wrap.id = 'planModal';
    wrap.className = 'planmodal';
    wrap.hidden = true;
    wrap.innerHTML =
      '<div class="planmodal-box" role="dialog" aria-modal="true" aria-labelledby="planModalTitle">' +
        '<button class="planmodal-x" type="button" aria-label="Close" onclick="PLAN_UI.closeGate()">✕</button>' +
        '<div id="planModalBody"></div>' +
      '</div>';
    document.body.appendChild(wrap);
    wrap.addEventListener('click', function (e) {
      if (e.target === wrap) closeGate();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && gateOpen) closeGate();
    });
  }

  function openGate(source) {
    ensureModal();
    gateOpen = true;
    if (source === 'account' && typeof PLAN_UI.onUnlockedAccount === 'function') { /* reserved */ }
    const s = current();
    if (s.guest) {
      showPanel(
        '<h3 id="planModalTitle">Unlock Brain Storm</h3>' +
        '<p>The unlock belongs to an account. Sign in or make an account first, then start your free trial.</p>' +
        '<div class="planmodal-btns"><a class="bigbtn primary" href="iq.html">Sign in / Create account</a>' +
        '<button class="bigbtn" type="button" onclick="PLAN_UI.closeGate()">Close</button></div>'
      );
      return;
    }
    if (s.plan === 'unlocked') {
      showPanel(
        '<h3 id="planModalTitle">Already unlocked</h3>' +
        '<p>This account is unlocked. All features are open forever.</p>' +
        '<div class="planmodal-btns"><button class="bigbtn" type="button" onclick="PLAN_UI.closeGate()">Close</button></div>'
      );
      return;
    }
    askParent();
  }

  function askParent() {
    const a = 2 + Math.floor(Math.random() * 8);      // 2 to 9
    const b = 2 + Math.floor(Math.random() * 8);
    gateAnswer = a * b;
    const body =
      '<h3 id="planModalTitle">Parent check</h3>' +
      '<p class="planmodal-note">Ask a parent or grown-up to answer this.</p>' +
      '<label class="label" for="planGateAnswer">What is ' + a + ' × ' + b + '?</label>' +
      '<input id="planGateAnswer" class="nameinput" type="text" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="Answer" />' +
      '<p class="hintline" id="planGateHint"></p>' +
      '<div class="planmodal-btns"><button class="bigbtn primary" type="button" id="planGateOk">Continue</button>' +
      '<button class="bigbtn" type="button" onclick="PLAN_UI.closeGate()">Cancel</button></div>';
    showPanel(body);
    const input = $('#planGateAnswer');
    if (input) {
      input.focus();
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); checkParent(); }
      });
    }
    const ok = $('#planGateOk');
    if (ok) ok.addEventListener('click', checkParent);
  }

  function checkParent() {
    const input = $('#planGateAnswer');
    const hint = $('#planGateHint');
    const val = input ? input.value.trim() : '';
    if (val === '' || Number(val) !== gateAnswer) {
      if (hint) hint.textContent = 'That answer is not right. Please try again.';
      if (input) { input.value = ''; input.focus(); }
      return;
    }
    openUnlockPanel();
  }

  function openUnlockPanel() {
    const s = current();
    const price = PLAN.priceText();
    if (s.guest) { openGate(); return; }
    if (CHECKOUT.mode === 'link' && CHECKOUT.url) {
      window.location.href = CHECKOUT.url;
      return;
    }
    showPanel(
      '<h3 id="planModalTitle">Unlock Brain Storm</h3>' +
      '<p class="planmodal-price">' + price + ' <small>once per account, forever</small></p>' +
      '<ul class="planmodal-list">' +
        '<li>Full 25-question Brain Storm Junior test with topic results</li>' +
        '<li>Full Brain Storm Pro adult test</li>' +
        '<li>Full results history, printable progress report and certificate</li>' +
        '<li>All future question packs</li>' +
      '</ul>' +
      '<p class="planmodal-note">Checkout is coming soon. No payment can be taken here today.</p>' +
      '<p class="planmodal-note">To unlock now, contact the site owner (Farhan Kazi) and ask for a manual unlock for your username.</p>' +
      '<div class="planmodal-btns"><button class="bigbtn primary" type="button" onclick="PLAN_UI.closeGate()">Close</button></div>'
    );
  }

  function showPanel(html) {
    ensureModal();
    const body = $('#planModalBody');
    if (body) body.innerHTML = html;
    const wrap = $('#planModal');
    if (wrap) wrap.hidden = false;
  }

  function closeGate() {
    gateOpen = false;
    gateAnswer = null;
    const wrap = $('#planModal');
    if (wrap) wrap.hidden = true;
  }

  return {
    CHECKOUT: CHECKOUT,
    refresh: refresh,
    current: current,
    onChange: onChange,
    renderBanner: renderBanner,
    openGate: openGate,
    closeGate: closeGate
  };
})();
