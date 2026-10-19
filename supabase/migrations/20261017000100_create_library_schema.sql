-- KeyE. initial schema. Apply with the Supabase CLI or SQL Editor.
-- Every relationship carries owner_id so PostgreSQL itself rejects
-- cross-account links, independently of client behavior.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;

create table public.songs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  original_title text not null check (char_length(btrim(original_title)) between 1 and 300),
  language text not null default 'other' check (language in ('ta', 'kn', 'te', 'en', 'other')),
  transliterated_title text check (transliterated_title is null or char_length(transliterated_title) <= 300),
  alternate_titles text[] not null default '{}',
  artist_composer text check (artist_composer is null or char_length(artist_composer) <= 300),
  notes text,
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint songs_id_owner_unique unique (id, owner_id)
);

create table public.song_versions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  song_id uuid not null,
  version_name text not null default 'Original' check (char_length(btrim(version_name)) between 1 and 160),
  musical_key text check (musical_key is null or musical_key in ('C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B')),
  mode text check (mode is null or char_length(btrim(mode)) between 1 and 60),
  tempo_bpm integer check (tempo_bpm is null or tempo_bpm between 20 and 300),
  time_signature text check (
    time_signature is null or (
      case
        when time_signature ~ '^[1-9][0-9]?/[1-9][0-9]?$' then
          split_part(time_signature, '/', 1)::integer <= 32
          and split_part(time_signature, '/', 2)::integer <= 32
        else false
      end
    )
  ),
  notes text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint song_versions_song_owner_fk foreign key (song_id, owner_id)
    references public.songs (id, owner_id) on delete cascade,
  constraint song_versions_id_owner_unique unique (id, owner_id)
);

create table public.keyboard_styles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  style_name text not null check (char_length(btrim(style_name)) between 1 and 200),
  category text check (category is null or char_length(category) <= 120),
  storage_type text check (storage_type is null or char_length(storage_type) <= 120),
  location_category text check (location_category is null or char_length(location_category) <= 120),
  folder_name text check (folder_name is null or char_length(folder_name) <= 255),
  bank_number integer check (bank_number is null or bank_number between 1 and 9999),
  slot_number integer check (slot_number is null or slot_number between 1 and 9999),
  location_details text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint keyboard_styles_id_owner_unique unique (id, owner_id)
);

create table public.version_styles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  song_version_id uuid not null,
  keyboard_style_id uuid not null,
  tempo_override_bpm integer check (tempo_override_bpm is null or tempo_override_bpm between 20 and 300),
  notes text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint version_styles_song_version_owner_fk foreign key (song_version_id, owner_id)
    references public.song_versions (id, owner_id) on delete cascade,
  constraint version_styles_keyboard_style_owner_fk foreign key (keyboard_style_id, owner_id)
    references public.keyboard_styles (id, owner_id) on delete cascade,
  constraint version_styles_unique_attachment unique (song_version_id, keyboard_style_id),
  constraint version_styles_id_owner_unique unique (id, owner_id)
);

-- Owner-scoped list/filter indexes and foreign-key lookup indexes.
create index songs_owner_title_idx on public.songs (owner_id, lower(original_title));
create index songs_owner_language_idx on public.songs (owner_id, language);
create index songs_owner_transliterated_title_idx on public.songs (owner_id, lower(transliterated_title)) where transliterated_title is not null;
create index songs_owner_artist_composer_idx on public.songs (owner_id, lower(artist_composer)) where artist_composer is not null;
create index songs_owner_favorites_idx on public.songs (owner_id, is_favorite) where is_favorite;
create index songs_alternate_titles_gin_idx on public.songs using gin (alternate_titles);
create index song_versions_owner_song_order_idx on public.song_versions (owner_id, song_id, sort_order);
create index song_versions_owner_key_idx on public.song_versions (owner_id, musical_key) where musical_key is not null;
create index song_versions_owner_mode_idx on public.song_versions (owner_id, lower(mode)) where mode is not null;
create index song_versions_owner_tempo_idx on public.song_versions (owner_id, tempo_bpm) where tempo_bpm is not null;
create index song_versions_owner_time_signature_idx on public.song_versions (owner_id, time_signature) where time_signature is not null;
create index keyboard_styles_owner_name_idx on public.keyboard_styles (owner_id, lower(style_name));
create index keyboard_styles_owner_category_idx on public.keyboard_styles (owner_id, category) where category is not null;
create index keyboard_styles_owner_location_idx on public.keyboard_styles (owner_id, lower(coalesce(folder_name, location_details))) where folder_name is not null or location_details is not null;
create index version_styles_owner_version_order_idx on public.version_styles (owner_id, song_version_id, sort_order);
create index version_styles_owner_style_idx on public.version_styles (owner_id, keyboard_style_id);

create trigger songs_set_updated_at before update on public.songs
  for each row execute function public.set_updated_at();
create trigger song_versions_set_updated_at before update on public.song_versions
  for each row execute function public.set_updated_at();
create trigger keyboard_styles_set_updated_at before update on public.keyboard_styles
  for each row execute function public.set_updated_at();
create trigger version_styles_set_updated_at before update on public.version_styles
  for each row execute function public.set_updated_at();

alter table public.songs enable row level security;
alter table public.song_versions enable row level security;
alter table public.keyboard_styles enable row level security;
alter table public.version_styles enable row level security;

create policy "Owners can read their songs" on public.songs
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Owners can create their songs" on public.songs
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Owners can update their songs" on public.songs
  for update to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "Owners can delete their songs" on public.songs
  for delete to authenticated using ((select auth.uid()) = owner_id);

create policy "Owners can read their song versions" on public.song_versions
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Owners can create their song versions" on public.song_versions
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Owners can update their song versions" on public.song_versions
  for update to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "Owners can delete their song versions" on public.song_versions
  for delete to authenticated using ((select auth.uid()) = owner_id);

create policy "Owners can read their keyboard styles" on public.keyboard_styles
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Owners can create their keyboard styles" on public.keyboard_styles
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Owners can update their keyboard styles" on public.keyboard_styles
  for update to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "Owners can delete their keyboard styles" on public.keyboard_styles
  for delete to authenticated using ((select auth.uid()) = owner_id);

create policy "Owners can read their version styles" on public.version_styles
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Owners can create their version styles" on public.version_styles
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Owners can update their version styles" on public.version_styles
  for update to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "Owners can delete their version styles" on public.version_styles
  for delete to authenticated using ((select auth.uid()) = owner_id);

-- RLS controls row access; grants also explicitly exclude anonymous clients.
revoke all on table public.songs, public.song_versions, public.keyboard_styles, public.version_styles from public, anon;
grant select, insert, update, delete on table public.songs, public.song_versions, public.keyboard_styles, public.version_styles to authenticated;
