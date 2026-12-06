-- יובל, העוזר החכם (migrations: yuval_assistant, yuval_key_vault). פונקציית השרת: supabase/functions/yuval
-- הגדרות: app_settings k='yuval' {enabled, daily, model}. מפתח Anthropic: Vault בשם yuval_api_key (מנהל כותב דרך yuval_set_key, לא קורא).
-- שימוש ומשוב: yuval_usage (user_id, day, n, img, up, down). מאגר הידע: public/yuval/kb.json (נבנה ב-node tools/build-yuval-kb.js)
insert into public.app_settings(k, v) values ('yuval', '{"enabled": true, "daily": 40, "model": "claude-sonnet-5-5"}'::jsonb) on conflict (k) do nothing;
create table if not exists public.yuval_usage(user_id uuid not null references auth.users(id) on delete cascade, day date not null default (now() at time zone 'Asia/Jerusalem')::date, n int not null default 0, img int not null default 0, up int not null default 0, down int not null default 0, primary key (user_id, day));
alter table public.yuval_usage enable row level security;
create policy "yuval usage: own or staff read" on public.yuval_usage for select to authenticated using (user_id = auth.uid() or public.is_staff());
-- yuval_hit(uid, has_img, cap) · yuval_feedback(good) · yuval_set_key(k) · yuval_has_key() · yuval_config()  (ראו את ה-migrations המלאים ב-Supabase)
