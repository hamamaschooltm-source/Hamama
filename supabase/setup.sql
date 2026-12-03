-- =====================================================================
--  קמפוס חממ"ה – הקמת מערכת הרשמה עם אישור מנהל
--  להרצה פעם אחת: Supabase → SQL Editor → New query → הדבקה → Run
--  אפשר להריץ שוב בלי נזק (הקוד בודק מה כבר קיים).
-- =====================================================================

-- 1) טבלת הפרופילים -----------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  full_name   text,
  approved    boolean not null default false,
  created_at  timestamptz not null default now()
);

-- 2) RLS: כל משתמש מחובר קורא רק את הפרופיל של עצמו ------------------------
--    אין מדיניות INSERT / UPDATE / DELETE, ולכן משתמש לא יכול לאשר את עצמו.
--    האישור נעשה רק על ידך, מלוח הבקרה של Supabase (שעוקף את RLS).
alter table public.profiles enable row level security;

drop policy if exists "profiles: read own row" on public.profiles;
create policy "profiles: read own row"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

revoke all on public.profiles from anon;
revoke insert, update, delete on public.profiles from authenticated;
grant select on public.profiles to authenticated;

-- 3) שליחת בקשות HTTP מהמסד (לצורך התראת המייל) ----------------------------
create extension if not exists pg_net with schema extensions;

-- 4) Trigger: כל נרשם חדש נכנס לטבלה, ונשלחת התראה למנהל --------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), '')
  )
  on conflict (id) do nothing;

  -- התראה למנהל דרך Cloudflare Pages Function (functions/api/notify.js).
  -- הבקשה נשלחת ברקע; אם היא נכשלת, ההרשמה עצמה ממשיכה כרגיל.
  begin
    perform net.http_post(
      url     := 'https://bis.apphamama.dev/api/notify',
      body    := jsonb_build_object(
                   'id',         new.id,
                   'email',      new.email,
                   'full_name',  new.raw_user_meta_data ->> 'full_name',
                   'created_at', new.created_at
                 ),
      headers := jsonb_build_object(
                   'Content-Type',    'application/json',
                   -- חייב להיות זהה למשתנה NOTIFY_SECRET ב-Cloudflare
                   'x-notify-secret', 'PUT_NOTIFY_SECRET_HERE'
                 )
    );
  exception when others then
    raise warning 'hamama notify failed: %', sqlerrm;
  end;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 5) משתמשים שכבר קיימים (אם יש) נכנסים לטבלה כ"ממתינים" ----------------------
insert into public.profiles (id, email, full_name)
select u.id, u.email, nullif(trim(u.raw_user_meta_data ->> 'full_name'), '')
from auth.users u
on conflict (id) do nothing;


-- =====================================================================
--  שימוש יומיומי (לא חלק מההקמה – להריץ לפי הצורך)
-- =====================================================================
-- רשימת הממתינים לאישור:
--   select email, full_name, created_at from public.profiles where not approved order by created_at;
--
-- אישור משתמש:
--   update public.profiles set approved = true where email = 'name@example.com';
--
-- ביטול אישור (חסימה):
--   update public.profiles set approved = false where email = 'name@example.com';
--
-- אפשר גם בלי SQL: Table Editor → profiles → לסמן את approved כ-true בשורה של המשתמש.
