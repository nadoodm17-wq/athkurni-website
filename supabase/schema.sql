-- مشروع "اذكروني أذكركم" - شغّلي هذا الملف مرة واحدة في Supabase SQL Editor.
-- لا تضعي service_role key في الموقع أو GitHub.

create extension if not exists pgcrypto;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create table if not exists public.audio_tracks (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('morning','evening','quran')),
  title text not null,
  description text,
  storage_path text not null,
  file_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.daily_messages (
  id uuid primary key default gen_random_uuid(),
  body text not null,
  kind text not null default 'دعاء' check (kind in ('دعاء','آية قرآنية','رسالة إيمانية')),
  source text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- يثبت رسالة واحدة لكل يوم بتوقيت القاهرة لجميع الزوار.
create table if not exists public.daily_message_slots (
  day date primary key,
  message_id uuid references public.daily_messages(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
alter table public.audio_tracks enable row level security;
alter table public.daily_messages enable row level security;
alter table public.daily_message_slots enable row level security;

-- لا يستطيع الزائر قراءة جدول المدراء.
drop policy if exists "admins can read admin list" on public.admin_users;
create policy "admins can read admin list" on public.admin_users
for select to authenticated using (public.is_admin());

-- المحتوى العام قابل للقراءة فقط.
drop policy if exists "public can read audio" on public.audio_tracks;
create policy "public can read audio" on public.audio_tracks
for select to anon, authenticated using (true);

drop policy if exists "admins manage audio" on public.audio_tracks;
create policy "admins manage audio" on public.audio_tracks
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public can read active messages" on public.daily_messages;
create policy "public can read active messages" on public.daily_messages
for select to anon, authenticated using (active = true or public.is_admin());

drop policy if exists "admins manage messages" on public.daily_messages;
create policy "admins manage messages" on public.daily_messages
for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- لا نسمح للزوار بقراءة أو تعديل جدول التثبيت مباشرة.
-- الوصول للرسالة اليومية يكون فقط عبر الدالة أدناه.

create or replace function public.get_daily_message()
returns table (
  id uuid,
  body text,
  kind text,
  source text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  cairo_day date := (now() at time zone 'Africa/Cairo')::date;
  chosen_id uuid;
begin
  -- أول طلب في اليوم يختار رسالة عشوائية نشطة ويثبتها.
  insert into public.daily_message_slots(day, message_id)
  select cairo_day, candidate.id
  from (
    select dm.id
    from public.daily_messages dm
    where dm.active = true
    order by random()
    limit 1
  ) candidate
  on conflict (day) do nothing;

  select slot.message_id into chosen_id
  from public.daily_message_slots slot
  where slot.day = cairo_day;

  return query
  select dm.id, dm.body, dm.kind, dm.source
  from public.daily_messages dm
  where dm.id = chosen_id and dm.active = true;
end;
$$;

revoke all on function public.get_daily_message() from public;
grant execute on function public.get_daily_message() to anon, authenticated;

-- Storage: الملفات عامة للاستماع، والإدارة فقط للرفع والحذف والاستبدال.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('audio-library', 'audio-library', true, 52428800,
        array['audio/mpeg','audio/mp3','audio/mp4','audio/aac','audio/ogg','audio/wav','audio/x-wav','audio/webm'])
on conflict (id) do update set public = true, file_size_limit = 52428800;

drop policy if exists "public listen to audio files" on storage.objects;
create policy "public listen to audio files" on storage.objects
for select to anon, authenticated
using (bucket_id = 'audio-library');

drop policy if exists "admins upload audio files" on storage.objects;
create policy "admins upload audio files" on storage.objects
for insert to authenticated
with check (bucket_id = 'audio-library' and public.is_admin());

drop policy if exists "admins update audio files" on storage.objects;
create policy "admins update audio files" on storage.objects
for update to authenticated
using (bucket_id = 'audio-library' and public.is_admin())
with check (bucket_id = 'audio-library' and public.is_admin());

drop policy if exists "admins delete audio files" on storage.objects;
create policy "admins delete audio files" on storage.objects
for delete to authenticated
using (bucket_id = 'audio-library' and public.is_admin());

-- ملاحظة: أنشئي حسابك من Authentication > Users ثم أضيفي UUID الخاص به
-- إلى admin_users باستعمال أمر INSERT الموضح في README.
