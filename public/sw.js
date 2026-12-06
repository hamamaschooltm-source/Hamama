/* קמפוס חממ"ה – Service Worker. נוצר אוטומטית בכל build (אין לערוך ידנית).
   גרסה: b30a6c2e84  –  קובץ זה משתנה בכל פריסה, ולכן הדפדפן מתקין אותו אוטומטית.

   שלוש שכבות מטמון:
   1. hamama-<BUILD>   – דף הבית, קבצים קטנים והכלים עצמם (apps/*.htm). מתחלף בכל גרסה.
   2. hamama-packs     – חבילות גדולות (ספרים, חוק החשמל) ותמונות שאלות התרגול. נשמר בין גרסאות;
                         כל קובץ נבדק מול ה-hash שלו ב-deploy-manifest.json, וקובץ שהשתנה נמחק ומוריד מחדש.
   3. vaada-assets-v1  – נכסי "הכנה לוועדה" (שמות לפי תוכן). נשמר בין גרסאות.

   הורדה לשימוש בלי אינטרנט מתבצעת רק כשהדף מבקש אותה (הודעה hm:'warm' / hm:'pack'),
   והדף מבקש אותה רק בהסכמת המשתמש או ב-WiFi/מחשב (ראו index.html → OFF). */
const BUILD = 'b30a6c2e84';
const CACHE = 'hamama-' + BUILD;
const PCACHE = 'hamama-packs';
const VCACHE = 'vaada-assets-v1';
const SCOPE = self.registration.scope;
// השורש (./) ולא index.html: ב-Cloudflare index.html מפנה (307) לשורש, ותשובה מופנית אסורה לניווט
const INDEX = SCOPE;
const ROOT = new URL(SCOPE).pathname;
const META = SCOPE + '__hm/';   // מפתחות פנימיים במטמון החבילות (לא קבצים אמיתיים)
// קבצים קטנים שנחוצים מיד (נשמרים בהתקנה)
const STATIC = ['manifest.json', 'icon-192.png', 'icon-512.png', 'icon-maskable-192.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'logo_hamama.png', 'reels.json',
  'gallery-1.jpg', 'gallery-2.jpg', 'gallery-3.jpg', 'gallery-4.jpg', 'gallery-5.jpg', 'video_home_poster.jpg', 'course-elec.webp', 'course-hamam.webp', 'course-hvac.webp', 'course-svc.webp', 'course-vaada.webp', 'sim-lab.webp', 'sim-vr.webp', 'sim-plan.webp', 'game-wire.webp', 'game-circuit.webp', 'game-logic.webp', 'game-hazard.webp', 'game-word.webp', 'apps/vr-assets/manifest.json', 'vendor/supabase.js', 'notif.js', 'notif.css', 'hmedit.js', 'yuval.js',
  'forms/ishur-haasakat-hashmalai.pdf', 'forms/ishur-haasakat-hashmalai.doc', 'forms/ishur-maasik-ptor-agra.pdf'];
// הכלים לשימוש בלי אינטרנט. כל כלי = רשימת קבצים; נתיב שמסתיים ב-/ = כל הקבצים בתיקייה לפי deploy-manifest.json
// .htm: מוגש ישירות, בלי הפניית pretty-URL של Cloudflare
const TOOLS = {
  campus: ['apps/campus.htm'],
  practice: ['apps/practice.htm', 'apps/books/prac-q/', 'apps/books/prac-f/', 'apps/img/'],   // תמונות השאלות, הנוסחאון והלוגו: חלק מהכלי
  lab: ['apps/lab.htm'],
  course: ['apps/course.htm'],
  machines: ['apps/machines.htm', 'apps/books/mach-q/', 'apps/books/mach-f/', 'apps/img/'],
  installations: ['apps/installations.htm', 'apps/books/inst-q/', 'apps/books/inst-f/', 'apps/img/'],
  vaada: ['apps/vaada.htm', 'apps/vaada/data.json'],
  hamam: ['apps/hamam.htm'],
  hvac: ['apps/hvac.htm', 'img/hvac/'],
  svc: ['apps/svc.htm', 'img/svc/'],
  study: ['apps/study.htm'],
  vr: ['apps/vr.htm'],
  games: ['apps/games.htm'],
  plan: ['apps/plan.htm']
};
// חבילות רשות (גדולות): יורדות רק לפי בחירת המשתמש במסך "שימוש בלי אינטרנט"
const PACKS = {
  law: { inc: ['law/'], exc: [] },
  vaada: { inc: ['apps/vaada/', 'law/pdfjs/'], exc: ['apps/vaada/data.json'] },
  books: { inc: ['apps/books/'], exc: ['apps/books/prac-q/', 'apps/books/prac-f/', 'apps/books/mach-q/', 'apps/books/mach-f/', 'apps/books/inst-q/', 'apps/books/inst-f/'] }
};

