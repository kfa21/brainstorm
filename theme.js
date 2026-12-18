/* Day / night theme switch.
   The inline head script sets data-theme before first paint.
   This file handles the button and the saved choice. */
(function () {
  'use strict';

  var KEY = 'bs_theme';
  var root = document.documentElement;

  function systemTheme() {
    return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'night' : 'day';
  }

  function savedTheme() {
    try {
      var value = localStorage.getItem(KEY);
      return (value === 'day' || value === 'night') ? value : null;
    } catch (e) {
      return null;
    }
  }

  function labelFor(theme) {
    return theme === 'night' ? 'Switch to day mode' : 'Switch to night mode';
  }

  function apply(theme) {
    root.setAttribute('data-theme', theme);
    var btn = document.querySelector('.theme-toggle');
    if (!btn) return;
    btn.textContent = theme === 'night' ? '☀️' : '🌙';
    btn.setAttribute('aria-label', labelFor(theme));
    btn.setAttribute('title', labelFor(theme));
  }

  function init() {
    var btn = document.querySelector('.theme-toggle');
    var current = root.getAttribute('data-theme');
    apply(current === 'night' ? 'night' : 'day');

    if (btn) {
      btn.addEventListener('click', function () {
        var next = root.getAttribute('data-theme') === 'night' ? 'day' : 'night';
        try { localStorage.setItem(KEY, next); } catch (e) { /* private mode */ }
        apply(next);
      });
    }

    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      var onChange = function (e) {
        if (!savedTheme()) apply(e.matches ? 'night' : 'day');
      };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
