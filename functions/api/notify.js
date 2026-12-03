/* קמפוס חממ"ה – התראת מייל למנהל על הרשמה חדשה.
   נקרא מ-Supabase (Trigger במסד, דרך pg_net) בכל פעם שנרשם משתמש חדש.

   משתני סביבה ב-Cloudflare Pages (Settings → Variables and Secrets):
     RESEND_API_KEY  – מפתח ה-API של Resend (סוד)
     NOTIFY_SECRET   – אותו ערך שמופיע ב-supabase-setup.sql (סוד)
     ADMIN_EMAIL     – לא חובה. ברירת מחדל: hamama.school.tm@gmail.com
   המפתחות נשמרים רק בשרת של Cloudflare ולעולם לא מגיעים לדפדפן. */

const DEFAULT_ADMIN = 'hamama.school.tm@gmail.com';
const FROM = 'קמפוס חממ"ה <onboarding@resend.dev>';
const SUPABASE_EDITOR = 'https://supabase.com/dashboard/project/wyceomianzohukvsmgwz/editor';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// השוואה בזמן קבוע, כדי שלא אפשר יהיה לנחש את הסוד לפי זמני תגובה
function same(a, b) {
  a = String(a || ''); b = String(b || '');
  if (!a || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export async function onRequestPost({ request, env }) {
  if (!env.NOTIFY_SECRET || !env.RESEND_API_KEY) {
    return new Response('server not configured', { status: 500 });
  }
  if (!same(request.headers.get('x-notify-secret'), env.NOTIFY_SECRET)) {
    return new Response('forbidden', { status: 403 });
  }

  let u;
  try { u = await request.json(); } catch { return new Response('bad request', { status: 400 }); }

  const email = String(u.email || '').slice(0, 200);
  const name = String(u.full_name || '').slice(0, 120) || '(לא צוין)';
  let when = '';
  try {
    when = new Intl.DateTimeFormat('he-IL', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Jerusalem' })
      .format(u.created_at ? new Date(u.created_at) : new Date());
  } catch { when = new Date().toISOString(); }

  const html = `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#10291c">
  <h2 style="margin:0 0 12px;color:#145c33">נרשם/ה משתמש/ת חדש/ה לקמפוס חממ"ה</h2>
  <table cellpadding="6" style="border-collapse:collapse">
    <tr><td><b>שם מלא:</b></td><td>${esc(name)}</td></tr>
    <tr><td><b>אימייל:</b></td><td dir="ltr" style="text-align:right">${esc(email)}</td></tr>
    <tr><td><b>מועד ההרשמה:</b></td><td>${esc(when)}</td></tr>
  </table>
  <p>המשתמש/ת ממתין/ה לאישור ולא יכול/ה לגשת לתוכן עד שתאשר/י.</p>
  <p><b>לאישור:</b> פותחים את טבלת <b>profiles</b> ב-Supabase ומסמנים את <b>approved</b> כ-<b>true</b> בשורה של המשתמש.</p>
  <p><a href="${SUPABASE_EDITOR}" style="display:inline-block;background:#145c33;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold">פתיחת הטבלה ב-Supabase</a></p>
</div>`;

  const text = `נרשם/ה משתמש/ת חדש/ה לקמפוס חממ"ה\nשם מלא: ${name}\nאימייל: ${email}\nמועד: ${when}\n\nלאישור: Supabase → Table Editor → profiles → approved = true\n${SUPABASE_EDITOR}`;

  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: FROM,
      to: [env.ADMIN_EMAIL || DEFAULT_ADMIN],
      reply_to: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined,
      subject: `הרשמה חדשה ממתינה לאישור: ${name}`,
      html,
      text
    })
  });

  if (!r.ok) {
    const detail = await r.text().catch(() => '');
    console.log('resend error', r.status, detail);
    return new Response('email failed', { status: 502 });
  }
  return new Response('ok', { status: 200 });
}
