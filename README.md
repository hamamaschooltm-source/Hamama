# Hamama – קמפוס חממ"ה

שתי אפליקציות שעובדות על אותו מסד נתונים (Supabase):

| אפליקציה | כתובת | למי |
|---|---|---|
| **קמפוס חממ"ה** | `https://bis.apphamama.dev/` | חניכים וחניכות. הרשמה, התחברות וגישה לתוכן אחרי אישור מנהל |
| **ממשק ניהול** | `https://admin.apphamama.dev/` | מנהלים וסגל. אישור משתמשים, איפוס סיסמאות, התקדמות ונתונים |

כל אחת מהן אפשר להתקין בטלפון כאפליקציה נפרדת ("הוספה למסך הבית").

## מבנה המאגר

שתי האפליקציות נפרסות **בשני פרויקטים נפרדים** ב-Cloudflare, שניהם מתעדכנים מהמאגר הזה:

| תיקייה / קובץ | מה יש בה | פרויקט ב-Cloudflare |
|---|---|---|
| `public/` + `wrangler.users.jsonc` | אפליקציית המשתמשים בלבד | **hamama-users** → `bis.apphamama.dev` |
| `admin-site/` + `wrangler.jsonc` + `src/worker.js` | ממשק הניהול בלבד | **hamama-campus** → `admin.apphamama.dev` |
| `functions/api/notify.js` | מייל למנהל על כל הרשמה חדשה (רץ בפרויקט הניהול) | hamama-campus |
| `supabase/setup.sql` | כל הגדרות המסד | – |

בפרויקט **hamama-users** פקודת הפריסה היא `npx wrangler deploy --config wrangler.users.jsonc`; בפרויקט **hamama-campus** פקודת ברירת המחדל (`npx wrangler deploy`).

---|---|
| `public/` | הקבצים שמוגשים לגולשים (האתר, וממשק הניהול בתיקייה `public/admin/`) |
| `functions/api/notify.js` | Cloudflare Pages Function: שולח מייל למנהל (דרך Resend) על כל הרשמה חדשה |
| `supabase/setup.sql` | כל הגדרות המסד: טבלאות, Trigger, הרשאות ופונקציות הניהול |
| `wrangler.jsonc`, `src/worker.js` | פריסה כ-Cloudflare Worker: מגיש את `public/` ומפנה את `/api/notify` לפונקציית המייל |

---

## הקמה (פעם אחת)

### 1. Supabase
1. **SQL Editor → New query**: מדביקים את `supabase/setup.sql`, מחליפים את `PUT_NOTIFY_SECRET_HERE` בסוד האמיתי, ולוחצים **Run**.
   הקובץ בטוח להרצה חוזרת, וכדאי להריץ אותו שוב אחרי כל עדכון שלו.
2. **Authentication → URL Configuration**:
   - Site URL: `https://bis.apphamama.dev`
   - Redirect URLs: `https://bis.apphamama.dev/**`
3. **Authentication → Sign In / Providers → Email**: מומלץ לכבות את **Confirm email** (המנהל מאשר כל משתמש ידנית בכל מקרה).

### 2. פרויקט Cloudflare שמחובר ל-GitHub

**Workers (מומלץ):** Create application → From Git repository → `Hamama`. Project name: `hamama-campus` (חייב להיות זהה ל-`name` ב-`wrangler.jsonc`). Build command: ריק. Deploy command: `npx wrangler deploy`. הסודות מוגדרים באותו מקום (Settings → Variables and Secrets).

**לחלופין, Pages:**
הפרויקט הקיים (`bis-apphamama`) הועלה ידנית, ואי אפשר לחבר אותו ל-GitHub בדיעבד. לכן פותחים פרויקט חדש:

1. **Workers & Pages → Create → Pages → Connect to Git**, ובוחרים את המאגר `hamamaschooltm-source/Hamama`.
2. הגדרות הבנייה:
   - Production branch: `main`
   - Framework preset: **None**
   - Build command: ריק
   - Build output directory: `public`
   - Root directory: ריק
