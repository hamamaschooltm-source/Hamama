-- קמפוס חממ"ה – לוח שנה בממשק הניהול: הודעות מתוזמנות
-- בטוח להרצה חוזרת. מוסיף לטבלת ההודעות שעת פרסום (publish_at):
--   ריק או בעבר  → ההודעה מתפרסמת ונשלחת מיד (כמו קודם)
--   בעתיד        → ההודעה מוסתרת מהתלמידים עד השעה הזו, ואז נשלחת התראה (בדיקה כל 5 דקות)

alter table public.announcements add column if not exists publish_at timestamptz;

-- שליחה מיד רק אם לא תוזמנה לעתיד
create or replace function public.trg_notif_ann() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.push_on('ann') and (new.expires_at is null or new.expires_at > now())
     and (new.publish_at is null or new.publish_at <= now()) then
    perform public.notify(public.notif_targets(new.target_type, new.target, null), 'users', 'ann',
      '📢 ' || new.title, new.body, '/', new.id::text);
  end if;
  return null;
exception when others then raise warning 'notif ann: %', sqlerrm; return null;
end $$;

-- שליחת הודעות שהגיע זמנן (רץ כל 5 דקות)
create or replace function public.publish_scheduled_ann() returns integer
language plpgsql security definer set search_path = public as $$
declare a record; total int := 0;
begin
  if auth.uid() is not null and not public.is_admin() then raise exception 'אין הרשאה' using errcode = '42501'; end if;
  if not public.push_on('ann') then return 0; end if;
  for a in select * from public.announcements
           where publish_at is not null and publish_at <= now() and publish_at > now() - interval '2 days'
             and (expires_at is null or expires_at > now())
             and not exists (select 1 from public.notifications n where n.kind = 'ann' and n.ref = announcements.id::text)
  loop
    total := total + public.notify(public.notif_targets(a.target_type, a.target, null), 'users', 'ann',
      '📢 ' || a.title, a.body, '/', a.id::text);
  end loop;
  return total;
end $$;
revoke all on function public.publish_scheduled_ann() from public, anon, authenticated;

do $$ begin
  perform cron.unschedule('hamama-ann-scheduled');
exception when others then null; end $$;
select cron.schedule('hamama-ann-scheduled', '*/5 * * * *', 'select public.publish_scheduled_ann()');

-- התלמידים רואים הודעה רק מרגע הפרסום שלה
create or replace function public.my_context()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
declare p public.profiles; c public.cohorts; crs text[]; until timestamptz; act boolean; res jsonb;
begin
  select * into p from public.profiles where id = auth.uid();
  if not found then return jsonb_build_object('active', false, 'reason', 'none'); end if;
  if p.cohort_id is not null then select * into c from public.cohorts where id = p.cohort_id; end if;
  crs := coalesce(p.courses, case when c.id is not null and cardinality(c.courses) > 0 then c.courses end);
  until := least(p.access_until, c.ends_at);
  if p.access_until is null then until := c.ends_at; end if;
  if c.ends_at is null then until := p.access_until; end if;
  act := p.approved and (p.role <> 'student' or until is null or until > now());
  res := jsonb_build_object(
    'active', act,
    'reason', case when not p.approved then 'pending' when not act then 'expired' else null end,
    'role', p.role,
    'cohort', case when c.id is null then null else jsonb_build_object('id', c.id, 'name', c.name) end,
    'courses', case when p.role <> 'student' then null else to_jsonb(crs) end,
    'until', until,
    't', now());
  if act then
    res := res || jsonb_build_object(
      'ann', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'body', a.body, 'at', a.at, 'tt', a.target_type, 'tg', a.target) order by a.at desc)
        from (select a.*, coalesce(a.publish_at, a.created_at) as at from public.announcements a
              where (a.expires_at is null or a.expires_at > now())
                and (a.publish_at is null or a.publish_at <= now())
                and (a.target_type = 'all'
                  or (a.target_type = 'user' and a.target = p.id::text)
                  or (a.target_type = 'cohort' and a.target = p.cohort_id::text)
                  or (a.target_type = 'course' and (crs is null or a.target = any(crs))))
              order by coalesce(a.publish_at, a.created_at) desc limit 20) a), '[]'::jsonb),
      'tasks', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title, 'course', s.course, 'kind', s.kind, 'ref', s.ref, 'due', s.due_at, 'at', s.created_at) order by s.due_at nulls last)
        from (select * from public.assignments s
              where (s.target_type = 'all'
                  or (s.target_type = 'user' and s.target = p.id::text)
                  or (s.target_type = 'cohort' and s.target = p.cohort_id::text)
                  or (s.target_type = 'course' and (crs is null or s.target = any(crs))))
                and (crs is null or s.course = any(crs) or s.course = 'general')
                and (s.due_at is null or s.due_at > now() - interval '30 days')
              order by s.due_at nulls last limit 30) s), '[]'::jsonb),
      'fixes', coalesce((select jsonb_agg(jsonb_build_object('c', f.course, 'q', f.qid, 'f', f.fix, 'h', f.hidden)) from public.question_fixes f), '[]'::jsonb));
  end if;
  return res;
end; $function$;
