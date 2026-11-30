create table if not exists public.calendar_reactions (
  day integer not null check (day between 1 and 24),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('sparkles', 'heart', 'hundred', 'pleading')),
  created_at timestamptz not null default now(),
  primary key (day, user_id, type)
);

create index if not exists calendar_reactions_day_idx
  on public.calendar_reactions(day);

alter table public.calendar_reactions enable row level security;

grant usage on schema public to anon, authenticated, service_role;
grant select on table public.calendar_reactions to anon, authenticated;
grant insert, delete on table public.calendar_reactions to authenticated;
grant all on table public.calendar_reactions to service_role;

drop policy if exists "Calendar reactions are visible to everyone" on public.calendar_reactions;
create policy "Calendar reactions are visible to everyone"
  on public.calendar_reactions for select to anon, authenticated
  using (true);

drop policy if exists "Users can add their own calendar reactions" on public.calendar_reactions;
create policy "Users can add their own calendar reactions"
  on public.calendar_reactions for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can remove their own calendar reactions" on public.calendar_reactions;
create policy "Users can remove their own calendar reactions"
  on public.calendar_reactions for delete to authenticated
  using (auth.uid() = user_id);
