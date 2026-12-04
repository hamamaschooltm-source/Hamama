/* קמפוס חממ"ה – שליחת התראות דחיפה (Web Push).
   נקרא מהמסד (טריגר על public.notifications, דרך pg_net) עם רשימת מזהי התראות.
   המפתחות נשמרים ב-Vault ונקראים דרך public.push_config (רק service_role). */
import { sendPush } from './webpush.js';

const URL0 = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };
const APP_ORIGIN: Record<string, string> = { users: 'https://bis.apphamama.dev', admin: 'https://admin.apphamama.dev' };

let cfgCache: any = null, cfgAt = 0;
async function cfg() {
  if (cfgCache && Date.now() - cfgAt < 300000) return cfgCache;
  const r = await fetch(`${URL0}/rest/v1/rpc/push_config`, { method: 'POST', headers: H, body: '{}' });
  if (!r.ok) throw new Error('config ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const c = await r.json();
  cfgCache = { secret: c.secret, pub: c.pub, jwk: JSON.parse(c.jwk), subject: 'mailto:hamama.school.tm@gmail.com' };
  cfgAt = Date.now();
  return cfgCache;
}
function same(a: string, b: string) {
  a = String(a || ''); b = String(b || ''); if (!a || a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0;
}
async function rest(path: string, init: RequestInit = {}) {
  const r = await fetch(`${URL0}/rest/v1/${path}`, { ...init, headers: { ...H, ...(init.headers || {}) } });
  if (!r.ok) throw new Error(path.split('?')[0] + ' ' + r.status + ' ' + (await r.text()).slice(0, 200));
  return r.status === 204 ? null : r.json();
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  let c;
  try { c = await cfg(); } catch (e) { console.log(String(e)); return new Response('config error', { status: 500 }); }
  if (!same(req.headers.get('x-push-secret') || '', c.secret)) return new Response('forbidden', { status: 403 });
  let b: any; try { b = await req.json(); } catch { return new Response('bad request', { status: 400 }); }
  const ids = (Array.isArray(b.ids) ? b.ids : []).map(Number).filter(Number.isFinite).slice(0, 2000);
  if (!ids.length) return Response.json({ sent: 0 });

  const notes: any[] = [];
  for (let i = 0; i < ids.length; i += 200)
    notes.push(...await rest(`notifications?select=id,user_id,app,kind,title,body,url&id=in.(${ids.slice(i, i + 200).join(',')})`));
  const uids = [...new Set(notes.map(n => n.user_id))];
  const subs: any[] = [];
  for (let i = 0; i < uids.length; i += 150)
    subs.push(...await rest(`push_subscriptions?select=id,user_id,app,endpoint,p256dh,auth&user_id=in.(${uids.slice(i, i + 150).join(',')})`));
  /* מספר ההתראות שלא נקראו, בשביל הסימון על סמל האפליקציה */
  const unread: Record<string, number> = {};
  if (subs.length) {
    const su = [...new Set(subs.map(s => s.user_id))];
    for (let i = 0; i < su.length; i += 150) {
      const rows = await rest(`notifications?select=user_id,app&read_at=is.null&user_id=in.(${su.slice(i, i + 150).join(',')})`);
      for (const r of rows) unread[r.user_id + r.app] = (unread[r.user_id + r.app] || 0) + 1;
    }
  }

  const jobs: (() => Promise<void>)[] = [];
  const gone: string[] = [], ok: string[] = [], bad: string[] = [];
  let sent = 0, failed = 0;
  for (const n of notes) {
    const payload = JSON.stringify({
      id: n.id, k: n.kind, t: n.title, b: n.body || '', u: new URL(n.url || '/', APP_ORIGIN[n.app]).href,
      n: unread[n.user_id + n.app] || 1
    });
    for (const s of subs) {
      if (s.user_id !== n.user_id || s.app !== n.app) continue;
      jobs.push(async () => {
        try {
          const st = await sendPush(s, payload, c, { urgency: n.kind === 'test' ? 'high' : 'normal' });
          if (st === 404 || st === 410) gone.push(s.id);
          else if (st >= 200 && st < 300) { ok.push(s.id); sent++; }
          else { bad.push(s.id); failed++; console.log('push', st, new URL(s.endpoint).host); }
        } catch (e) { bad.push(s.id); failed++; console.log('push error', String(e)); }
      });
    }
  }
  let p = 0;
  await Promise.all(Array.from({ length: Math.min(20, jobs.length) }, async () => { while (p < jobs.length) await jobs[p++](); }));

  const now = new Date().toISOString();
  try {
    if (gone.length) await rest(`push_subscriptions?id=in.(${gone.join(',')})`, { method: 'DELETE' });
    if (ok.length) await rest(`push_subscriptions?id=in.(${[...new Set(ok)].join(',')})`, { method: 'PATCH', body: JSON.stringify({ last_ok: now, fails: 0 }) });
    for (const id of new Set(bad)) {
      const [row] = await rest(`push_subscriptions?select=fails&id=eq.${id}`);
      if (row) await rest(`push_subscriptions?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ fails: (row.fails || 0) + 1 }) });
    }
  } catch (e) { console.log('bookkeeping', String(e)); }
  return Response.json({ notes: notes.length, sent, failed, removed: gone.length });
});
