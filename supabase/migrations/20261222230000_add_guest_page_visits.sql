-- Visits by people without an account, counted apart from signed-in activity. A visit id is a random
-- number the browser drops when the tab closes. No address, account or free text is stored.
create table public.guest_page_visits (
  visit_id uuid not null,
  page text not null check (page ~ '^[a-z0-9]+([-:][a-z0-9]+)*$' and length(page) <= 120),
  locale text not null check (locale in ('en', 'es', 'zh-CN')),
  started_at timestamptz not null default now(),
  active_seconds integer not null check (active_seconds between 0 and 14400),
  interacted boolean not null default false,
  referrer_host text check (length(referrer_host) <= 120),
  campaign_source text check (length(campaign_source) <= 60),
  campaign_name text check (length(campaign_name) <= 60),
  primary key (visit_id, page)
);

create index guest_page_visits_started_idx on public.guest_page_visits (started_at);

alter table public.guest_page_visits enable row level security;
revoke all on table public.guest_page_visits from public, anon, authenticated;
grant select, insert, update, delete on table public.guest_page_visits to service_role;

-- The privacy page promises that counts are deleted after 13 months, so each new visit clears
-- whatever has passed that age.
create function public.record_guest_page_visit(
  p_visit_id uuid, p_page text, p_locale text, p_active_seconds integer, p_interacted boolean,
  p_referrer_host text, p_campaign_source text, p_campaign_name text
) returns void
language sql security invoker set search_path = ''
as $$
  delete from public.guest_page_visits where started_at < now() - interval '13 months';

  insert into public.guest_page_visits as saved
    (visit_id, page, locale, active_seconds, interacted,
     referrer_host, campaign_source, campaign_name)
  values
    (p_visit_id, p_page, p_locale, p_active_seconds, p_interacted,
     p_referrer_host, p_campaign_source, p_campaign_name)
  on conflict (visit_id, page) do update
    set active_seconds = greatest(saved.active_seconds, excluded.active_seconds),
        interacted = saved.interacted or excluded.interacted;
$$;
revoke all on function
  public.record_guest_page_visit(uuid, text, text, integer, boolean, text, text, text)
  from public, anon, authenticated;
grant execute on function
  public.record_guest_page_visit(uuid, text, text, integer, boolean, text, text, text)
  to service_role;

-- One row per page, one per source, and one overall (both null). "Used" is a visit that touched the
-- page or kept it on screen for 30 seconds.
create function public.guest_visit_summary(p_days integer)
returns table (page text, source text, visits bigint, used_visits bigint, active_seconds bigint)
language sql stable security invoker set search_path = ''
as $$
  select v.page, v.source, count(distinct v.visit_id),
         count(distinct v.visit_id) filter (where v.interacted or v.active_seconds >= 30),
         coalesce(sum(v.active_seconds), 0)
  from (
    select g.visit_id, g.page, g.active_seconds, g.interacted,
           coalesce(g.campaign_source, g.referrer_host, 'direct') as source
    from public.guest_page_visits g
    where g.started_at >= now() - make_interval(days => p_days)
  ) v
  group by grouping sets ((v.page), (v.source), ());
$$;
revoke all on function public.guest_visit_summary(integer) from public, anon, authenticated;
grant execute on function public.guest_visit_summary(integer) to service_role;

notify pgrst, 'reload schema';
