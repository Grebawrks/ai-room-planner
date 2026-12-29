-- ===========================================================================
-- AI Room Planner - generated renders
--
-- Run after 001_initial_schema.sql in the Supabase SQL Editor.
--
-- Adds one JSONB column holding the AI-generated redesigns for a project.
-- Idempotent and backwards compatible: existing rows keep working, and the
-- default is an empty array rather than NULL so client code never has to
-- null-check the common case.
--
-- Row shape stored in the array (see src/types/studio.ts):
--   {
--     "id":          "render-abc123",
--     "dataUrl":     "data:image/png;base64,...",   -- compressed thumbnail
--     "mimeType":    "image/png",
--     "mode":        "full-redesign",
--     "intensity":   "balanced",
--     "structureLock": true,
--     "styleId":     "scandinavian",
--     "notes":       "Short design commentary from the model.",
--     "model":       "gemini-nano-banana-3",
--     "createdAt":   "2026-01-01T10:00:00.000Z"
--   }
-- ===========================================================================

alter table public.projects
  add column if not exists generated_renders jsonb not null default '[]'::jsonb;

comment on column public.projects.generated_renders is
  'Array of AI-generated redesigns (compressed data URLs plus metadata), newest first.';

-- Guard the column shape: it must always be a JSON array.
-- Dropped first so re-running the migration cannot fail on a duplicate name.
alter table public.projects
  drop constraint if exists projects_generated_renders_is_array;

alter table public.projects
  add constraint projects_generated_renders_is_array
  check (jsonb_typeof(generated_renders) = 'array');

-- Cap the stored array so a project cannot grow without bound. Ten renders is
-- roughly 10 x 250 KB of compressed thumbnails, comfortably inside a row limit.
alter table public.projects
  drop constraint if exists projects_generated_renders_max_items;

alter table public.projects
  add constraint projects_generated_renders_max_items
  check (jsonb_array_length(generated_renders) <= 10);

-- ===========================================================================
-- Verify:
--   select column_name, data_type, column_default
--     from information_schema.columns
--    where table_schema = 'public'
--      and table_name = 'projects'
--      and column_name = 'generated_renders';
-- ===========================================================================
