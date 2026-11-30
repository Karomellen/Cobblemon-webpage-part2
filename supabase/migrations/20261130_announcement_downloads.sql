alter table public.announcements
  add column if not exists download_path text,
  add column if not exists download_filename text;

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
