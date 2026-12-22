-- One signal per learner, challenge, action and UTC date. No answers or session/progress writes.
create table public.site_challenge_activity (
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_date date not null default (now() at time zone 'UTC')::date,
  challenge text not null check (challenge in
    ('find-the-opening', 'name-the-tracing', 'locate-the-station', 'read-the-breath')),
  action text not null check (action in ('open','explanation','another','lesson')),
  primary key (activity_date,user_id,challenge,action)
);
alter table public.site_challenge_activity enable row level security;
revoke all on public.site_challenge_activity from public, anon, authenticated;
grant select, insert on public.site_challenge_activity to service_role;
