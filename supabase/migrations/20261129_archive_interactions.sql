create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  discord_user_id text not null unique,
  discord_name text not null default 'Discord user',
  avatar_url text
);

create table if not exists public.archive_admins (
  discord_user_id text primary key
);

create table if not exists public.reactions (
  photo_id uuid not null references public.archive_issues(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('heart', 'laugh', 'sad')),
  created_at timestamptz not null default now(),
  unique (photo_id, user_id, type)
);

create index if not exists reactions_photo_id_idx on public.reactions(photo_id);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.archive_issues(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  text text not null check (char_length(btrim(text)) between 1 and 300),
  created_at timestamptz not null default now()
);

create index if not exists comments_photo_created_at_idx
  on public.comments(photo_id, created_at);

grant usage on schema public to anon, authenticated, service_role;

alter table public.profiles enable row level security;
alter table public.archive_admins enable row level security;
alter table public.reactions enable row level security;
alter table public.comments enable row level security;

revoke all on table public.profiles from anon, authenticated;
grant select (user_id, discord_name, avatar_url) on table public.profiles to anon, authenticated;
grant all on table public.profiles to service_role;

revoke all on table public.archive_admins from anon, authenticated;
grant all on table public.archive_admins to service_role;

revoke all on table public.reactions from anon, authenticated;
grant select on table public.reactions to anon, authenticated;
grant insert, delete on table public.reactions to authenticated;
grant all on table public.reactions to service_role;

revoke all on table public.comments from anon, authenticated;
grant select on table public.comments to anon, authenticated;
grant insert, delete on table public.comments to authenticated;
grant all on table public.comments to service_role;

drop policy if exists "Profiles are visible to everyone" on public.profiles;
create policy "Profiles are visible to everyone"
  on public.profiles for select to anon, authenticated
  using (true);

drop policy if exists "Reactions are visible to everyone" on public.reactions;
create policy "Reactions are visible to everyone"
  on public.reactions for select to anon, authenticated
  using (true);

drop policy if exists "Users can add their own reactions" on public.reactions;
create policy "Users can add their own reactions"
  on public.reactions for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can remove their own reactions" on public.reactions;
create policy "Users can remove their own reactions"
  on public.reactions for delete to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Comments are visible to everyone" on public.comments;
create policy "Comments are visible to everyone"
  on public.comments for select to anon, authenticated
  using (true);

drop policy if exists "Users can add their own comments" on public.comments;
create policy "Users can add their own comments"
  on public.comments for insert to authenticated
  with check (auth.uid() = user_id);

create or replace function public.is_archive_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    join public.archive_admins using (discord_user_id)
    where public.profiles.user_id = auth.uid()
  );
$$;

revoke all on function public.is_archive_admin() from public, anon;
grant execute on function public.is_archive_admin() to authenticated;

drop policy if exists "Users and admins can delete comments" on public.comments;
create policy "Users and admins can delete comments"
  on public.comments for delete to authenticated
  using (auth.uid() = user_id or public.is_archive_admin());

create or replace function public.create_discord_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  discord_id text;
begin
  if new.raw_app_meta_data ->> 'provider' is distinct from 'discord'
    and not coalesce((new.raw_app_meta_data -> 'providers') ? 'discord', false) then
    return new;
  end if;

  discord_id := coalesce(
    new.raw_user_meta_data ->> 'provider_id',
    new.raw_user_meta_data ->> 'sub'
  );
  if discord_id is null then
    raise exception 'Discord user ID is missing from the Supabase auth profile.';
  end if;

  insert into public.profiles (user_id, discord_user_id, discord_name, avatar_url)
  values (
    new.id,
    discord_id,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'global_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
      'Discord user'
    ),
    nullif(new.raw_user_meta_data ->> 'avatar_url', '')
  )
  on conflict (user_id) do update
  set discord_user_id = excluded.discord_user_id,
      discord_name = excluded.discord_name,
      avatar_url = excluded.avatar_url;

  return new;
end;
$$;

drop trigger if exists on_discord_user_created on auth.users;
create trigger on_discord_user_created
  after insert on auth.users
  for each row execute function public.create_discord_profile();

insert into public.profiles (user_id, discord_user_id, discord_name, avatar_url)
select
  id,
  coalesce(raw_user_meta_data ->> 'provider_id', raw_user_meta_data ->> 'sub'),
  coalesce(
    nullif(btrim(raw_user_meta_data ->> 'global_name'), ''),
    nullif(btrim(raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(raw_user_meta_data ->> 'name'), ''),
    'Discord user'
  ),
  nullif(raw_user_meta_data ->> 'avatar_url', '')
from auth.users
where (
  raw_app_meta_data ->> 'provider' = 'discord'
  or coalesce((raw_app_meta_data -> 'providers') ? 'discord', false)
)
and coalesce(raw_user_meta_data ->> 'provider_id', raw_user_meta_data ->> 'sub') is not null
on conflict (user_id) do update
set discord_user_id = excluded.discord_user_id,
    discord_name = excluded.discord_name,
    avatar_url = excluded.avatar_url;