3. **Settings → Variables and Secrets** (מסוג Secret, בסביבת Production):

   | שם | ערך |
   |---|---|
   | `RESEND_API_KEY` | מפתח ה-API של Resend |
   | `NOTIFY_SECRET` | הסוד המשותף. חייב להיות זהה לערך ב-SQL שהורץ ב-Supabase |
   | `ADMIN_EMAIL` | לא חובה. ברירת מחדל: `hamama.school.tm@gmail.com` |

   אחרי שמוסיפים משתנים: **Deployments → Retry deployment**, כדי שייכנסו לתוקף.
4. בודקים שהאתר עובד בכתובת הזמנית של הפרויקט החדש (`…pages.dev`).
5. **העברת הדומיין:** בפרויקט הישן: Custom domains → מסירים את `bis.apphamama.dev`. בפרויקט החדש: Custom domains → מוסיפים את `bis.apphamama.dev`.
   הדומיין לא זמין לכמה דקות בזמן ההעברה.

> המאגר ציבורי, ולכן הסודות **לא** נשמרים בו.

### 3. המנהל הראשון
1. נרשמים באתר (`https://bis.apphamama.dev`) עם המייל של המנהל.
2. ב-Supabase SQL Editor מריצים:
   ```sql
   update public.profiles set role = 'admin', approved = true where email = 'hamama.school.tm@gmail.com';
   ```
3. נכנסים ל-`https://bis.apphamama.dev/admin/`. מכאן ממנים מנהלים וסגל נוספים מתוך הממשק.

---

## ממשק הניהול

| פעולה | מנהל | סגל |
|---|---|---|
| צפייה במשתמשים, בהתקדמות ובנתונים | ✓ | ✓ |
| ייצוא לאקסל (CSV) | ✓ | ✓ |
| אישור / חסימה של משתמשים | ✓ | – |
| שליחת קישור לאיפוס סיסמה | ✓ | – |
| הגדרת סיסמה זמנית | ✓ | – |
| מינוי לסגל / למנהל | ✓ | – |
| מחיקת משתמש | ✓ | – |

**איפוס סיסמה, שתי דרכים:**
- **קישור במייל:** המשתמש מקבל קישור, והקישור פותח את האפליקציה במסך בחירת סיסמה חדשה. המייל נשלח דרך שירות המייל של Supabase. השירות המובנה מוגבל לכמה מיילים בשעה, ולכן לשימוש קבוע כדאי לחבר SMTP משלכם (למשל Resend עם דומיין מאומת): **Authentication → Emails → SMTP Settings**.
- **סיסמה זמנית:** המנהל קובע סיסמה ומוסר אותה למשתמש. המשתמש מתנתק מכל המכשירים ונכנס עם הסיסמה החדשה. הדרך הזו לא תלויה במייל.

## סנכרון ההתקדמות

- מה שהכלים שומרים במכשיר (נושאים שנלמדו, ציוני בטיחות, מבחני דמה, מעבדה, VR ועוד) נשלח לטבלה `user_progress`: בכל דקה וחצי כשיש שינוי, וכשיוצאים מהאפליקציה.
- כשמשתמש נכנס ממכשיר חדש, ההתקדמות שלו חוזרת אליו.
- בהתנתקות, אם ההתקדמות כבר שמורה בשרת, היא נמחקת מהמכשיר (חשוב במחשב משותף).
- לא נשלחים: נתוני הכניסה, הגדרות תצוגה ותמונות.

## עדכון האתר

כל push ל-`main` נפרס אוטומטית. אחרי שינוי בקבצים שבתוך `public/` מעדכנים את מספר הגרסה (`version.json`, `sw.js`, `<meta name="build">` ב-`index.html`, `deploy-manifest.json`), כדי שמשתמשים שהאפליקציה שמורה אצלם יקבלו את העדכון.

## מגבלה שחשוב להכיר

הנעילה של האפליקציה הראשית נעשית בדפדפן: משתמש לא מאושר לא יכול להשתמש באפליקציה, אבל מי שיודע כתובת מדויקת של קובץ (למשל PDF) יכול להוריד אותו ישירות. הנתונים עצמם (משתמשים והתקדמות) מוגנים במסד, והם נגישים רק למורשים.
