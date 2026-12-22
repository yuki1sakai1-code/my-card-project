/* Contact form: posts to /api/contact (Cloudflare Pages Function). Turnstile token is read from the widget. */
(function () {
  var form = document.getElementById('contact-form');
  if (!form) return;
  var en = document.documentElement.lang === 'en';
  var M = en ? {
    sending: 'Sending…', ok: 'Thank you! Your message has been sent. I will reply by email.',
    invalid_name: 'Please enter your name.', invalid_email: 'Please enter a valid email address.',
    invalid_message: 'Please write your message (10 to 5,000 characters).', consent_required: 'Please agree to the privacy policy.',
    captcha_failed: 'The spam check failed. Please try again.', captcha_unavailable: 'The spam check is unavailable. Please try again later.',
    network: 'Could not reach the server. Please try again later.', other: 'Sorry, the message could not be sent. Please try again later.',
    ts_wait: 'The spam check is still running. Please wait a few seconds and press Send again.',
    ts_error: 'The spam check failed. Please reload the page or try another browser.',
    ts_blocked: 'The spam check could not be loaded. Please turn off ad blockers for this page or try another browser.'
  } : {
    sending: '送信中…', ok: '送信しました。お問い合わせありがとうございます。内容を確認して、メールでご連絡します。',
    invalid_name: 'お名前を入力してください。', invalid_email: 'メールアドレスの形式を確認してください。',
    invalid_message: 'お問い合わせ内容を10文字以上5,000文字以内で入力してください。', consent_required: 'プライバシーポリシーへの同意をお願いします。',
    captcha_failed: 'スパム対策の確認に失敗しました。もう一度お試しください。', captcha_unavailable: 'スパム対策が利用できません。しばらくしてからお試しください。',
    network: '通信に失敗しました。しばらくしてからお試しください。', other: '送信できませんでした。しばらくしてからもう一度お試しください。',
    ts_wait: 'スパム対策の確認がまだ終わっていません。数秒待ってから、もう一度押してください。',
    ts_error: 'スパム対策の確認に失敗しました。ページを再読み込みするか、別のブラウザでお試しください。',
    ts_blocked: 'スパム対策を読み込めませんでした。広告ブロックをこのページだけオフにするか、別のブラウザでお試しください。'
  };
  var status = document.getElementById('contact-status');
  var btn = form.querySelector('button[type="submit"]');
  function say(msg, ok) { status.textContent = msg; status.className = 'contact-status ' + (ok ? 'is-ok' : 'is-error'); }
  // Turnstile の結果。失敗したままのあいだは送信ボタンを押せなくし、成功したら元に戻す
  var tsFailed = false;
  window.dwTsErr = function () { tsFailed = true; btn.disabled = true; say(M.ts_error, false); return true; };
  window.dwTsOk = function () { if (tsFailed) { tsFailed = false; btn.disabled = false; status.textContent = ''; status.className = 'contact-status'; } };
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = new FormData(form);
    var payload = {
      name: f.get('name'), email: f.get('email'), category: f.get('category'), message: f.get('message'),
      website: f.get('website'), consent: f.get('consent') === 'on', token: f.get('cf-turnstile-response'), lang: en ? 'en' : 'ja'
    };
    if (!payload.token) { say(window.turnstile ? (tsFailed ? M.ts_error : M.ts_wait) : M.ts_blocked, false); return; } // 確認が済む前は送らない
    btn.disabled = true; say(M.sending, true);
    fetch('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (d) {
        if (d.ok) { say(M.ok, true); form.reset(); }
        else { say(M[d.error] || M.other, false); btn.disabled = false; }
        if (window.turnstile) try { window.turnstile.reset(); } catch (x) {}
        if (d.ok) btn.disabled = false;
      })
      .catch(function () { say(M.network, false); btn.disabled = false; if (window.turnstile) try { window.turnstile.reset(); } catch (x) {} });
  });
})();
