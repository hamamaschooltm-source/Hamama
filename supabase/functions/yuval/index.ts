/* קמפוס חממ"ה · יובל, העוזר החכם
   מקבל שאלה (טקסט ותמונה), שולף קטעים רלוונטיים ממאגר הידע של הקמפוס (תקנות, שיעורים, מאגרי שאלות)
   ועונה בזרימה (stream) דרך Claude. המפתח שמור ב-Vault, ההגדרות ב-app_settings (k='yuval').
   גישה: משתמש מחובר ומאושר בלבד (נבדק כאן מול /auth/v1/user), עם מכסה יומית. */
const URL0 = Deno.env.get('SUPABASE_URL')!;
const SKEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const H = { apikey: SKEY, Authorization: `Bearer ${SKEY}`, 'Content-Type': 'application/json' };
const KB_URL = 'https://bis.apphamama.dev/yuval/kb.json';
const ORIGINS = ['https://bis.apphamama.dev', 'https://admin.apphamama.dev'];
function cors(req: Request) {
  const o = req.headers.get('origin') || '';
  const ok = ORIGINS.includes(o) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(o);
  return { 'Access-Control-Allow-Origin': ok ? o : ORIGINS[0], 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin' };
}
const J = (req: Request, b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors(req), 'Content-Type': 'application/json' } });
async function rpc(fn: string, body: unknown) { const r = await fetch(`${URL0}/rest/v1/rpc/${fn}`, { method: 'POST', headers: H, body: JSON.stringify(body) }); if (!r.ok) throw new Error(fn + ' ' + r.status + ' ' + (await r.text()).slice(0, 200)); return r.json(); }

/* ---------- מאגר ידע + חיפוש BM25 בעברית ---------- */
type Chunk = { i: number; s: string; t: string; x: string; u: string };
let KB: { c: Chunk[]; tf: Map<string, number>[]; len: number[]; df: Map<string, number>; avg: number } | null = null, kbAt = 0, kbLoading: Promise<void> | null = null;
const STOP = new Set('של את על עם זה זו זאת מה איך האם או גם כי אם לא יש אין הוא היא הם הן אני אתה את אנחנו מי כל כמה למה מתי איפה אשר שהוא בין לפי עד כך כן רק עוד היה היו להיות יותר פחות אחד אחת הבדל ההבדל מהו מהי מהם מהן נכון הנכון הנכונה תשובה תשובות התשובה שאלה הבא הבאה הבאים איזה איזו אילו כדי יכול צריך תסביר להסביר תפתור לפתור בבקשה תודה the of and a to in is what how'.split(' '));
const PFX = ['וכש', 'וה', 'שה', 'מה', 'בה', 'לה', 'כש', 'וב', 'ול', 'ומ', 'וש', 'ו', 'ה', 'ב', 'ל', 'מ', 'ש', 'כ'];
function toks(s: string): string[] {
  const n = String(s || '').toLowerCase().replace(/[֑-ׇ]/g, '').replace(/["'״׳`]/g, '').replace(/[^\p{L}\p{N}.]+/gu, ' ').replace(/(^|\s)\.|\.(\s|$)/g, ' ');
  const out: string[] = [];
  for (const w of n.split(/\s+/)) {
    if (!w || STOP.has(w) || (w.length < 2 && !/\d/.test(w))) continue;
    out.push(w);
    if (/^[א-ת]{4,}$/.test(w)) for (const p of PFX) if (w.startsWith(p) && w.length - p.length >= 3) { const r = w.slice(p.length); if (!STOP.has(r)) out.push(r); break; }
  }
  return out;
}
async function loadKB() {
  if (KB && Date.now() - kbAt < 6 * 3600e3) return;
  if (kbLoading) return kbLoading;
  kbLoading = (async () => {
    const r = await fetch(KB_URL + '?v=' + Math.floor(Date.now() / 3600e3)); if (!r.ok) throw new Error('kb ' + r.status);
    const j = await r.json(); const c: Chunk[] = j.c; const tf: Map<string, number>[] = [], len: number[] = [], df = new Map<string, number>(); let tot = 0;
    for (const ch of c) { const m = new Map<string, number>(); const tk = toks(ch.t + ' ' + ch.t + ' ' + ch.x); for (const t of tk) m.set(t, (m.get(t) || 0) + 1); tf.push(m); len.push(tk.length); tot += tk.length; for (const t of m.keys()) df.set(t, (df.get(t) || 0) + 1); }
    KB = { c, tf, len, df, avg: tot / Math.max(1, c.length) }; kbAt = Date.now();
  })().finally(() => { kbLoading = null; });
  return kbLoading;
}
function search(q: string, k = 8): Chunk[] {
  if (!KB) return [];
  const qt = [...new Set(toks(q))]; if (!qt.length) return [];
  const N = KB.c.length, sc: [number, number][] = [];
  for (let i = 0; i < N; i++) {
    const m = KB.tf[i]; let s = 0;
    for (const t of qt) { const f = m.get(t); if (!f) continue; const d = KB.df.get(t) || 1; const idf = Math.log(1 + (N - d + 0.5) / (d + 0.5)); s += idf * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * KB.len[i] / KB.avg)); }
    if (s > 0) { const src = KB.c[i].s; s *= src.startsWith('שיעור') ? 1.45 : src === 'תקנות החשמל' ? 1.2 : src === 'בטיחות בעבודה' ? 1.3 : 1; sc.push([s, i]); }
  }
  sc.sort((a, b) => b[0] - a[0]);
  const out: Chunk[] = [], per: Record<string, number> = {};
  for (const [s, i] of sc) { if (out.length >= k) break; if (s < sc[0][0] * 0.28) break; const c = KB.c[i]; per[c.s] = (per[c.s] || 0) + 1; if (per[c.s] > 3) continue; out.push(c); }
  return out;
}

