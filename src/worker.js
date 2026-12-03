/* קמפוס חממ"ה – Cloudflare Worker
   מגיש את קבצי האתר מתיקיית public, ומטפל בכתובת /api/notify
   (מייל למנהל על הרשמה חדשה, דרך functions/api/notify.js). */
import { onRequestPost as notify } from '../functions/api/notify.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/api/notify') {
      if (request.method !== 'POST') return new Response('method not allowed', { status: 405 });
      return notify({ request, env, ctx });
    }
    return env.ASSETS.fetch(request);
  }
};
