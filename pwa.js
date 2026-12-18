/* Register the Brain Storm service worker.
   The worker caches the app shell and games for offline use.
   Account and results calls go to Supabase and are never cached. */
(function () {
  'use strict';
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').catch(function () { /* offline still works without it */ });
  });
})();
