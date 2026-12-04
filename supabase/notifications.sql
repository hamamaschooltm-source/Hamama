-- התראות: טבלאות, פונקציות לקוח, טריגרים לאירועים, ושליחה לפונקציית הדחיפה
create table if not exists public.push_subscriptions(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  app text not null check (app in ('users','admin')),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  ua text,
  created_at timestamptz not null default now(),
  last_ok timestamptz,
  fails int not null default 0);
create index if not exists push_subs_user on public.push_subscriptions(user_id, app);
alter table public.push_subscriptions enable row level security;

create table if not exists public.notifications(
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  app text not null check (app in ('users','admin')),
  kind text not null,
  title text not null,
  body text,
  url text,
  ref text,
  created_at timestamptz not null default now(),
  read_at timestamptz);
create index if not exists notif_user on public.notifications(user_id, app, created_at desc);
create index if not exists notif_kind_ref on public.notifications(kind, ref);
alter table public.notifications enable row level security;
drop policy if exists notif_own_select on public.notifications;
create policy notif_own_select on public.notifications for select to authenticated using (user_id = (select auth.uid()));

insert into public.app_settings(k, v) values ('push', '{"signup":true,"reports":true,"approved":true,"ann":true,"task":true,"due":true,"expiry":true,"deadline":true,"pending":true,"inactive":false}')
on conflict (k) do nothing;

-- ===== עזר =====
create or replace function public.push_on(key text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select (v->>key)::boolean from public.app_settings where k = 'push'), key <> 'inactive')
$$;

create or replace function public.crs_name(c text) returns text language sql immutable as $$
  select case c when 'elec' then 'חשמלאי מוסמך' when 'hamam' then 'חמ״מ' when 'hvac' then 'קירור ומיזוג אוויר'
    when 'svc' then 'מכשור אלקטרוני' when 'vaada' then 'הכנה לוועדה' when 'general' then 'כללי' else coalesce(c, '') end
$$;

-- תלמידים פעילים שמתאימים ליעד של הודעה או משימה (אותו היגיון כמו my_context)
create or replace function public.notif_targets(tt text, tg text, need text default null) returns uuid[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(x.id), '{}') from (
    select p.id, coalesce(p.courses, case when cardinality(c.courses) > 0 then c.courses end) crs, p.cohort_id, p.role
    from public.profiles p left join public.cohorts c on c.id = p.cohort_id
    where p.approved
      and (p.access_until is null or p.access_until > now())
      and (c.ends_at is null or c.ends_at > now())) x
  where (tt = 'user' and tg = x.id::text)
     or (x.role = 'student'
         and (tt = 'all' or (tt = 'cohort' and tg = x.cohort_id::text) or (tt = 'course' and (x.crs is null or tg = any(x.crs))))
         and (need is null or need = 'general' or x.crs is null or need = any(x.crs)))
$$;

create or replace function public.staff_ids(admins_only boolean default false) returns uuid[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(id), '{}') from public.profiles
  where approved and (role = 'admin' or (not admins_only and role = 'staff'))
$$;

-- יצירת התראות (פנימי בלבד)
create or replace function public.notify(uids uuid[], p_app text, p_kind text, p_title text, p_body text, p_url text, p_ref text default null)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if uids is null or cardinality(uids) = 0 then return 0; end if;
  insert into public.notifications(user_id, app, kind, title, body, url, ref)
  select distinct u, p_app, p_kind, left(p_title, 120), left(coalesce(p_body, ''), 300), p_url, p_ref
  from unnest(uids) u where u is not null;
  get diagnostics n = row_count;
  return n;
end $$;

-- שליחה לפונקציית הדחיפה בכל הכנסה של התראות (פעם אחת לכל פקודה)
create or replace function public.notif_dispatch() returns trigger
language plpgsql security definer set search_path = public as $$
declare ids bigint[]; sec text;
begin
  select array_agg(id) into ids from nt;
  if ids is null then return null; end if;
  select decrypted_secret into sec from vault.decrypted_secrets where name = 'push_secret';
  if sec is null then return null; end if;
  perform net.http_post(
    url := 'https://wyceomianzohukvsmgwz.supabase.co/functions/v1/push',
    body := jsonb_build_object('ids', to_jsonb(ids)),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', sec),
    timeout_milliseconds := 20000);
  return null;
exception when others then
  raise warning 'push dispatch failed: %', sqlerrm;
  return null;
end $$;
drop trigger if exists notif_dispatch on public.notifications;
create trigger notif_dispatch after insert on public.notifications
  referencing new table as nt for each statement execute function public.notif_dispatch();

