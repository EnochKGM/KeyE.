-- Supabase's public-schema defaults granted more than the library UI needs.
-- Revoke those privileges from the existing library tables and prevent
-- postgres-created public tables from receiving them by default.

revoke maintain, truncate, trigger, references
  on table public.songs, public.song_versions, public.keyboard_styles, public.version_styles
  from authenticated;

alter default privileges for role postgres in schema public
  revoke maintain, truncate, trigger, references on tables from authenticated;

alter default privileges for role postgres in schema public
  revoke maintain, truncate, trigger, references on tables from anon;