const rel = u => { const p = new URL(u, SCOPE).pathname; return p.startsWith(ROOT) ? decodeURIComponent(p.slice(ROOT.length)) : p; };
const enc = p => p.split('/').map(encodeURIComponent).join('/');
const abs = p => SCOPE + enc(p);
// לאיזה מטמון שייך קובץ
function cacheFor(p) {
  if (p.startsWith('apps/vaada/') && p !== 'apps/vaada/data.json') return VCACHE;
  if (p.startsWith('apps/books/') || p.startsWith('law/')) return PCACHE;
  return CACHE;
}

const put = (c, u) => fetch(new Request(SCOPE + u, { cache: 'no-cache' })).then(r => r.ok && c.put(SCOPE + u, r)).catch(() => {});

self.addEventListener('install', e => {
  self.skipWaiting();   // בלי await: מניעת תקיעה של ההתקנה
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // cache:'reload' עוקף את מטמון ה-HTTP ומוריד את הגרסה העדכנית מהשרת
    const idx = await fetch(new Request(INDEX, { cache: 'reload' }));
    if (!idx.ok) throw new Error('index fetch failed');
    await c.put(INDEX, idx);
    // הגופנים (fonts/, שמות לפי תוכן) – לפי deploy-manifest.json, כדי שגם הם יעבדו בלי אינטרנט
    let fonts = [];
    try { fonts = expand(['fonts/'], await manifest()); } catch (err) {}
    await Promise.all(STATIC.concat(fonts).map(u => put(c, u)));
  })());
});

self.addEventListener('activate', e => {
  // הפעלה מיידית: השתלטות על הדפים + ניקוי גרסאות ישנות מאוד.
  // נשארת גרסה קודמת אחת, כדי שכלים שנשמרו בה יעבדו בלי אינטרנט עד שהגרסה החדשה תסיים לרדת.
  e.waitUntil((async () => {
    await self.clients.claim();
    try {
      const old = (await caches.keys()).filter(k => k.startsWith('hamama-') && k !== CACHE && k !== PCACHE);
      await Promise.all(old.slice(0, -1).map(k => caches.delete(k)));
    } catch (err) {}
  })());
});

/* ---------- deploy-manifest.json: רשימת הקבצים, גדלים ו-hash ---------- */
let MAN = null;
async function manifest() {
  if (MAN) return MAN;
  const pc = await caches.open(PCACHE);
  try {
    const r = await fetch(SCOPE + 'deploy-manifest.json', { cache: 'no-store' });
    if (r.ok) {
      const j = await r.clone().json();
      await pc.put(META + 'manifest.json', r);
      MAN = index(j);
      return MAN;
    }
  } catch (err) {}
  try { const hit = await pc.match(META + 'manifest.json'); if (hit) { MAN = index(await hit.json()); return MAN; } } catch (err) {}
  return null;
}
function index(j) { const m = new Map(); (j.files || []).forEach(f => m.set(f.p, f)); return { build: j.build, map: m, list: j.files || [] }; }
// פריסת רשימה (נתיבי תיקיות → קבצים) לפי ה-manifest
function expand(items, man, exc) {
  const out = [];
  items.forEach(it => {
    if (it.endsWith('/')) { if (man) man.list.forEach(f => { if (f.p.startsWith(it) && !(exc || []).some(x => f.p === x || (x.endsWith('/') && f.p.startsWith(x)))) out.push(f.p); }); }
    else out.push(it);
  });
  return out;
}
function packFiles(id, man) { const p = PACKS[id]; return expand(p.inc, man, p.exc); }
const sizeOf = (list, man) => list.reduce((s, p) => s + ((man && man.map.get(p)) ? man.map.get(p).n : 0), 0);

/* ---------- שמירה במטמון עם ה-hash של הקובץ (לאימות בגרסאות הבאות) ---------- */
async function store(p, man) {
  const c = await caches.open(cacheFor(p));
  const r = await fetch(abs(p), { cache: 'no-cache' });
  if (!r.ok) return false;
  const f = man && man.map.get(p);
  if (cacheFor(p) === CACHE || !f) { await c.put(abs(p), r); return true; }
  const h = new Headers(r.headers); h.set('x-hm-h', f.h);
  await c.put(abs(p), new Response(await r.blob(), { status: r.status, statusText: r.statusText, headers: h }));
  return true;
}
async function has(p) { const c = await caches.open(cacheFor(p)); return !!(await c.match(abs(p))); }

