-- קמפוס חממ"ה – מצב ההתראות לכל משתמש (לממשק הניהול). בטוח להרצה חוזרת.
-- מחזיר לכל משתמש שיש לו מכשיר רשום: כמה מכשירים, ומתי התראה הגיעה אליו לאחרונה בהצלחה.
create or replace function public.admin_push_users()
returns table(user_id uuid, devices int, last_ok timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'אין הרשאה' using errcode = '42501'; end if;
  return query
    select s.user_id, count(*)::int, max(s.last_ok)
    from public.push_subscriptions s
    where s.app = 'users' and s.fails < 8
    group by s.user_id;
end $$;
revoke all on function public.admin_push_users() from public, anon;
grant execute on function public.admin_push_users() to authenticated;
