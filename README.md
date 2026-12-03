# Hamama – קמפוס חממ"ה

האתר של קמפוס חממ"ה (ביה"ס חממ"ה להכשרות טכנולוגיות), כולל הרשמה והתחברות עם אישור מנהל דרך Supabase.

## מבנה

| תיקייה | מה יש בה |
|---|---|
| `public/` | האתר עצמו: הקבצים שמוגשים לגולשים |
| `functions/api/notify.js` | Cloudflare Pages Function: שולח מייל למנהל (דרך Resend) על כל הרשמה חדשה |
| `supabase/setup.sql` | הקמת טבלת `profiles`, ה-Trigger וההרשאות ב-Supabase |

## הגדרות Cloudflare Pages (חיבור ל-GitHub)

- **Production branch:** `main`
- **Framework preset:** None
- **Build command:** ריק
- **Build output directory:** `public`
- **Root directory:** ריק (שורש המאגר, כדי ש-`functions/` תיבנה)

משתני סביבה (Settings → Variables and Secrets, מסוג Secret, בסביבת Production):

| שם | ערך |
|---|---|
| `RESEND_API_KEY` | מפתח ה-API של Resend |
| `NOTIFY_SECRET` | הסוד המשותף. חייב להיות זהה לערך ב-SQL שהורץ ב-Supabase |
| `ADMIN_EMAIL` | לא חובה. ברירת מחדל: `hamama.school.tm@gmail.com` |

> המאגר ציבורי, ולכן הסודות **לא** נשמרים בו. ב-`supabase/setup.sql` מופיע `PUT_NOTIFY_SECRET_HERE`: מחליפים אותו בסוד האמיתי רק בהעתק שמריצים ב-Supabase, ולא שומרים את השינוי כאן.

## הגדרות Supabase

1. להריץ את `supabase/setup.sql` ב-SQL Editor (אחרי החלפת `PUT_NOTIFY_SECRET_HERE`).
2. Authentication → URL Configuration: להגדיר `https://bis.apphamama.dev` כ-Site URL, ולהוסיף את `https://bis.apphamama.dev/**` ל-Redirect URLs.
3. מומלץ לכבות את Confirm email (המנהל מאשר כל משתמש ידנית בכל מקרה).

## אישור משתמשים

Supabase → Table Editor → `profiles` → לסמן `approved` = `true` בשורה של המשתמש.
להחזיר ל-`false` כדי לחסום משתמש.

## עדכון האתר

כל push ל-`main` נפרס אוטומטית. אחרי שינוי בקבצים שבתוך `public/` מעדכנים את מספר הגרסה (`version.json`, `sw.js`, `<meta name="build">` ב-`index.html`, `deploy-manifest.json`), כדי שמשתמשים שהאפליקציה שמורה אצלם יקבלו את העדכון.
