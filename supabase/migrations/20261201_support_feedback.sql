create table if not exists public.support_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  category text not null check (category in ('wishes', 'bug', 'performance')),
  title text not null check (
    title ~ '[^[:space:]]'
    and char_length(title) between 1 and 80
    and title = btrim(title)
    and position(chr(10) in title) = 0
    and position(chr(13) in title) = 0
  ),
  comment text not null check (
    comment ~ '[^[:space:]]'
    and cardinality(regexp_split_to_array(btrim(comment), '[[:space:]]+')) between 1 and 300
  ),
  created_at timestamptz not null default now()
);

create index if not exists support_feedback_created_at_idx
  on public.support_feedback(created_at desc);

alter table public.support_feedback enable row level security;

grant usage on schema public to anon, authenticated, service_role;
revoke all on table public.support_feedback from public, anon, authenticated;
grant select on table public.support_feedback to anon, authenticated;
grant insert (user_id, category, title, comment) on table public.support_feedback to authenticated;
grant all on table public.support_feedback to service_role;

drop policy if exists "Support feedback is visible to everyone" on public.support_feedback;
create policy "Support feedback is visible to everyone"
  on public.support_feedback for select to anon, authenticated
  using (true);

drop policy if exists "Users can post feedback as themselves" on public.support_feedback;
create policy "Users can post feedback as themselves"
  on public.support_feedback for insert to authenticated
  with check (auth.uid() = user_id);
