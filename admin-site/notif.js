/* קמפוס חממ"ה – התראות: פעמון עם רשימת התראות, והפעלת התראות דחיפה (Web Push) במכשיר.
   משותף לאפליקציית התלמידים ולממשק הניהול. הנתונים מגיעים מ-Supabase (my_notifications / notif_read),
   והדחיפה נשלחת מפונקציית push ב-Supabase כשנוצרת התראה. */
window.HMNotif = (function () {
  'use strict';
  var VAPID = 'BO37AvLVaCHQu5kl2OgUpHe8p6QAxGKx9CSMn_8iBKI8uZEZ7moYHxxB4a8fPxbiQutQ8MX1R4KymfQiDwFiUFc';
  var O = null, data = { items: [], unread: 0, subs: 0 }, timer = 0, busy = false, panel = null, btn = null;
  var KIND = { signup: '👤', report: '🚩', approved: '✅', ann: '📢', task: '📌', due: '⏰', deadline: '📌', expiry: '⌛', pending: '⏳', inactive: '👋', test: '🔔' };

  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sb() { try { return O && O.client(); } catch (e) { return null; } }
  function LK() { return 'hamama-notif-' + O.app; }
  function saveLocal() { try { localStorage.setItem(LK(), JSON.stringify(data)); } catch (e) {} }
  function loadLocal() { try { var d = JSON.parse(localStorage.getItem(LK()) || 'null'); if (d && d.items) data = d; } catch (e) {} }
  function ago(t) {
    var s = (Date.now() - new Date(t).getTime()) / 1000;
    if (s < 60) return 'עכשיו'; if (s < 3600) return 'לפני ' + Math.round(s / 60) + ' דק׳';
    if (s < 86400) return 'לפני ' + Math.round(s / 3600) + ' שע׳'; if (s < 172800) return 'אתמול';
    return new Date(t).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' });
  }
  function b64(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var r = atob(s), a = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) a[i] = r.charCodeAt(i); return a; }
  function ios() { return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function standalone() { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } }
  function supported() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && /^https:$|^http:$/.test(location.protocol); }

  /* ---------- שירות רקע ---------- */
  function swReg() {
    if (!('serviceWorker' in navigator)) return Promise.reject(new Error('nosw'));
    return navigator.serviceWorker.getRegistration().then(function (r) {
      if (r) return r;
      if (O.sw) return navigator.serviceWorker.register(O.sw, { updateViaCache: 'none' });
      return navigator.serviceWorker.ready;
    }).then(function (r) { return r.active ? r : navigator.serviceWorker.ready; });
  }
  function pushState() {
    if (!supported()) return Promise.resolve(ios() && !standalone() ? 'ios' : 'unsupported');
    if (Notification.permission === 'denied') return Promise.resolve('denied');
    return swReg().then(function (r) { return r.pushManager.getSubscription(); })
      .then(function (s) { return s && Notification.permission === 'granted' ? 'on' : 'off'; })
      .catch(function () { return 'off'; });
  }
  function saveSub(s) {
    var c = sb(); if (!c) return Promise.reject(new Error('אין חיבור'));
    var j = s.toJSON();
    return c.rpc('push_subscribe', { p_app: O.app, p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_ua: navigator.userAgent.slice(0, 200) })
      .then(function (x) { if (x.error) throw x.error; return true; });
  }
  function enable() {
    if (!supported()) return Promise.reject(new Error(ios() && !standalone() ? 'ios' : 'unsupported'));
    return Notification.requestPermission().then(function (p) {
      if (p !== 'granted') throw new Error(p === 'denied' ? 'denied' : 'dismissed');
      return swReg();
    }).then(function (r) {
      return r.pushManager.getSubscription().then(function (s) {
        return s || r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID) });
      });
    }).then(saveSub).then(function () { try { localStorage.setItem('hamama-push-' + O.app, '1'); } catch (e) {} refresh(); return true; });
  }
  function disable(keep) {
    return swReg().then(function (r) { return r.pushManager.getSubscription(); }).then(function (s) {
      if (!s) return;
      var ep = s.endpoint, c = sb();
      return s.unsubscribe().then(function () { if (c) return c.rpc('push_unsubscribe', { p_endpoint: ep }); });
    }).then(function () { if (!keep) { try { localStorage.removeItem('hamama-push-' + O.app); } catch (e) {} } refresh(); });
  }
  /* במכשיר שכבר אישר: מוודאים שהמנוי שמור בשרת ושייך למשתמש המחובר */
  function resync() {
    if (!supported() || Notification.permission !== 'granted') return;
    swReg().then(function (r) { return r.pushManager.getSubscription(); }).then(function (s) {
      if (s) return saveSub(s);
      try { if (localStorage.getItem('hamama-push-' + O.app)) return enable(); } catch (e) {}
    }).catch(function () {});
  }

  /* ---------- נתונים ---------- */
  function refresh() {
    var c = sb(); if (!c || busy) return Promise.resolve();
    busy = true;
    return c.rpc('my_notifications', { p_app: O.app, p_limit: 40 }).then(function (x) {
      if (x.error) throw x.error;
      data = x.data || data; saveLocal(); paint();
    }).catch(function () {}).finally(function () { busy = false; });
  }
  function markRead(ids) {
    var c = sb(); if (!c) return;
    var any = false;
    data.items.forEach(function (n) { if ((!ids || ids.indexOf(n.id) >= 0) && !n.r) { n.r = true; any = true; } });
    if (!any) return;
    data.unread = data.items.filter(function (n) { return !n.r; }).length; saveLocal(); paint();
    c.rpc('notif_read', { p_app: O.app, p_ids: ids || null }).then(function () {}, function () {});
  }
  function go(u) {
    if (!u) return;
    try {
      var url = new URL(u, location.href);
      if (url.origin !== location.origin) { location.href = url.href; return; }
      if (O.go && O.go(url) === true) return;
      if (url.pathname === location.pathname) { if (url.hash && url.hash !== location.hash) location.hash = url.hash; }
      else location.href = url.href;
    } catch (e) {}
  }

  /* ---------- תצוגה ---------- */
  function badge() {
    var n = data.unread || 0;
    if (btn) { var i = btn.querySelector('i'); i.textContent = n > 99 ? '99+' : n; i.hidden = !n; btn.setAttribute('aria-label', 'התראות' + (n ? ' (' + n + ' חדשות)' : '')); }
    try { if (navigator.setAppBadge) n ? navigator.setAppBadge(n) : navigator.clearAppBadge(); } catch (e) {}
  }
  function paint() { badge(); if (panel && !panel.hidden) list(); }
  function list() {
    var L = $('.hn-list', panel);
    if (!data.items.length) { L.innerHTML = '<p class="hn-empty">אין התראות עדיין.<br>כאן יופיעו ' + esc(O.emptyHint || 'הודעות חשובות') + '.</p>'; return; }
    L.innerHTML = data.items.map(function (n) {
      return '<button type="button" class="hn-it' + (n.r ? '' : ' un') + '" data-id="' + n.id + '" data-u="' + esc(n.u || '') + '">' +
        '<span class="hn-ic" aria-hidden="true">' + (KIND[n.k] || '🔔') + '</span><span class="hn-tx"><b>' + esc(String(n.t || '').replace(/^\p{Extended_Pictographic}️?\s*/u, '')) + '</b>' +
        (n.b ? '<span>' + esc(n.b) + '</span>' : '') + '<small>' + ago(n.at) + '</small></span></button>';
    }).join('');
  }
  function pushBox() {
    var box = $('.hn-push', panel);
    pushState().then(function (st) {
      var h = '';
      if (st === 'on') h = '<p class="ok">✓ התראות פעילות במכשיר הזה</p><div class="hn-row"><button type="button" class="hn-b sec" data-hn="test">שליחת התראת בדיקה</button><button type="button" class="hn-b sec" data-hn="off">כיבוי במכשיר הזה</button></div>';
      else if (st === 'off') h = '<p>' + esc(O.pitch || 'כדאי להפעיל התראות כדי לא לפספס דברים חשובים.') + '</p><button type="button" class="hn-b" data-hn="on">🔔 הפעלת התראות במכשיר הזה</button>';
      else if (st === 'denied') h = '<p>ההתראות חסומות בהגדרות הדפדפן לאתר הזה. כדי לקבל התראות, מאפשרים אותן בהגדרות האתר (סמל המנעול ליד הכתובת) ופותחים מחדש.</p>';
      else if (st === 'ios') h = '<p>באייפון ובאייפד התראות מגיעות רק מהאפליקציה המותקנת: בספארי לוחצים על <b>שיתוף</b> ← <b>הוספה למסך הבית</b>, פותחים מהסמל שנוסף, ומפעילים כאן.</p>';
      else h = '<p>הדפדפן הזה לא תומך בהתראות דחיפה. ההתראות עדיין יופיעו כאן בפעמון.</p>';
      box.innerHTML = h;
    });
  }
  function open() {
    if (!panel) build();
    panel.hidden = false; document.documentElement.classList.add('hn-open');
    list(); pushBox(); refresh();
    setTimeout(function () { var f = $('.hn-x', panel); if (f) f.focus(); }, 30);
  }
  function close() {
    if (!panel || panel.hidden) return;
    panel.hidden = true; document.documentElement.classList.remove('hn-open');
    markRead(null); if (btn) btn.focus();
  }
  function msgErr(e) {
    var m = (e && e.message) || '';
    return m === 'denied' ? 'ההתראות נחסמו. אפשר לאפשר אותן בהגדרות האתר בדפדפן.' :
      m === 'dismissed' ? 'לא אושרו התראות. אפשר לנסות שוב בכל זמן.' :
      m === 'ios' ? 'באייפון צריך קודם להוסיף את האפליקציה למסך הבית ולפתוח אותה משם.' :
      m === 'unsupported' ? 'הדפדפן הזה לא תומך בהתראות.' : 'לא הצלחנו להפעיל התראות. בדקו את החיבור ונסו שוב.';
  }
  function build() {
    panel = document.createElement('div');
    panel.className = 'hn-wrap'; panel.hidden = true;
    panel.innerHTML = '<div class="hn-bg" data-hn="x"></div><section class="hn-p" role="dialog" aria-modal="true" aria-label="התראות" dir="rtl">' +
      '<header><h2>🔔 התראות</h2><button type="button" class="hn-b sec sm" data-hn="all">סימון הכל כנקרא</button><button type="button" class="hn-x" data-hn="x" aria-label="סגירה">✕</button></header>' +
      '<div class="hn-push"></div><div class="hn-list"></div><p class="hn-msg" role="status"></p></section>';
    document.body.appendChild(panel);
    panel.addEventListener('click', function (e) {
      var a = e.target.closest('[data-hn]'), it = e.target.closest('.hn-it'), m = $('.hn-msg', panel);
      if (it) { var id = +it.dataset.id; markRead([id]); var u = it.dataset.u; close(); go(u); return; }
      if (!a) return;
      var k = a.dataset.hn; m.textContent = '';
      if (k === 'x') close();
      else if (k === 'all') markRead(null);
      else if (k === 'on') { a.disabled = true; a.textContent = 'מפעיל…'; enable().then(function () { m.textContent = 'ההתראות הופעלו. אפשר לשלוח התראת בדיקה.'; pushBox(); }, function (e) { m.textContent = msgErr(e); pushBox(); }); }
      else if (k === 'off') { a.disabled = true; disable(false).then(pushBox, pushBox); }
      else if (k === 'test') {
        var c = sb(); if (!c) return; a.disabled = true;
        c.rpc('push_test', { p_app: O.app }).then(function (x) {
          if (x.error) throw x.error;
          m.textContent = x.data ? 'נשלחה התראת בדיקה. היא אמורה להגיע תוך כמה שניות.' : 'נשלחה בדיקה ממש עכשיו. אפשר לנסות שוב בעוד רגע.';
          setTimeout(refresh, 2500);
        }).catch(function () { m.textContent = 'השליחה נכשלה. בדקו את החיבור.'; }).finally(function () { a.disabled = false; });
      }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }

  /* ---------- בקשה להפעיל התראות (חלון בכניסה) ----------
     מוצג רק כשההתראות עוד לא הופעלו במכשיר. "אחר כך" דוחה את החלון לכמה ימים. */
  var NI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';
  var SHARE = '<svg class="hn-sh" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12"/><path d="m8 7 4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
  function NK() { return 'hamama-nudge-' + O.app; }
  function snooze(days) { try { localStorage.setItem(NK(), String(Date.now() + days * 864e5)); } catch (e) {} }
  function snoozed() { try { return +(localStorage.getItem(NK()) || 0) > Date.now(); } catch (e) { return false; } }
  function nudge(force) {
    if (!O || document.querySelector('.hn-nd')) return Promise.resolve(false);
    if (!force && snoozed()) return Promise.resolve(false);
    return pushState().then(function (st) {
      if (st !== 'off' && st !== 'ios') return false;
      var w = document.createElement('div'), other = ios() && /CriOS|FxiOS|EdgiOS/.test(navigator.userAgent);
      w.className = 'hn-nd'; w.setAttribute('dir', 'rtl');
      var body = st === 'ios'
        ? '<h2>מתקינים את האפליקציה ומקבלים התראות</h2><p>באייפון התראות מגיעות רק מהאפליקציה שעל מסך הבית. זה לוקח 20 שניות:</p>' +
          '<ol class="hn-steps"><li><span>1</span><div>לוחצים על כפתור <b>השיתוף</b> ' + SHARE + (other ? ' (בתפריט הדפדפן)' : ' בתחתית ספארי') + '</div></li>' +
          '<li><span>2</span><div>גוללים ובוחרים <b>„הוספה למסך הבית"</b></div></li>' +
          '<li><span>3</span><div>פותחים את <b>הסמל החדש</b> במסך הבית ומאשרים התראות</div></li></ol>' +
          '<div class="hn-nb"><button type="button" class="hn-b" data-nd="later">הבנתי</button></div>'
        : '<h2>לא לפספס אף הודעה</h2><p>' + esc(O.pitch || 'כדאי להפעיל התראות כדי לא לפספס דברים חשובים.') + '</p>' +
          '<p class="hn-sm">ההתראות מגיעות לטלפון גם כשהאפליקציה סגורה. אפשר לכבות אותן בכל רגע דרך הפעמון.</p>' +
          '<div class="hn-nb"><button type="button" class="hn-b" data-nd="on">🔔 הפעלת התראות</button><button type="button" class="hn-b sec" data-nd="later">אחר כך</button></div>';
      w.innerHTML = '<div class="hn-bg" data-nd="later"></div><section class="hn-ndp" role="dialog" aria-modal="true" aria-label="הפעלת התראות"><div class="hn-ndi">' + NI + '</div>' + body + '<p class="hn-msg" role="status"></p></section>';
      document.body.appendChild(w);
      var close = function (days) { if (days) snooze(days); w.classList.add('out'); setTimeout(function () { w.remove(); }, 250); };
      w.addEventListener('click', function (e) {
        var a = e.target.closest('[data-nd]'); if (!a) return;
        if (a.dataset.nd === 'later') { close(st === 'ios' ? 4 : 3); return; }
        var m = w.querySelector('.hn-msg'); a.disabled = true; a.textContent = 'מפעיל…';
        enable().then(function () {
          w.querySelector('.hn-nb').innerHTML = ''; m.className = 'hn-msg ok'; m.textContent = '✓ ההתראות הופעלו! מעכשיו כל הודעה תגיע לטלפון.';
          setTimeout(function () { close(0); }, 1800);
        }, function (er) {
          a.disabled = false; a.textContent = '🔔 הפעלת התראות'; m.textContent = msgErr(er);
          if (er && er.message === 'denied') snooze(30);
        });
      });
      setTimeout(function () { var b = w.querySelector('[data-nd="on"],[data-nd="later"].hn-b'); if (b) b.focus(); }, 60);
      return true;
    }).catch(function () { return false; });
  }

  /* ---------- הפעלה ---------- */
  function init(o) {
    if (!O) { O = o; loadLocal(); } else if (!o.headless) { O = o; }
    if (o.headless || btn) return;
    btn = document.createElement('button');
    btn.type = 'button'; btn.id = 'hnBell'; btn.className = 'hn-bell' + (o.inline ? ' inline' : '');
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg><i hidden></i>';
    btn.addEventListener('click', open);
    (o.mount ? o.mount : document.body).appendChild(btn);
    badge();
    refresh(); resync();
    timer = setInterval(function () { if (!document.hidden) refresh(); }, 120000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); });
    if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) {
      var d = e.data || {};
      if (d.hm === 'push') refresh();
      if (d.hm === 'open') { if (d.id) markRead([+d.id]); go(d.u); }
    });
    /* נפתח מלחיצה על התראה כשהאפליקציה הייתה סגורה (?hn=<id>) */
    try {
      var q = new URLSearchParams(location.search), id = q.get('hn');
      if (id) { q.delete('hn'); var qs = q.toString(); history.replaceState(history.state, '', location.pathname + (qs ? '?' + qs : '') + location.hash); setTimeout(function () { markRead([+id]); }, 1500); }
    } catch (e) {}
  }
  function logout() { /* במכשיר משותף: מפסיקים לשלוח לכאן התראות של המשתמש שהתנתק */
    if (!supported()) return Promise.resolve();
    return Promise.race([disable(true).catch(function () {}), new Promise(function (r) { setTimeout(r, 2500); })]);
  }
  return { init: init, enable: enable, disable: disable, refresh: refresh, open: open, logout: logout, state: pushState, msg: msgErr, nudge: nudge };
})();
