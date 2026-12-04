alter table public.calendar_reactions
  drop constraint if exists calendar_reactions_type_check;
alter table public.calendar_reactions
  add constraint calendar_reactions_type_check check (type ~ '^[a-z0-9_]{1,64}$');

alter table public.reactions
  drop constraint if exists reactions_type_check;
alter table public.reactions
  add constraint reactions_type_check check (type ~ '^[a-z0-9_]{1,64}$');
