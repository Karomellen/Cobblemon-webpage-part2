alter table public.support_feedback
  add column if not exists avatar_url text;

update public.support_feedback as feedback
set avatar_url = coalesce(
  nullif(profile.avatar_url, ''),
  'https://cdn.discordapp.com/embed/avatars/'
    || mod(floor(profile.discord_user_id::numeric / 4194304)::bigint, 6)::text
    || '.png'
)
from public.profiles as profile
where profile.user_id = feedback.user_id
  and feedback.avatar_url is null;

create or replace function public.set_support_feedback_avatar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  profile_avatar text;
  discord_id text;
begin
  select profiles.avatar_url, profiles.discord_user_id
  into profile_avatar, discord_id
  from public.profiles
  where profiles.user_id = new.user_id;

  if discord_id is null then
    raise exception 'The feedback author Discord profile is missing.';
  end if;

  new.avatar_url := coalesce(
    nullif(profile_avatar, ''),
    'https://cdn.discordapp.com/embed/avatars/'
      || mod(floor(discord_id::numeric / 4194304)::bigint, 6)::text
      || '.png'
  );
  return new;
end;
$$;

revoke all on function public.set_support_feedback_avatar() from public, anon, authenticated;

drop trigger if exists set_support_feedback_avatar on public.support_feedback;
create trigger set_support_feedback_avatar
  before insert on public.support_feedback
  for each row execute function public.set_support_feedback_avatar();

alter table public.support_feedback
  alter column avatar_url set not null;
