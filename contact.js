/* =========================================================
   Brain Storm contact page
   Sends a message to the site owner through the Supabase
   contact_messages table (see sql/contact.sql).
   ========================================================= */
(function () {
  'use strict';

  const $ = function (sel) { return document.querySelector(sel); };

  async function send(e) {
    if (e) e.preventDefault();
    const hint = $('#contactHint');
    const btn = $('#contactBtn');

    /* A hidden trap field. A bot fills it; a person does not see it. */
    if ($('#contactWebsite').value) {
      hint.dataset.state = 'good';
      hint.textContent = 'Your message is sent. Thank you.';
      return;
    }

    const fields = {
      topic: $('#contactTopic').value,
      name: $('#contactName').value,
      email: $('#contactEmail').value,
      message: $('#contactMessage').value
    };

    if (!fields.topic) {
      hint.dataset.state = '';
      hint.textContent = 'Please pick a topic.';
      return;
    }
    if (fields.email.trim() && !ACCOUNT.emailLooksOk(fields.email)) {
      hint.dataset.state = '';
      hint.textContent = 'Type a valid email address, or leave it empty.';
      return;
    }
    if (fields.message.trim().length < 5) {
      hint.dataset.state = '';
      hint.textContent = 'Please type a short message (at least 5 marks).';
      return;
    }

    hint.dataset.state = '';
    hint.textContent = 'Sending…';
    btn.disabled = true;
    btn.textContent = 'Sending…';
    const out = await ACCOUNT.sendContactMessage(fields);
    btn.disabled = false;
    btn.textContent = 'Send message';
    if (!out.ok) {
      hint.textContent = out.error;
      return;
    }
    hint.dataset.state = 'good';
    hint.textContent = 'Your message is sent. Thank you. The site owner will read it.';
    $('#contactTopic').value = '';
    $('#contactName').value = '';
    $('#contactEmail').value = '';
    $('#contactMessage').value = '';
  }

  function init() {
    const form = $('#contactForm');
    if (!form) return;
    form.addEventListener('submit', send);
    ['contactTopic', 'contactName', 'contactEmail', 'contactMessage'].forEach(function (id) {
      const el = $('#' + id);
      if (!el) return;
      el.addEventListener('input', function () {
        const hint = $('#contactHint');
        if (hint.dataset.state === 'good') return;
        hint.textContent = '';
      });
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
