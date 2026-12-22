/**
 * Cloudflare Pages Function: POST /api/contact
 * Verifies Cloudflare Turnstile, validates the form and emails it to the site owner through Resend.
 *
 * Environment variables (set in Cloudflare Pages > Settings > Variables and Secrets):
 *   RESEND_API_KEY   (secret)  Resend API key
 *   TURNSTILE_SECRET (secret)  Turnstile secret key
 *   CONTACT_TO       address that receives the messages
 *   CONTACT_FROM     optional sender, e.g. "Yu-ki Studio <contact@your-domain>" (default: Resend's onboarding sender)
 */
const CATEGORIES = ['collab', 'game', 'bug', 'other'];
const LABELS = { collab: 'コラボ・タイアップ', game: 'ゲームについて', bug: '不具合の報告', other: 'その他' };
const MAX = { name: 100, email: 254, message: 5000, body: 20000 };
// One @, no spaces, no characters that make an address ambiguous (<>,;:"()[]\), and a dot in the domain.
// Non-ASCII is allowed on purpose (international names and domains).
const EMAIL_RE = /^[^\s@<>,;:"()\[\]\\]+@[^\s@<>,;:"()\[\]\\]+\.[^\s@<>,;:"()\[\]\\]+$/;
// Internationalised domain -> ASCII (punycode) so that mail providers accept it as reply-to.
const asciiEmail = (e) => { try { const i = e.lastIndexOf('@'); return e.slice(0, i + 1) + new URL('http://' + e.slice(i + 1)).hostname; } catch { return e; } };

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
const clean = (v) => String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' ').trim(); // single line, no header injection

export async function onRequestPost({ request, env }) {
  if (!env.RESEND_API_KEY || !env.TURNSTILE_SECRET || !env.CONTACT_TO) return json({ ok: false, error: 'not_configured' }, 503);

  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return json({ ok: false, error: 'forbidden' }, 403);

  let body;
  try {
    const raw = await request.text();
    if (raw.length > MAX.body) return json({ ok: false, error: 'too_large' }, 413);
    body = JSON.parse(raw);
  } catch { return json({ ok: false, error: 'bad_request' }, 400); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ ok: false, error: 'bad_request' }, 400);
  // every text field must really be text (no objects / arrays)
  for (const k of ['name', 'email', 'message', 'token']) if (body[k] != null && typeof body[k] !== 'string') return json({ ok: false, error: 'bad_request' }, 400);

  if (body.website) return json({ ok: true }); // honeypot filled in: pretend it worked

  const name = clean(body.name);
  const email = clean(body.email);
  const category = CATEGORIES.includes(body.category) ? body.category : 'other';
  const message = String(body.message == null ? '' : body.message).replace(/\r\n/g, '\n').trim();
  const lang = body.lang === 'en' ? 'en' : 'ja';

  if (!name || name.length > MAX.name) return json({ ok: false, error: 'invalid_name' }, 400);
  if (!EMAIL_RE.test(email) || email.length > MAX.email) return json({ ok: false, error: 'invalid_email' }, 400);
  if (message.length < 10 || message.length > MAX.message) return json({ ok: false, error: 'invalid_message' }, 400);
  if (body.consent !== true) return json({ ok: false, error: 'consent_required' }, 400);

  const token = clean(body.token);
  if (!token) return json({ ok: false, error: 'captcha_failed' }, 400);
  let verified = false;
  try {
    const form = new FormData();
    form.append('secret', env.TURNSTILE_SECRET);
    form.append('response', token);
    const ip = request.headers.get('CF-Connecting-IP');
    if (ip) form.append('remoteip', ip);
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
    verified = !!(await r.json()).success;
  } catch { return json({ ok: false, error: 'captcha_unavailable' }, 502); }
  if (!verified) return json({ ok: false, error: 'captcha_failed' }, 400);

  const text = [
    `お名前: ${name}`,
    `メール: ${email}`,
    `種類: ${LABELS[category]}`,
    `言語: ${lang}`,
    '',
    message,
    '',
    '--',
    'Yu-ki Studio のお問い合わせフォームから送信されました。このメールに返信すると、送信者のメールアドレスに届きます。',
  ].join('\n');

  const send = (replyTo) => fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: env.CONTACT_FROM || 'Yu-ki Studio <onboarding@resend.dev>',
      to: [env.CONTACT_TO],
      ...(replyTo ? { reply_to: replyTo } : {}),
      subject: `[お問い合わせ] ${LABELS[category]} / ${name}`.slice(0, 200),
      text,
    }),
  });
  try {
    let r = await send(asciiEmail(email));
    // the provider refused the reply-to address (e.g. an unusual international address): do not lose the message
    if (r.status >= 400 && r.status < 500 && r.status !== 401 && r.status !== 403 && r.status !== 429) r = await send(null);
    if (!r.ok) return json({ ok: false, error: 'send_failed' }, 502);
  } catch { return json({ ok: false, error: 'send_failed' }, 502); }

  return json({ ok: true });
}

// Anything but POST is not allowed
export const onRequest = () => json({ ok: false, error: 'method_not_allowed' }, 405);
