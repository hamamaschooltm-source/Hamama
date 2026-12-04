/* ממשק הניהול של קמפוס חממ"ה – Cloudflare Worker (פרויקט hamama-campus, admin.apphamama.dev)
   מגיש את ממשק הניהול מתיקיית admin-site, ומטפל בכתובת /api/notify
   (מייל למנהל על הרשמה חדשה, דרך functions/api/notify.js).
   אפליקציית המשתמשים נפרסת בפרויקט נפרד (hamama-users), ראו wrangler.users.jsonc. */
import { onRequestPost as notify } from '../functions/api/notify.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/api/notify') {
      if (request.method !== 'POST') return new Response('method not allowed', { status: 405 });
      return notify({ request, env, ctx });
    }
    /* קישורים ישנים לכתובת /admin/ */
    if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) {
      return Response.redirect(url.origin + '/', 301);
    }
    return env.ASSETS.fetch(request);
  }
};