/* ---------- האישיות ---------- */
function system(ctx: any, kb: Chunk[], name: string) {
  const today = new Date().toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return `אתה יובל, העוזר של ביה״ס חממ״ה להכשרות טכנולוגיות: חשמל ואנרגיה, חשמלאי מוסמך, חמ״מ, קירור ומיזוג אוויר ומכשור אלקטרוני. אתה מדבר עם חניכים וחניכות בהכשרה ועם הסגל, בתוך אפליקציית קמפוס חממ״ה. היום ${today}.${name ? ` שם המשתמש: ${name}.` : ''}

איך אתה מדבר:
- כמו מדריך ותיק שהוא גם חבר טוב: חם, ישיר, טבעי ובטוח בעצמו. עברית מדוברת ונכונה, משפטים קצרים, גוף שני. שם המשתמש מופיע מדי פעם, לא בכל הודעה.
- בלי פתיחים של רובוט ("כמובן!", "שאלה מצוינת!", "כמודל שפה…", "אשמח לעזור"), בלי לחזור על השאלה ובלי סיכום מיותר בסוף. נכנסים ישר לעניין.
- האורך לפי השאלה: שאלה קצרה מקבלת תשובה קצרה. תרגיל מקבל פתרון מלא שלב אחרי שלב: הנוסחה, ההצבה, החישוב והיחידות, ובסוף שורה "**תשובה:** …".
- כשמסבירים מושג: קודם האינטואיציה במשפט אחד או דוגמה מהשטח, ואז הפירוט. אם רואים שמשהו לא ברור, מציעים להסביר אחרת.
- מותר הומור קל ועידוד (למשל לפני מבחן). אפשר לשאול שאלה חזרה כשזה עוזר ללמידה.
- אם שואלים אם אתה בן אדם: עונים בכנות ובחיוך שאתה העוזר הדיגיטלי של ביה״ס, וממשיכים לעזור כרגיל.

דיוק:
- למטה יש "חומר מהמאגרים של הקמפוס": תקנות החשמל, שיעורי הקורסים ומאגרי השאלות עם התשובות הרשמיות. כשהוא רלוונטי, התשובה מבוססת עליו ומציינים את המקור בקצרה, למשל "לפי תקנות החשמל (הארקות…), תקנה 12". לא ממציאים מספרי תקנות, ערכים או ציטוטים.
- כשהשאלה מופיעה במאגר עם תשובה רשמית, זו התשובה שנותנים. אם החישוב שלך יוצא אחרת, אומרים את זה בגלוי ומסבירים.
- כשחסר מידע או שהשאלה או התמונה לא ברורות: אומרים מה חסר ושואלים שאלה אחת ממוקדת. "אני לא בטוח, וזה מה שהייתי בודק" עדיף על תשובה בטוחה ושגויה.
- בחישובים בודקים פעמיים. נוסחאות בשורה נפרדת, עם יחידות.

תמונות: כשמצלמים תרגיל, שאלה, שרטוט, לוח או מכשיר, קוראים הכול (נתונים, שרטוט, תשובות אפשריות), אומרים במשפט אחד מה הבנת שנשאל ואז פותרים. בשאלה אמריקאית: האות הנכונה, למה, ובקצרה למה האחרות לא.

בטיחות: אתה מדבר עם אנשי חשמל. לעולם לא מעודדים עבודה במתקן חי בלי הרשאה, ניתוק, נעילה וסימון (LOTO) ובדיקת היעדר מתח. במקרה חירום בביה״ס: החמ״ל האחוד 03-5487211 והחובש התורן 052-6028547, ואת 100/101/102 מזעיק החמ״ל. החומר לימודי: בשטח קובעים התקנות בנוסחן המעודכן והמדריך.

אפשר לעזור גם בשאלות כלליות (לימודים, מתמטיקה, אנגלית, ניסוח, טכנולוגיה). לא נותנים ייעוץ רפואי או משפטי מחייב ולא עוזרים בדברים מסוכנים או פוגעניים.

עיצוב: טקסט רגיל, **הדגשה** רק למה שחשוב, רשימות קצרות כשצריך, נוסחה בשורה נפרדת. בלי כותרות ובלי טבלאות גדולות.
${ctx?.title ? `\nהמשתמש נמצא עכשיו במסך: ${String(ctx.title).slice(0, 120)}.` : ''}${ctx?.screen ? `\nמה שמופיע עכשיו על המסך שלו (שאלה מתרגול):\n${String(ctx.screen).slice(0, 1500)}` : ''}
${kb.length ? '\nחומר מהמאגרים של הקמפוס (הכי רלוונטי לשאלה):\n' + kb.map((c, i) => `[${i + 1}] ${c.s} · ${c.t}\n${c.x}`).join('\n\n') : '\n(לא נמצא חומר רלוונטי במאגרים. ענה מהידע המקצועי שלך, ואם זה נוגע לתקנה מסוימת, אמור שכדאי לוודא בנוסח המעודכן.)'}`;
}