-- ===== אירועים =====
create or replace function public.trg_notif_profiles() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if not coalesce(new.approved, false) and public.push_on('signup') then
      perform public.notify(public.staff_ids(true), 'admin', 'signup', '👤 הרשמה חדשה ממתינה לאישור',
        trim(both ' ·' from coalesce(new.full_name, '') || ' · ' || coalesce(new.email, '')), '/#users', new.id::text);
    end if;
  elsif coalesce(new.approved, false) and not coalesce(old.approved, false) and public.push_on('approved') then
    perform public.notify(array[new.id], 'users', 'approved', '✅ החשבון שלך אושר', 'אפשר להיכנס ולהתחיל ללמוד בקמפוס חממ״ה', '/', null);
  end if;
  return null;
exception when others then raise warning 'notif profiles: %', sqlerrm; return null;
end $$;
drop trigger if exists notif_profiles on public.profiles;
create trigger notif_profiles after insert or update of approved on public.profiles
  for each row execute function public.trg_notif_profiles();

create or replace function public.trg_notif_reports() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int; r record;
begin
  if not public.push_on('reports') then return null; end if;
  select count(*) into n from nt;
  select * into r from nt limit 1;
  if n = 0 then return null; end if;
  perform public.notify(public.staff_ids(false), 'admin', 'report',
    case when n = 1 then '🚩 דיווח חדש על טעות בשאלה' else '🚩 ' || n || ' דיווחים חדשים על שאלות' end,
    public.crs_name(r.course) || ': ' || left(coalesce(r.qtext, ''), 110), '/#qs', null);
  return null;
exception when others then raise warning 'notif reports: %', sqlerrm; return null;
end $$;
drop trigger if exists notif_reports on public.question_reports;
create trigger notif_reports after insert on public.question_reports
  referencing new table as nt for each statement execute function public.trg_notif_reports();

create or replace function public.trg_notif_ann() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.push_on('ann') and (new.expires_at is null or new.expires_at > now()) then
    perform public.notify(public.notif_targets(new.target_type, new.target, null), 'users', 'ann',
      '📢 ' || new.title, new.body, '/', new.id::text);
  end if;
  return null;
exception when others then raise warning 'notif ann: %', sqlerrm; return null;
end $$;
drop trigger if exists notif_ann on public.announcements;
create trigger notif_ann after insert on public.announcements for each row execute function public.trg_notif_ann();

create or replace function public.trg_notif_task() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.push_on('task') then
    perform public.notify(public.notif_targets(new.target_type, new.target, new.course), 'users', 'task',
      '📌 משימה חדשה: ' || new.title,
      case when new.due_at is not null then 'להשלים עד ' || to_char(new.due_at at time zone 'Asia/Jerusalem', 'DD/MM') || ' · ' else '' end || public.crs_name(new.course),
      '/', new.id::text);
  end if;
  return null;
exception when others then raise warning 'notif task: %', sqlerrm; return null;
end $$;
drop trigger if exists notif_task on public.assignments;
create trigger notif_task after insert on public.assignments for each row execute function public.trg_notif_task();

-- ===== בדיקה יומית =====
create or replace function public.push_daily() returns int
language plpgsql security definer set search_path = public as $$
declare a record; total int := 0; today date := (now() at time zone 'Asia/Jerusalem')::date;
  cfg jsonb; d int; pend int; reps int; nexp int; uids uuid[];
