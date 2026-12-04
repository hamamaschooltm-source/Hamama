# שלב 3 בממשק הניהול: כיתה, מחזורים, הודעות, משימות, שאלות, יומן ותזכורות

הוחל על הפרויקט ב-Supabase כ-4 מיגרציות (נשמרות בטבלת supabase_migrations):
- `classroom_v3_tables` – הטבלאות cohorts, announcements, assignments, question_fixes, question_reports, audit_log, app_settings, reminder_log, העמודות החדשות בפרופיל (cohort_id, courses, access_until) ומדיניות RLS.
- `classroom_v3_functions` – my_role עם בדיקת תוקף, my_context (הקשר לתלמיד), admin_list_users המורחבת, טריגרים ליומן הפעולות.
- `classroom_v3_reminders` – pg_cron, reminder_targets, run_reminders (שולחת ל-/api/remind). הסוד המשותף נשמר ב-Vault בשם notify_secret ולא מופיע בקוד.
- `classroom_v3_revoke_triggers` – פונקציות הטריגר אינן נגישות דרך ה-API.

ב-Cloudflare (פרויקט hamama-campus) אפשר להוסיף משתנה `MAIL_FROM` עם כתובת בדומיין מאומת ב-Resend,
כדי שהתזכורות יגיעו גם לתלמידים. בלי זה נשלח רק סיכום למנהל.
