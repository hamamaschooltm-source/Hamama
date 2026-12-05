-- תוכן הקמפוס שנערך מאפליקציית הניהול (הוחל ב־Supabase דרך migration בשם campus_content)
-- campus_content: שורה אחת k='campus' עם JSON: banner, hero, emerg, cards, extra
-- campus_content_history: 30 הגרסאות האחרונות, לשחזור
-- קריאה: כל משתמש מחובר. כתיבה: מנהלים בלבד. Realtime פעיל, כך שהקמפוס מתעדכן מיד אחרי שמירה.
create table if not exists public.campus_content(k text primary key, v jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now(), updated_by uuid default auth.uid());
create table if not exists public.campus_content_history(id bigserial primary key, k text not null, v jsonb not null, saved_at timestamptz not null default now(), saved_by uuid);
alter table public.campus_content enable row level security;
alter table public.campus_content_history enable row level security;
create policy "content: read" on public.campus_content for select to authenticated using (true);
create policy "content: admin insert" on public.campus_content for insert to authenticated with check (public.is_admin());
create policy "content: admin update" on public.campus_content for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "content history: staff read" on public.campus_content_history for select to authenticated using (public.is_staff());
create or replace function public.campus_content_keep() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  new.updated_at := now(); new.updated_by := auth.uid();
  if old.v is distinct from new.v then
    insert into public.campus_content_history(k, v, saved_at, saved_by) values (old.k, old.v, old.updated_at, old.updated_by);
    delete from public.campus_content_history where k = old.k and id not in (select id from public.campus_content_history where k = old.k order by id desc limit 30);
  end if;
  return new;
end $$;
create trigger campus_content_keep before update on public.campus_content for each row execute function public.campus_content_keep();
create trigger audit_campus_content after insert or update on public.campus_content for each row execute function public.audit_content();
insert into public.campus_content(k, v) values ('campus', '{}'::jsonb) on conflict (k) do nothing;
alter publication supabase_realtime add table public.campus_content;