begin
  if auth.uid() is not null and not public.is_admin() then raise exception 'אין הרשאה' using errcode = '42501'; end if;

  -- משימות שתאריך היעד שלהן מחר
  if public.push_on('due') then
    for a in select * from public.assignments where (due_at at time zone 'Asia/Jerusalem')::date = today + 1 loop
      uids := array(select u from unnest(public.notif_targets(a.target_type, a.target, a.course)) u
                    where not exists (select 1 from public.notifications n where n.user_id = u and n.kind = 'due' and n.ref = a.id::text));
      total := total + public.notify(uids, 'users', 'due', '⏰ מחר: ' || a.title,
        'תאריך היעד של המשימה הוא מחר. אם כבר השלמת אותה, מצוין!', '/', a.id::text);
    end loop;
  end if;

  -- משימות שהסתיימו אתמול: לסגל
  if public.push_on('deadline') then
    for a in select * from public.assignments where (due_at at time zone 'Asia/Jerusalem')::date = today - 1 loop
      if not exists (select 1 from public.notifications n where n.kind = 'deadline' and n.ref = a.id::text) then
        total := total + public.notify(public.staff_ids(false), 'admin', 'deadline', '📌 המשימה הסתיימה: ' || a.title,
          'אפשר לבדוק בלשונית המשימות מי השלים ומי לא', '/#asg', a.id::text);
      end if;
    end loop;
  end if;

  -- גישה שמסתיימת בעוד 3 ימים או מחר
  if public.push_on('expiry') then
    for a in
      select p.id, x.until from public.profiles p left join public.cohorts c on c.id = p.cohort_id,
        lateral (select case when p.access_until is null then c.ends_at when c.ends_at is null then p.access_until
                             else least(p.access_until, c.ends_at) end until) x
      where p.approved and p.role = 'student' and x.until > now()
        and (x.until at time zone 'Asia/Jerusalem')::date in (today + 1, today + 3)
    loop
      if not exists (select 1 from public.notifications n where n.user_id = a.id and n.kind = 'expiry' and n.ref = ((a.until at time zone 'Asia/Jerusalem')::date - today)::text || ':' || a.until::date::text) then
        total := total + public.notify(array[a.id], 'users', 'expiry', '⌛ הגישה לקמפוס מסתיימת בקרוב',
          'הגישה שלך מסתיימת ב־' || to_char(a.until at time zone 'Asia/Jerusalem', 'DD/MM/YYYY') || '. זה הזמן לסיים מבחני דמה ולחזור על השגויות.',
          '/', ((a.until at time zone 'Asia/Jerusalem')::date - today)::text || ':' || a.until::date::text);
      end if;
    end loop;
    select count(*) into nexp from public.profiles p left join public.cohorts c on c.id = p.cohort_id
      where p.approved and p.role = 'student'
        and (case when p.access_until is null then c.ends_at when c.ends_at is null then p.access_until else least(p.access_until, c.ends_at) end at time zone 'Asia/Jerusalem')::date = today + 3;
    if nexp > 0 then
      total := total + public.notify(public.staff_ids(true), 'admin', 'expiry', '⌛ ' || nexp || ' תלמידים: הגישה מסתיימת בעוד 3 ימים',
        'אפשר להאריך בכרטיס התלמיד או במחזור', '/#users', 'adm:' || today::text);
    end if;
  end if;

  -- מה שממתין לטיפול: לסגל
  if public.push_on('pending') then
    select count(*) into pend from public.profiles where not approved and created_at < now() - interval '20 hours';
    select count(*) into reps from public.question_reports where status = 'open';
    if pend + reps > 0 and not exists (select 1 from public.notifications where kind = 'pending' and ref = today::text) then
      total := total + public.notify(public.staff_ids(pend > 0 and reps = 0), 'admin', 'pending', '⏳ ממתינים לטיפול',
        concat_ws(' · ', case when pend > 0 then pend || ' הרשמות ממתינות לאישור' end, case when reps > 0 then reps || ' דיווחים פתוחים על שאלות' end),
        case when pend > 0 then '/#users' else '/#qs' end, today::text);
    end if;
  end if;

  -- תלמידים שלא נכנסו זמן מה (רק למי שהפעיל התראות במכשיר)
  if public.push_on('inactive') then
    select v into cfg from public.app_settings where k = 'remind';
    d := greatest(2, least(60, coalesce((cfg->>'days')::int, 7)));
    uids := array(
      select p.id from public.profiles p
      left join auth.users u on u.id = p.id
      left join public.user_progress g on g.user_id = p.id
      left join public.cohorts c on c.id = p.cohort_id
      where p.approved and p.role = 'student'
        and (p.access_until is null or p.access_until > now()) and (c.ends_at is null or c.ends_at > now())
        and coalesce(greatest(u.last_sign_in_at, g.updated_at, p.approved_at), p.created_at) < now() - make_interval(days => d)
        and exists (select 1 from public.push_subscriptions s where s.user_id = p.id and s.app = 'users')
        and not exists (select 1 from public.notifications n where n.user_id = p.id and n.kind = 'inactive' and n.created_at > now() - make_interval(days => d)));
    total := total + public.notify(uids, 'users', 'inactive', '👋 מחכים לך בקמפוס חממ״ה',
      'ההתקדמות שלך שמורה. אפשר להמשיך בדיוק מאיפה שעצרת.', '/', null);
  end if;

  delete from public.notifications where created_at < now() - interval '90 days';
  delete from public.push_subscriptions where fails >= 8;
  return total;
end $$;