/* ---------- רשימת החבילות שהמשתמש בחר ---------- */
async function chosen() { try { const r = await (await caches.open(PCACHE)).match(META + 'packs.json'); return r ? await r.json() : []; } catch (err) { return []; } }
async function setChosen(list) { await (await caches.open(PCACHE)).put(META + 'packs.json', new Response(JSON.stringify(list), { headers: { 'content-type': 'application/json' } })); }

/* ---------- מצב: כמה כלים/חבילות שמורים במכשיר ---------- */
const busy = { core: false, packs: {} };
async function status() {
  const man = await manifest();
  const on = await chosen();
  const st = { t: 'hm-status', build: BUILD, core: { done: 0, total: 0, size: 0, busy: busy.core }, packs: {} };
  for (const id of Object.keys(TOOLS)) {
    const files = expand(TOOLS[id], man);
    st.core.total++; st.core.size += sizeOf(files, man);
    let ok = true;
    for (const p of files) { if (!(await has(p))) { ok = false; break; } }
    if (ok) st.core.done++;
  }
  for (const id of Object.keys(PACKS)) {
    const files = packFiles(id, man);
    let done = 0, have = 0;
    for (const p of files) { if (await has(p)) { done++; have += (man && man.map.get(p)) ? man.map.get(p).n : 0; } }
    st.packs[id] = { done, total: files.length, size: sizeOf(files, man), have, on: on.includes(id), busy: !!busy.packs[id] };
  }
  return st;
}
async function broadcast(extra) {
  let st;
  try { st = await status(); } catch (err) { return; }
  if (extra) Object.assign(st, extra);
  const cl = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  cl.forEach(c => c.postMessage(st));
}
// עדכון התקדמות לדפים: לכל היותר פעם בשנייה (חוץ מסיום)
let lastB = 0;
function tickB(force) { const n = Date.now(); if (force || n - lastB > 1000) { lastB = n; broadcast(); } }

/* ---------- הורדת הכלים לשימוש בלי אינטרנט ---------- */
// אחד אחרי השני, ורק אחרי שכולם נשמרו – מחיקת המטמונים של הגרסה הקודמת.
// עד אז הכלים של הגרסה הקודמת עדיין זמינים אופליין (ראו appFile).
let warming = null;
function warm() {
  if (!warming) warming = (async () => {
    busy.core = true; tickB(true);
    const man = await manifest();
    let all = true;
    for (const id of Object.keys(TOOLS)) {
      for (const p of expand(TOOLS[id], man)) {
        try { if (!(await has(p)) && !(await store(p, man))) all = false; } catch (err) { all = false; }
      }
      tickB();
    }
    if (man) await verify(man);
    if (all) {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => k.startsWith('hamama-') && k !== CACHE && k !== PCACHE).map(k => caches.delete(k)));   // לא נוגע בנתוני המשתמש (localStorage)
    }
    // חבילות שנבחרו בעבר: השלמת קבצים חסרים/שהשתנו
    for (const id of await chosen()) await pack(id);
  })().catch(() => {}).finally(() => { warming = null; busy.core = false; tickB(true); });
  return warming;
}
// מחיקת קבצי חבילות שהשתנו או נמחקו מהאתר (לפי ה-hash ב-deploy-manifest.json)
async function verify(man) {
  for (const name of [PCACHE, VCACHE]) {
    try {
      const c = await caches.open(name);
      for (const req of await c.keys()) {
        if (req.url.startsWith(META)) continue;
        const p = rel(req.url), f = man.map.get(p);
        if (!f) { await c.delete(req); continue; }
        const r = await c.match(req), h = r && r.headers.get('x-hm-h');
        if (h && h !== f.h) await c.delete(req);
      }
    } catch (err) {}
  }
}
const packing = {};
function pack(id) {
  if (!PACKS[id]) return Promise.resolve();
  if (!packing[id]) packing[id] = (async () => {
    busy.packs[id] = true; tickB(true);
    const man = await manifest();
    if (!man) return;
    const files = packFiles(id, man);
    for (let i = 0; i < files.length; i++) {
      if (!(await chosen()).includes(id)) break;   // המשתמש ביטל באמצע
      try { if (!(await has(files[i]))) await store(files[i], man); } catch (err) {}
      tickB();
    }
  })().catch(() => {}).finally(() => { delete packing[id]; busy.packs[id] = false; tickB(true); });
  return packing[id];
}
async function unpack(id) {
  const man = await manifest();
  const inUse = new Set();   // קבצים שחבילה אחרת שנבחרה או כלי צריכים (למשל pdf.js משותף לחוק ולוועדה)
  const on = (await chosen()).filter(x => x !== id);
  on.forEach(o => packFiles(o, man).forEach(p => inUse.add(p)));
  Object.keys(TOOLS).forEach(t => expand(TOOLS[t], man).forEach(p => inUse.add(p)));
  for (const p of packFiles(id, man)) {
    if (inUse.has(p)) continue;
    try { await (await caches.open(cacheFor(p))).delete(abs(p)); } catch (err) {}
  }
}