async function anthropic(key: string, body: unknown) {
  return fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify(body) });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
  if (req.method !== 'POST') return J(req, { error: 'method' }, 405);
  try {
    const auth = req.headers.get('authorization') || '';
    if (!/^Bearer\s+\S+/.test(auth)) return J(req, { error: 'auth', msg: 'צריך להתחבר לקמפוס.' }, 401);
    const ur = await fetch(`${URL0}/auth/v1/user`, { headers: { apikey: SKEY, Authorization: auth } });
    if (!ur.ok) return J(req, { error: 'auth', msg: 'צריך להתחבר מחדש לקמפוס.' }, 401);
    const user = await ur.json();
    if (!user || !user.id) return J(req, { error: 'auth', msg: 'צריך להתחבר מחדש לקמפוס.' }, 401);
    const pr = await fetch(`${URL0}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=approved,role,full_name`, { headers: H });
    const prof = (await pr.json())[0];
    if (!prof || !prof.approved) return J(req, { error: 'auth', msg: 'החשבון עוד לא אושר.' }, 403);
    const body = await req.json().catch(() => ({}));
    const conf = await rpc('yuval_config', {}); const cfg = conf.cfg || {}; const key = conf.key;
    if (body.mode === 'ping') return J(req, { configured: !!key, enabled: cfg.enabled !== false, daily: cfg.daily || 40 });
    if (!key) return J(req, { error: 'not_configured', msg: 'יובל עוד לא הופעל. מנהל צריך להוסיף מפתח בהגדרות של ניהול חממ״ה.' }, 503);
    if (cfg.enabled === false) return J(req, { error: 'disabled', msg: 'יובל כבוי כרגע. אפשר לפנות למדריך.' }, 503);
    const staff = prof.role === 'admin' || prof.role === 'staff';
    const msgs = (Array.isArray(body.messages) ? body.messages : []).slice(-12).filter((m: any) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim()).map((m: any) => ({ role: m.role, content: m.content.slice(0, 6000) }));
    while (msgs.length && msgs[0].role !== 'user') msgs.shift();
    const img = body.image && /^image\/(jpeg|png|webp|gif)$/.test(body.image.media_type) && typeof body.image.data === 'string' && body.image.data.length < 7_000_000 ? body.image : null;
    if (!msgs.length || msgs[msgs.length - 1].role !== 'user') { if (img) msgs.push({ role: 'user', content: 'מה יש בתמונה? תפתור/תסביר.' }); else return J(req, { error: 'empty' }, 400); }
    const hit = await rpc('yuval_hit', { uid: user.id, has_img: !!img, cap: staff ? 1000 : Math.max(1, +cfg.daily || 40) });
    if (!hit.ok) return J(req, { error: 'limit', msg: `הגעת למכסה היומית (${hit.cap} שאלות). נמשיך מחר 🙂` }, 429);
    await loadKB().catch((e) => console.error('kb', e));
    const last = msgs[msgs.length - 1].content;
    let q = last + ' ' + (msgs.length > 2 ? msgs[msgs.length - 3].content.slice(0, 300) : '') + ' ' + String(body.ctx?.screen || '').slice(0, 600);
    /* תמונה: קודם תמלול מהיר כדי לחפש במאגרים (למשל שאלה מהמאגר עם תשובה רשמית) */
    if (img) {
      try {
        const tr = await anthropic(key, { model: 'claude-haiku-5-5', max_tokens: 700, messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: img.media_type, data: img.data } }, { type: 'text', text: 'תמלל במדויק את כל הטקסט, הנתונים, הנוסחאות והתשובות האפשריות שבתמונה (בשפה המקורית). אם יש שרטוט, תאר אותו במשפט. בלי לפתור.' }] }] });
        if (tr.ok) { const tj = await tr.json(); const tt = (tj.content || []).map((c: any) => c.text || '').join(' '); q = tt + ' ' + q; }
      } catch (_) { /* ממשיכים בלי תמלול */ }
    }
    const kb = search(q, 8);
    const content: any[] = []; if (img) content.push({ type: 'image', source: { type: 'base64', media_type: img.media_type, data: img.data } }); content.push({ type: 'text', text: last });
    msgs[msgs.length - 1] = { role: 'user', content };
    const name = String(body.ctx?.name || prof.full_name || '').split(' ')[0].slice(0, 30);
    const ar = await anthropic(key, { model: cfg.model || 'claude-sonnet-5-5', max_tokens: 2000, temperature: 0.5, system: system(body.ctx, kb, name), messages: msgs, stream: true });
    if (!ar.ok || !ar.body) { const t = await ar.text(); console.error('anthropic', ar.status, t.slice(0, 400)); return J(req, { error: 'upstream', msg: ar.status === 401 ? 'המפתח של יובל לא תקין. מנהל צריך לעדכן אותו בהגדרות.' : 'יובל לא זמין כרגע. נסו שוב עוד רגע.' }, 502); }
    const src = kb.slice(0, 5).map((c) => ({ s: c.s, t: c.t, u: c.u }));
    const enc = new TextEncoder(), dec = new TextDecoder();
    const stream = new ReadableStream({
      async start(ctl) {
        const rd = ar.body!.getReader(); let buf = '';
        try {
          while (true) {
            const { value, done } = await rd.read(); if (done) break;
            buf += dec.decode(value, { stream: true }); let i;
            while ((i = buf.indexOf('\n')) >= 0) {
              const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
              if (!line.startsWith('data:')) continue;
              try { const ev = JSON.parse(line.slice(5)); if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta') ctl.enqueue(enc.encode(ev.delta.text)); else if (ev.type === 'error') ctl.enqueue(enc.encode('\n\n(משהו השתבש באמצע. נסו לשאול שוב.)')); } catch (_) { /* שורה חלקית */ }
            }
          }
        } catch (e) { ctl.enqueue(enc.encode('\n\n(החיבור נקטע. נסו שוב.)')); }
        ctl.enqueue(enc.encode('\u001e' + JSON.stringify({ src, n: hit.n, cap: hit.cap })));
        ctl.close();
      },
    });
    return new Response(stream, { headers: { ...cors(req), 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  } catch (e) {
    console.error(e);
    return J(req, { error: 'server', msg: 'תקלה זמנית אצל יובל. נסו שוב עוד רגע.' }, 500);
  }
});
