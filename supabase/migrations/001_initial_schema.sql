-- ===========================================================================
-- AI Room Planner - initial schema
--
-- Run this whole file once in the Supabase SQL Editor
-- (Dashboard -> SQL Editor -> New query -> paste -> Run).
--
-- This script is idempotent: running it twice is safe and changes nothing the
-- second time. It creates:
--   1. public.projects          - one row per saved room project
--   2. updated_at trigger       - keeps updated_at honest
--   3. Row Level Security       - users only ever see their own rows
--   4. room-photos bucket       - private storage for reference images
--   5. Storage RLS policies     - users only touch their own folder
-- ===========================================================================


-- ---------------------------------------------------------------------------
-- 1. Projects table
--
-- Column notes:
--   room_parameters   Full RoomProjectContent from src/types/architecture.ts:
--                     { name, roomType, dimensions: { widthM, lengthM,
--                       ceilingHeightM }, openings: { doors, windows },
--                       naturalLight, existingFurniture, constraints: [] }
--                     The photo is NOT stored here; only its storage path is.
--   prepared_prompt   Output of src/lib/ai/promptBuilder.ts (Phase 4 input).
--   style             StyleId, e.g. 'scandinavian'.
--   room_type         RoomTypeId, e.g. 'living-room'.
--   status            'draft' | 'ready' | 'archived'.
-- ---------------------------------------------------------------------------
create table if not exists public.projects (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users (id) on delete cascade,
  name                text not null,
  room_type           text not null,
  style               text not null,
  status              text not null default 'draft',
  room_parameters     jsonb not null,
  prepared_prompt     jsonb,
  original_photo_path text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),

  constraint projects_name_not_blank
    check (length(btrim(name)) > 0),
  constraint projects_status_allowed
    check (status in ('draft', 'ready', 'archived'))
);

comment on table public.projects is
  'Saved room projects. One row per project, owned by exactly one auth user.';
comment on column public.projects.room_parameters is
  'RoomProjectContent JSON: name, roomType, dimensions, openings, naturalLight, existingFurniture, constraints.';
comment on column public.projects.prepared_prompt is
  'Structured AI prompt payload produced by promptBuilder.ts (Phase 4).';
comment on column public.projects.original_photo_path is
  'Object path inside the room-photos bucket: {user_id}/{project_id}.jpg';


-- ---------------------------------------------------------------------------
-- 2. Indexes
--
-- The dashboard lists a single user's projects newest-first, so a composite
-- index on (user_id, updated_at desc) serves that query directly.
-- ---------------------------------------------------------------------------
create index if not exists projects_user_id_updated_at_idx
  on public.projects (user_id, updated_at desc);

create index if not exists projects_user_id_room_type_idx
  on public.projects (user_id, room_type);

create index if not exists projects_user_id_style_idx
  on public.projects (user_id, style);


-- ---------------------------------------------------------------------------
-- 3. updated_at trigger
--
-- Clients cannot forge updated_at: the trigger overwrites whatever was sent.
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists projects_set_updated_at on public.projects;

create trigger projects_set_updated_at
  before update on public.projects
  for each row
  execute function public.set_updated_at();


-- ---------------------------------------------------------------------------
-- 4. Row Level Security
--
-- Enabled with four separate policies rather than one FOR ALL policy, so the
-- intent of each operation is explicit and a future change cannot silently
-- widen access.
-- ---------------------------------------------------------------------------
alter table public.projects enable row level security;

-- Force RLS for table owners too, so a mistake in a privileged client cannot
-- bypass the policies.
alter table public.projects force row level security;

drop policy if exists "projects_select_own" on public.projects;
create policy "projects_select_own"
  on public.projects
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "projects_insert_own" on public.projects;
create policy "projects_insert_own"
  on public.projects
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "projects_update_own" on public.projects;
create policy "projects_update_own"
  on public.projects
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "projects_delete_own" on public.projects;
create policy "projects_delete_own"
  on public.projects
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- No policy is granted to `anon`, so signed-out visitors read nothing.


-- ---------------------------------------------------------------------------
-- 5. Private storage bucket for room photos
--
-- public = false: files are only reachable through short-lived signed URLs.
-- A 10 MB cap mirrors the client-side limit in src/lib/architecture/photo.ts.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'room-photos',
  'room-photos',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;


-- ---------------------------------------------------------------------------
-- 6. Storage RLS policies
--
-- Every object lives under `{user_id}/...`. The first path segment is compared
-- with auth.uid(), which means a user cannot read, overwrite or delete another
-- user's photo even if they guess the exact filename.
-- ---------------------------------------------------------------------------
drop policy if exists "room_photos_select_own" on storage.objects;
create policy "room_photos_select_own"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'room-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "room_photos_insert_own" on storage.objects;
create policy "room_photos_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'room-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "room_photos_update_own" on storage.objects;
create policy "room_photos_update_own"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'room-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'room-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "room_photos_delete_own" on storage.objects;
create policy "room_photos_delete_own"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'room-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );


-- ===========================================================================
-- Done.
--
-- Verify quickly:
--   select tablename, rowsecurity from pg_tables where schemaname = 'public';
--   select id, public from storage.buckets where id = 'room-photos';
--   select polname from pg_policy where polrelid = 'public.projects'::regclass;
-- ===========================================================================
