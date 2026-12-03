/* קמפוס חממ"ה – Cloudflare Worker
   מגיש את קבצי האתר מתיקיית public, ומטפל בכתובת /api/notify
   (מייל למנהל על הרשמה חדשה, דרך functions/api/notify.js).
   ממשק הניהול (/admin/) זמין רק בכתובת admin.… ; בכל כתובת אחרת הוא חסום. */
import { onRequestPost as notify } from '../functions/api/notify.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const p = url.pathname;
    const isAdminHost = url.hostname.startsWith('admin.');

    if (p === '/api/notify') {
      if (request.method !== 'POST') return new Response('method not allowed', { status: 405 });
      return notify({ request, env, ctx });
    }

    if (isAdminHost) {
      /* דף הבית של admin.… עובר ישר לממשק הניהול */
      if (p === '/' || p === '/index.html') return Response.redirect(url.origin + '/admin/', 302);
    } else if (p === '/admin' || p.startsWith('/admin/')) {
      /* בכתובת של המשתמשים אין גישה לממשק הניהול */
      return Response.redirect(url.origin + '/', 302);
    }

    return env.ASSETS.fetch(request);
  }
};