-- ===== פונקציות לאפליקציות =====
create or replace function public.push_subscribe(p_app text, p_endpoint text, p_p256dh text, p_auth text, p_ua text default null)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'נדרשת התחברות' using errcode = '42501'; end if;
  if p_app not in ('users', 'admin') then raise exception 'bad app'; end if;
  if p_app = 'admin' and not public.is_staff() then raise exception 'אין הרשאה' using errcode = '42501'; end if;
  if p_endpoint !~ '^https://' or length(p_endpoint) > 1000 or length(p_p256dh) > 200 or length(p_auth) > 100 then raise exception 'bad subscription'; end if;
  insert into public.push_subscriptions(user_id, app, endpoint, p256dh, auth, ua)
  values (auth.uid(), p_app, p_endpoint, p_p256dh, p_auth, left(p_ua, 200))
  on conflict (endpoint) do update set user_id = excluded.user_id, app = excluded.app, p256dh = excluded.p256dh,
    auth = excluded.auth, ua = excluded.ua, fails = 0;
  delete from public.push_subscriptions where user_id = auth.uid() and app = p_app
    and id not in (select id from public.push_subscriptions where user_id = auth.uid() and app = p_app order by created_at desc limit 6);
  return true;
end $$;

create or replace function public.push_unsubscribe(p_endpoint text) returns boolean
language sql security definer set search_path = public as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid() returning true
$$;

create or replace function public.my_notifications(p_app text, p_limit int default 40) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'k', n.kind, 't', n.title, 'b', n.body, 'u', n.url, 'at', n.created_at, 'r', n.read_at is not null) order by n.created_at desc)
              from (select * from public.notifications where user_id = auth.uid() and app = p_app order by created_at desc limit least(greatest(p_limit, 1), 100)) n), '[]'::jsonb),
    'unread', (select count(*) from public.notifications where user_id = auth.uid() and app = p_app and read_at is null),
    'subs', (select count(*) from public.push_subscriptions where user_id = auth.uid() and app = p_app))
$$;

create or replace function public.notif_read(p_app text, p_ids bigint[] default null) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.notifications set read_at = now()
  where user_id = auth.uid() and app = p_app and read_at is null and (p_ids is null or id = any(p_ids));
  get diagnostics n = row_count; return n;
end $$;

create or replace function public.push_test(p_app text) returns int
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'נדרשת התחברות' using errcode = '42501'; end if;
  if p_app = 'admin' and not public.is_staff() then raise exception 'אין הרשאה' using errcode = '42501'; end if;
  if exists (select 1 from public.notifications where user_id = auth.uid() and kind = 'test' and created_at > now() - interval '20 seconds') then return 0; end if;
  return public.notify(array[auth.uid()], p_app, 'test', '🔔 בדיקת התראות', 'אם ההודעה הזו הגיעה, ההתראות במכשיר הזה פועלות.', '/', null);
end $$;

create or replace function public.push_admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'אין הרשאה' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users_devices', (select count(*) from public.push_subscriptions where app = 'users'),
    'users_people', (select count(distinct user_id) from public.push_subscriptions where app = 'users'),
    'admin_devices', (select count(*) from public.push_subscriptions where app = 'admin'),
    'sent_7d', (select count(*) from public.notifications where created_at > now() - interval '7 days'));
end $$;

-- להפעלה מפונקציית הדחיפה בלבד (service_role)
create or replace function public.push_config() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'secret', (select decrypted_secret from vault.decrypted_secrets where name = 'push_secret'),
    'pub', (select decrypted_secret from vault.decrypted_secrets where name = 'vapid_public'),
    'jwk', (select decrypted_secret from vault.decrypted_secrets where name = 'vapid_private'))
$$;

-- הרשאות
revoke all on function public.push_config() from public, anon, authenticated;
grant execute on function public.push_config() to service_role;
revoke all on function public.notify(uuid[], text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.notif_dispatch() from public, anon, authenticated;
revoke all on function public.trg_notif_profiles() from public, anon, authenticated;
revoke all on function public.trg_notif_reports() from public, anon, authenticated;
revoke all on function public.trg_notif_ann() from public, anon, authenticated;
revoke all on function public.trg_notif_task() from public, anon, authenticated;
revoke all on function public.notif_targets(text, text, text) from public, anon, authenticated;
revoke all on function public.staff_ids(boolean) from public, anon, authenticated;
revoke all on function public.push_on(text) from public, anon, authenticated;
revoke all on function public.push_daily() from public, anon;
revoke all on function public.push_subscribe(text, text, text, text, text) from public, anon;
revoke all on function public.push_unsubscribe(text) from public, anon;
revoke all on function public.my_notifications(text, int) from public, anon;
revoke all on function public.notif_read(text, bigint[]) from public, anon;
revoke all on function public.push_test(text) from public, anon;
revoke all on function public.push_admin_stats() from public, anon;
grant execute on function public.push_daily(), public.push_subscribe(text, text, text, text, text), public.push_unsubscribe(text),
  public.my_notifications(text, int), public.notif_read(text, bigint[]), public.push_test(text), public.push_admin_stats() to authenticated;

select cron.schedule('hamama-push-daily', '7 7 * * *', 'select public.push_daily()');