self.addEventListener('message', e => {
  const d = e.data;
  if (d === 'SKIP_WAITING') { self.skipWaiting(); return; }
  if (!d || typeof d !== 'object' || !d.hm) return;
  const reply = st => { try { e.source && e.source.postMessage(st); } catch (err) {} };
  if (d.hm === 'status') e.waitUntil(status().then(reply).catch(() => {}));
  else if (d.hm === 'warm') e.waitUntil(warm());
  else if (d.hm === 'ping') e.waitUntil(Promise.all([warming, ...Object.values(packing)].filter(Boolean)));   // שומר את ה-SW ער בזמן הורדה ארוכה
  else if (d.hm === 'pack') e.waitUntil((async () => {
    let on = await chosen();
    if (d.on) { if (!on.includes(d.id)) on.push(d.id); await setChosen(on); await pack(d.id); }
    else { on = on.filter(x => x !== d.id); await setChosen(on); if (packing[d.id]) await packing[d.id]; await unpack(d.id); await broadcast(); }
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith(ROOT + 'admin/')) return;              // ממשק הניהול: תמיד מהרשת, מחוץ למטמון האפליקציה
  if (url.searchParams.has('verify')) return;                     // דף בדיקת הפריסה: תמיד ישירות מהשרת, בלי מטמון
  if (url.pathname.endsWith('/version.json')) return;            // תמיד מהרשת
  if (url.pathname.endsWith('/deploy-manifest.json')) return;    // תמיד מהרשת
  if (req.headers.has('range') || /\.(mp4|webm|m4v|mov)$/i.test(url.pathname)) return;   // וידאו: ישירות מהרשת (תמיכה ב-Range, בלי מטמון)
  if (url.pathname.endsWith('/reels.json')) { e.respondWith(fresh(req)); return; }   // תוכן הפיד: רשת קודם
  if (url.pathname.endsWith('/safety-config.json')) { e.respondWith(fresh(req)); return; }   // כתובת טבלת הדיווחים: רשת קודם, כדי שעדכון יחול מיד
  const p = rel(url.href);
  if (cacheFor(p) !== CACHE) { e.respondWith(packFile(url, p)); return; }   // ספרים, חוק החשמל, נכסי הוועדה: מטמון קבוע בין גרסאות
  if (url.pathname.includes('/apps/')) { e.respondWith(appFile(url)); return; }   // הכלים: מהמטמון של הגרסה
  // רק דף הבית עצמו מוגש כמעטפת האפליקציה. פתיחה של קובץ (למשל PDF של טופס בלשונית חדשה) היא גם ניווט,
  // ולכן אסור להחזיר עבורה את index.html: הקובץ עצמו מוגש מהמטמון או מהרשת.
  const isDoc = url.pathname === ROOT || url.pathname === ROOT + 'index.html';
  e.respondWith(isDoc ? doc(e) : asset(e, req, url));
});

// מסמך ראשי: קודם הרשת (מאומת מול השרת), ואם אין רשת או שהיא איטית מאוד – המטמון.
// חשוב: לא משכפלים תשובה (clone) ומחכים לשמירת העותק לפני שהמקור נקרא – בכרום זה עלול להיתקע לתמיד
// ולחסום התקנת גרסאות חדשות. במקום זה שומרים את התשובה עצמה במטמון ומגישים אותה משם.
async function doc(e) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(INDEX);
  const net = fetch(INDEX, { cache: 'no-cache' }).then(async r => {
    if (!r.ok) return r;
    const same = hit && hit.headers.get('etag') && hit.headers.get('etag') === r.headers.get('etag');
    if (same) return r;
    await cache.put(INDEX, r);
    return (await cache.match(INDEX)) || Response.error();
  });
  e.waitUntil(net.then(() => {}, () => {}));
  if (!hit) return net.catch(() => Response.error());
  return Promise.race([
    net.then(r => (r.ok ? r : hit)),
    new Promise(res => setTimeout(() => res(hit), 4000))
  ]).catch(() => hit);
}

// קבצים סטטיים: מהמטמון מיד, ומתעדכנים ברקע
async function asset(e, req, url) {
  const cache = await caches.open(CACHE);
  const key = url.origin + url.pathname;
  const hit = await cache.match(key);
  if (hit) {
    e.waitUntil(fetch(req).then(r => (r.ok ? cache.put(key, r) : null)).catch(() => {}));
    return hit;
  }
  try {
    const r = await fetch(req);
    if (!r.ok) return r;
    await cache.put(key, r);
    return (await cache.match(key)) || Response.error();
  } catch (err) { return Response.error(); }
}

// קובצי הכלים: מתחלפים רק עם גרסה חדשה, ולכן מהמטמון ובלי הורדה חוזרת
async function appFile(url) {
  const cache = await caches.open(CACHE);
  const key = url.origin + url.pathname;
  const hit = await cache.match(key);
  if (hit) return hit;
  try {
    const r = await fetch(key, { cache: 'no-cache' });
    if (!r.ok) return r;
    await cache.put(key, r);
    return (await cache.match(key)) || Response.error();
  } catch (err) {
    return (await caches.match(key)) || Response.error();   // אופליין, לפני שהגרסה החדשה סיימה להוריד: הכלי מהגרסה הקודמת
  }
}

// קבצי חבילות: מהמטמון הקבוע; קובץ שנפתח נשמר (עם ה-hash שלו, כדי שיתעדכן כשישתנה)
async function packFile(url, p) {
  const cache = await caches.open(cacheFor(p));
  const key = url.origin + url.pathname;
  const hit = await cache.match(key);
  if (hit) return hit;
  try {
    const r = await fetch(key, { cache: 'no-cache' });
    if (!r.ok) return r;
    const man = MAN || null, f = man && man.map.get(p);
    if (f) { const h = new Headers(r.headers); h.set('x-hm-h', f.h); await cache.put(key, new Response(await r.blob(), { status: r.status, statusText: r.statusText, headers: h })); }
    else await cache.put(key, r);
    return (await cache.match(key)) || Response.error();
  } catch (err) {
    return (await caches.match(key)) || Response.error();   // אופליין: גם עותק ממטמון של גרסה קודמת
  }
}

// קובץ נתונים: קודם הרשת (תוכן עדכני), ואם אין חיבור – המטמון
async function fresh(req) {
  const cache = await caches.open(CACHE);
  const url = new URL(req.url), key = url.origin + url.pathname;
  try {
    const r = await fetch(req, { cache: 'no-cache' });
    if (!r.ok) return r;
    await cache.put(key, r);
    return (await cache.match(key)) || Response.error();
  } catch (err) {
    return (await cache.match(key)) || Response.error();
  }
}

// ===== התראות דחיפה (Web Push) =====
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { t: e.data ? e.data.text() : '' }; }
  const scope = self.registration.scope;
  e.waitUntil((async () => {
    const cl = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    cl.forEach(c => { try { c.postMessage({ hm: 'push', d }); } catch (x) {} });
    try { if (self.navigator.setAppBadge && d.n) await self.navigator.setAppBadge(d.n); } catch (x) {}
    await self.registration.showNotification(d.t || 'קמפוס חממ"ה', {
      body: d.b || '', icon: scope + 'icon-192.png', dir: 'rtl', lang: 'he',
      tag: d.k === 'test' ? 'hm-test' : 'hm-' + (d.id || Date.now()), renotify: d.k === 'test',
      data: { u: d.u || scope, id: d.id || null }
    });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const scope = self.registration.scope, nd = e.notification.data || {};
  let u = nd.u || scope;
  try { if (new URL(u).origin !== new URL(scope).origin) u = scope; } catch (x) { u = scope; }
  e.waitUntil((async () => {
    const cl = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const same = cl.find(c => c.url.startsWith(scope));
    if (same) { try { await same.focus(); } catch (x) {} same.postMessage({ hm: 'open', u, id: nd.id }); return; }
    const url = new URL(u);
    if (nd.id) url.searchParams.set('hn', nd.id);
    await self.clients.openWindow(url.href);
  })());
});
