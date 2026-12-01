create table if not exists public.archive_issues (
  id uuid primary key default gen_random_uuid(),
  username varchar(50) not null,
  date date not null,
  subtext varchar(500) not null,
  image_url text not null,
  storage_path text not null unique,
  discord_message_id text not null unique,
  created_at timestamptz not null default now()
);

alter table public.archive_issues
  add column if not exists uploader_discord_id text,
  add column if not exists uploader_username text,
  add column if not exists uploader_avatar_url text;

alter table public.archive_issues enable row level security;

grant usage on schema public to service_role;
grant select, insert, update, delete on table public.archive_issues to service_role;
grant usage, select on all sequences in schema public to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'archive-images',
  'archive-images',
  true,
  8000000,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'announcement-downloads',
  'announcement-downloads',
  true,
  52428800,
  array['application/zip']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('Modpack changes', 'Events', 'Nice to know')),
  title varchar(80) not null check (char_length(btrim(title)) > 0),
  body text not null check (char_length(btrim(body)) > 0),
  signature varchar(40) not null check (char_length(btrim(signature)) > 0),
  download_path text,
  download_filename text,
  created_at timestamptz not null default now()
);

alter table public.announcements
  add column if not exists download_path text,
  add column if not exists download_filename text;

alter table public.announcements enable row level security;
grant select, insert, update, delete on table public.announcements to service_role;

insert into public.announcements (category, title, body, signature, created_at)
select initial.category, initial.title, initial.body, initial.signature, initial.created_at
from (values
  (
    'Nice to know',
    '❄️ Welcome to Cobblemon Part 2!',
    'Grab a blanket and a cup of hot cocoa, trainer! We''re so happy to have you here. A brand new snowy adventure is waiting, full of Pokémon to catch, friends to make and memories to share. This is where you''ll find all the latest news, so keep an eye on this page.',
    '- The Cobblemon Part 2 team',
    now() - interval '1 second'
  ),
  (
    'Events',
    '🎄 GRAND OPENING: Tuesday, December 1st',
    'The wait is almost over! We''re all gathering on Discord on Tuesday, December 1st at 21:30 (CET) to kick things off together.'
      || chr(10) || chr(10) ||
    'Bring your friends, your best Pokéball and your holiday spirit. We can''t wait to see you there! ⛄',
    '- The Cobblemon Part 2 team',
    now()
  )
) as initial(category, title, body, signature, created_at)
where not exists (select 1 from public.announcements);
