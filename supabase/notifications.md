# התראות (פעמון + Web Push) בשתי האפליקציות

## איך זה עובד
1. אירוע במסד (הרשמה, דיווח על שאלה, הודעה, משימה, אישור חשבון) או הבדיקה היומית `push_daily` (pg_cron, 07:07 UTC)
   יוצרים שורות בטבלה `notifications` דרך `public.notify(...)`.
2. טריגר על `notifications` (פעם אחת לכל פקודה) שולח את מזהי ההתראות לפונקציית ה-Edge `push` ב-Supabase (pg_net).
3. הפונקציה `push` קוראת את המפתחות מ-Vault דרך `public.push_config()` (רק service_role), מצפינה (RFC 8291) וחותמת (VAPID, RFC 8292)
   בעזרת WebCrypto בלבד, ושולחת לכל מכשיר שנרשם (`push_subscriptions`). מנוי שפג (404/410) נמחק.
4. באפליקציות, `notif.js` מציג פעמון עם רשימת ההתראות (`my_notifications`, `notif_read`) ומאפשר להפעיל דחיפה במכשיר (`push_subscribe`).
   ה-Service Worker מציג את ההתראה ופותח את האפליקציה במסך הנכון בלחיצה.

## סודות
- ב-Vault: `vapid_private` (JWK), `vapid_public`, `push_secret` (סוד משותף בין המסד לפונקציה). אין סודות בקוד.
- המפתח הציבורי (VAPID) מופיע ב-`notif.js` – זה תקין, הוא ציבורי.

## קבצים
- `notifications.sql` – המיגרציה `notifications_push_v1` (כבר הוחלה).
- `functions/push/` – קוד פונקציית ה-Edge (נפרסה עם verify_jwt=false; האימות הוא הסוד המשותף).
- הגדרות לכל סוג התראה: `app_settings` במפתח `push` (לשונית ההגדרות בממשק הניהול).
