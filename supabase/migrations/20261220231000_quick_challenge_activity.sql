-- One signal per learner, challenge, action and UTC date. No answers or session/progress writes.
create table public.site_challenge_activity (
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_date date not null default (now() at time zone 'UTC')::date,
  -- A library slug. The activity endpoint accepts only slugs in the challenge catalog, so the
  -- library can grow without another migration.
  challenge text not null check (challenge ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(challenge) <= 64),
  action text not null check (action in ('open','explanation','another','lesson')),
  primary key (activity_date,user_id,challenge,action)
);
alter table public.site_challenge_activity enable row level security;
revoke all on public.site_challenge_activity from public, anon, authenticated;
grant select, insert on public.site_challenge_activity to service_role;
