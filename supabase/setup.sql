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
create extension if not exists pg_net;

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
      url     := 'https://admin.apphamama.dev/api/notify',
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
--  חלק ב: ממשק הניהול (מנהל / סגל), סנכרון התקדמות, איפוס סיסמה
-- =====================================================================

-- 6) תפקיד ומועד אישור --------------------------------------------------
--    student = משתמש רגיל · staff = סגל (צפייה בלבד) · admin = מנהל (הכול)
alter table public.profiles add column if not exists role text not null default 'student';
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('student', 'staff', 'admin'));
alter table public.profiles add column if not exists approved_at timestamptz;
alter table public.profiles add column if not exists approved_by uuid;
-- משתמשים שכבר אושרו לפני השינוי: מסמנים להם מועד אישור (כדי להבדיל בין "ממתין" ל"חסום")
update public.profiles set approved_at = created_at where approved and approved_at is null;

-- 7) פונקציות עזר לבדיקת הרשאות (security definer, כדי שלא ייווצר מעגל ב-RLS) --
create or replace function public.my_role()
returns text language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid() and approved
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.my_role() in ('staff', 'admin'), false)
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.my_role() = 'admin', false)
$$;

-- 8) הרשאות על הפרופילים: סגל ומנהל רואים את כולם, רק מנהל משנה -------------
drop policy if exists "profiles: staff read all" on public.profiles;
create policy "profiles: staff read all"
  on public.profiles for select to authenticated
  using (public.is_staff());

drop policy if exists "profiles: admin update" on public.profiles;
create policy "profiles: admin update"
  on public.profiles for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- מנהל יכול לשנות רק את השדות האלה (לא את המזהה, האימייל או מועד ההרשמה)
grant update (approved, role, full_name) on public.profiles to authenticated;

-- שמירה: מועד אישור, ומניעת הסרה של המנהל האחרון
create or replace function public.profiles_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.approved and not coalesce(old.approved, false) then
    new.approved_at := now();
    new.approved_by := auth.uid();
  end if;
  if old.role = 'admin' and old.approved and (new.role <> 'admin' or not new.approved) then
    if not exists (select 1 from public.profiles where role = 'admin' and approved and id <> old.id) then
      raise exception 'לא ניתן להסיר את המנהל האחרון. קודם ממנים מנהל נוסף.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard
  before update on public.profiles
  for each row execute function public.profiles_guard();

-- 9) סנכרון ההתקדמות מהאפליקציה ---------------------------------------------
--    כל משתמש שומר רק את השורה שלו. סגל ומנהל קוראים את כולן.
create table if not exists public.user_progress (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  data        jsonb not null default '{}'::jsonb,
  device      text,
  updated_at  timestamptz not null default now(),
  constraint user_progress_size check (octet_length(data::text) < 1500000)
);

alter table public.user_progress enable row level security;

drop policy if exists "progress: own row" on public.user_progress;
create policy "progress: own row"
  on public.user_progress for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "progress: staff read all" on public.user_progress;
create policy "progress: staff read all"
  on public.user_progress for select to authenticated
  using (public.is_staff());

revoke all on public.user_progress from anon;
grant select, insert, update on public.user_progress to authenticated;

-- 10) רשימת המשתמשים לממשק הניהול (כולל כניסה אחרונה והתקדמות) -------------
create or replace function public.admin_list_users()
returns table (
  id uuid, email text, full_name text, role text, approved boolean,
  created_at timestamptz, approved_at timestamptz,
  last_sign_in_at timestamptz, email_confirmed_at timestamptz,
  progress_at timestamptz, device text, progress jsonb
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then
    raise exception 'אין הרשאה' using errcode = '42501';
  end if;
  return query
    select p.id, p.email, p.full_name, p.role, p.approved, p.created_at, p.approved_at,
           u.last_sign_in_at, u.email_confirmed_at, g.updated_at, g.device, g.data
    from public.profiles p
    left join auth.users u on u.id = p.id
    left join public.user_progress g on g.user_id = p.id
    order by p.created_at desc;
end;
$$;

-- 11) מנהל: הגדרת סיסמה זמנית למשתמש ------------------------------------------
--     המשתמש מתנתק מכל המכשירים ונכנס עם הסיסמה החדשה.
create extension if not exists pgcrypto with schema extensions;

create or replace function public.admin_set_password(target uuid, new_password text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'אין הרשאה' using errcode = '42501';
  end if;
  if coalesce(length(new_password), 0) < 6 then
    raise exception 'הסיסמה צריכה להכיל 6 תווים לפחות';
  end if;
  update auth.users
     set encrypted_password = extensions.crypt(new_password, extensions.gen_salt('bf')),
         email_confirmed_at = coalesce(email_confirmed_at, now()),
         updated_at = now()
   where id = target;
  if not found then
    raise exception 'המשתמש לא נמצא';
  end if;
  delete from auth.sessions where user_id = target;
end;
$$;

-- 12) מנהל: מחיקת משתמש (כולל הפרופיל וההתקדמות) ------------------------------
create or replace function public.admin_delete_user(target uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'אין הרשאה' using errcode = '42501';
  end if;
  if target = auth.uid() then
    raise exception 'לא ניתן למחוק את המשתמש שלך';
  end if;
  if exists (select 1 from public.profiles where id = target and role = 'admin') then
    raise exception 'לא ניתן למחוק מנהל. קודם משנים את התפקיד שלו.';
  end if;
  delete from auth.users where id = target;
end;
$$;

-- הפונקציות נגישות רק למשתמשים מחוברים (והן עצמן בודקות סגל / מנהל)
revoke execute on function public.admin_list_users() from public, anon;
revoke execute on function public.admin_set_password(uuid, text) from public, anon;
revoke execute on function public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.admin_set_password(uuid, text) to authenticated;
grant execute on function public.admin_delete_user(uuid) to authenticated;

-- פונקציות Trigger לא צריכות להיות זמינות לקריאה מבחוץ
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.profiles_guard() from public, anon, authenticated;
-- פונקציות בדיקת ההרשאה: רק למשתמשים מחוברים (נדרשות ל-RLS)
revoke execute on function public.my_role(), public.is_staff(), public.is_admin() from public, anon;
grant execute on function public.my_role(), public.is_staff(), public.is_admin() to authenticated;


-- =====================================================================
--  הגדרת המנהל הראשון (פעם אחת, אחרי שנרשמת באתר עם המייל שלך)
-- =====================================================================
-- update public.profiles set role = 'admin', approved = true where email = 'hamama.school.tm@gmail.com';


-- =====================================================================
--  שימוש יומיומי (אפשר גם מממשק הניהול: https://bis.apphamama.dev/admin/)
-- =====================================================================
-- רשימת הממתינים לאישור:
--   select email, full_name, created_at from public.profiles where not approved order by created_at;
--
-- אישור משתמש:
--   update public.profiles set approved = true where email = 'name@example.com';
--
-- מינוי לסגל (צפייה בלבד) / למנהל:
--   update public.profiles set role = 'staff' where email = 'name@example.com';
--   update public.profiles set role = 'admin' where email = 'name@example.com';
