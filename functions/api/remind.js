/* קמפוס חממ"ה – תזכורות במייל לתלמידים שלא נכנסו זמן מה, וסיכום למנהל.
   נקרא מ-Supabase (pg_cron → public.run_reminders → pg_net) עם אותו סוד של /api/notify.
   משתני סביבה: RESEND_API_KEY, NOTIFY_SECRET, ADMIN_EMAIL (לא חובה), MAIL_FROM (לא חובה; דורש דומיין מאומת ב-Resend
   כדי לשלוח לתלמידים. בלי דומיין מאומת Resend שולח רק לכתובת של בעל החשבון, ולכן יגיע רק הסיכום למנהל). */
const DEFAULT_ADMIN = 'hamama.school.tm@gmail.com';
const DEFAULT_FROM = 'קמפוס חממ"ה <onboarding@resend.dev>';
const APP = 'https://bis.apphamama.dev/';
const ADMIN_APP = 'https://admin.apphamama.dev/';
const EMRX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function same(a, b) { a = String(a || ''); b = String(b || ''); if (!a || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
async function send(env, to, subject, html, text) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.MAIL_FROM || DEFAULT_FROM, to: [to], subject, html, text })
  });
  if (!r.ok) console.log('resend', r.status, (await r.text().catch(() => '')).slice(0, 300));
  return r.ok;
}
export async function onRequestPost({ request, env }) {
  if (!env.NOTIFY_SECRET || !env.RESEND_API_KEY) return new Response('server not configured', { status: 500 });
  if (!same(request.headers.get('x-notify-secret'), env.NOTIFY_SECRET)) return new Response('forbidden', { status: 403 });
  let b; try { b = await request.json(); } catch { return new Response('bad request', { status: 400 }); }
  const users = (Array.isArray(b.users) ? b.users : []).slice(0, 200);
  const days = Math.max(2, Math.min(60, +b.days || 7));
  let sent = 0, failed = 0;
  if (b.students !== false) {
    for (const u of users.slice(0, 45)) {   /* מגבלת בקשות-משנה של Worker */
      const email = String(u.email || '').slice(0, 200);
      if (!EMRX.test(email)) continue;
      const name = String(u.name || '').slice(0, 80);
      const html = `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#10291c">
<p>שלום${name ? ' ' + esc(name) : ''},</p>
<p>שמנו לב שלא נכנסת לקמפוס חממ"ה כבר ${days} ימים או יותר. ההתקדמות שלך שמורה, ואפשר להמשיך בדיוק מאיפה שעצרת.</p>
<p><a href="${APP}" style="display:inline-block;background:#145c33;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold">להמשך הלימוד</a></p>
<p style="color:#5b7466;font-size:13px">קיבלת את ההודעה כי את/ה רשום/ה לקמפוס של ביה"ס חממ"ה להכשרות טכנולוגיות.</p></div>`;
      const ok = await send(env, email, 'מחכים לך בקמפוס חממ"ה', html, `שלום ${name},\nלא נכנסת לקמפוס חממ"ה כבר ${days} ימים. ההתקדמות שלך שמורה.\nלהמשך: ${APP}`);
      ok ? sent++ : failed++;
    }
  }
  if (b.digest !== false && users.length) {
    const rows = users.map(u => `<tr><td>${esc(u.name || '(ללא שם)')}</td><td dir="ltr">${esc(u.email)}</td><td>${u.last ? esc(new Date(u.last).toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem' })) : '—'}</td></tr>`).join('');
    const html = `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#10291c">
<h2 style="color:#145c33;margin:0 0 10px">${users.length} תלמידים לא נכנסו ${days} ימים או יותר</h2>
<table cellpadding="6" style="border-collapse:collapse" border="1"><tr><th>שם</th><th>אימייל</th><th>פעילות אחרונה</th></tr>${rows}</table>
<p>${b.students !== false ? `נשלחו תזכורות: ${sent}${failed ? ` · לא נשלחו: ${failed} (צריך דומיין מאומת ב-Resend כדי לשלוח לתלמידים)` : ''}` : 'שליחת תזכורות לתלמידים כבויה בהגדרות.'}</p>
<p><a href="${ADMIN_APP}">לממשק הניהול</a></p></div>`;
    await send(env, env.ADMIN_EMAIL || DEFAULT_ADMIN, `תזכורות: ${users.length} תלמידים לא פעילים`, html, `${users.length} תלמידים לא נכנסו ${days} ימים. ${ADMIN_APP}`);
  }
  return new Response(JSON.stringify({ sent, failed }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}
