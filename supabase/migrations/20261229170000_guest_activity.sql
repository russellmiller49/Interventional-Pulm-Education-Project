-- What people without an account do on the site, visit by visit. Adds to `guest_page_visits`
-- (20261222230000), which stays as it is and keeps being written, so its figures can be compared
-- across the change.
--
-- A visit id is a random number the browser drops when the tab closes. Every other value is from a
-- list kept in the site's code. No network address, account, page address, search text or answer is
-- stored, here or in a log of refused reports.

create table public.guest_visits (
  visit_id uuid primary key,
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  locale text not null check (locale in ('en', 'es', 'zh-CN')),
  interface text not null check (interface in ('current', 'next')),
  landing_page text not null check (landing_page ~ '^[a-z0-9]+([-:][a-z0-9]+)*$' and length(landing_page) <= 120),
  source text check (source ~ '^[a-z0-9-]{1,40}$'),
  medium text check (medium ~ '^[a-z0-9-]{1,40}$'),
  campaign text check (campaign ~ '^[a-z0-9-]{1,40}$'),
  referrer text not null check (referrer ~ '^[a-z0-9-]{1,40}$')
);
create index guest_visits_started_idx on public.guest_visits (started_at);

-- One row each time a page is opened, so a second look adds to the first.
create table public.guest_page_views (
  view_id uuid primary key,
  visit_id uuid not null references public.guest_visits (visit_id) on delete cascade,
  position smallint not null check (position between 1 and 200),
  page text not null check (page ~ '^[a-z0-9]+([-:][a-z0-9]+)*$' and length(page) <= 120),
  lesson text check (lesson ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(lesson) <= 100),
  kind text not null check (kind in ('learning', 'browse')),
  page_group text not null check (page_group in ('public', 'preview')),
  visible_seconds integer not null check (visible_seconds between 0 and 14400),
  interacted boolean not null,
  started_at timestamptz not null default now()
);
create index guest_page_views_visit_idx on public.guest_page_views (visit_id);

-- Each action counts once in a visit, whatever it is repeated.
create table public.guest_events (
  visit_id uuid not null references public.guest_visits (visit_id) on delete cascade,
  event text not null check (event ~ '^[a-z_]{1,40}$'),
  subject text not null check (subject ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(subject) <= 100),
  occurred_at timestamptz not null default now(),
  primary key (visit_id, event, subject)
);

-- Whether counting is working: how many reports were stored, and how many the server refused.
-- Browsers that ask not to be tracked are not part of these numbers.
create table public.guest_collection_days (
  day date primary key,
  stored integer not null default 0,
  malformed integer not null default 0,
  over_limit integer not null default 0,
  last_stored_at timestamptz
);

alter table public.guest_visits enable row level security;
alter table public.guest_page_views enable row level security;
alter table public.guest_events enable row level security;
alter table public.guest_collection_days enable row level security;
revoke all on table public.guest_visits, public.guest_page_views, public.guest_events,
  public.guest_collection_days from public, anon, authenticated;
grant select, insert, update, delete on table public.guest_visits, public.guest_page_views,
  public.guest_events, public.guest_collection_days to service_role;

-- The privacy page promises that counts are deleted after 13 months. Every stored report clears
-- what has passed that age; `docs/guest-metrics.md` says how to also run this on a schedule, for a
-- stretch in which nobody visits.
create function public.purge_guest_activity() returns void
language sql security invoker set search_path = ''
as $$
  delete from public.guest_visits where started_at < now() - interval '13 months';
  delete from public.guest_page_visits where started_at < now() - interval '13 months';
  delete from public.guest_collection_days
    where day < ((now() - interval '13 months') at time zone 'America/Los_Angeles')::date;
$$;
revoke all on function public.purge_guest_activity() from public, anon, authenticated;
grant execute on function public.purge_guest_activity() to service_role;

-- Stores one report. The server has already checked every value against the site's own lists
-- (`src/lib/guest-visits.server.ts`). Reports carry totals so far: the larger one is kept, so a
-- report that is repeated, late or out of order changes nothing.
create function public.record_guest_activity(p_report jsonb) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  v_visit uuid := (p_report ->> 'visit')::uuid;
  v_view uuid := (p_report ->> 'view')::uuid;
  v_page text := p_report ->> 'page';
  v_seconds integer := (p_report ->> 'seconds')::integer;
  v_interacted boolean := (p_report ->> 'interacted')::boolean;
  v_origin jsonb := p_report -> 'origin';
begin
  perform public.purge_guest_activity();

  insert into public.guest_visits as saved
    (visit_id, locale, interface, landing_page, source, medium, campaign, referrer)
  values
    (v_visit, p_report ->> 'locale', p_report ->> 'interface', p_report ->> 'landing',
     v_origin ->> 'source', v_origin ->> 'medium', v_origin ->> 'campaign',
     v_origin ->> 'referrer')
  on conflict (visit_id) do update set last_seen_at = now();

  insert into public.guest_page_views as saved
    (view_id, visit_id, position, page, lesson, kind, page_group, visible_seconds, interacted)
  values
    (v_view, v_visit, (p_report ->> 'position')::smallint, v_page, p_report ->> 'lesson',
     p_report ->> 'kind', p_report ->> 'group', v_seconds, v_interacted)
  on conflict (view_id) do update
    set visible_seconds = greatest(saved.visible_seconds, excluded.visible_seconds),
        interacted = saved.interacted or excluded.interacted
    where saved.visit_id = excluded.visit_id and saved.page = excluded.page;

  insert into public.guest_events (visit_id, event, subject)
  select v_visit, item ->> 'event', item ->> 'subject'
  from jsonb_array_elements(p_report -> 'events') as item
  where (select count(*) from public.guest_events e where e.visit_id = v_visit) < 100
  on conflict do nothing;

  -- The first version of the count, by its own rules: the longest single look at each page. The
  -- referring site is no longer known by name, so a visit with no campaign is `direct` there now.
  if v_seconds > 0 then
    insert into public.guest_page_visits as saved
      (visit_id, page, locale, active_seconds, interacted, campaign_source, campaign_name)
    values
      (v_visit, v_page, p_report ->> 'locale', v_seconds, v_interacted,
       v_origin ->> 'source', v_origin ->> 'campaign')
    on conflict (visit_id, page) do update
      set active_seconds = greatest(saved.active_seconds, excluded.active_seconds),
          interacted = saved.interacted or excluded.interacted;
  end if;

  insert into public.guest_collection_days as saved
    (day, stored, malformed, over_limit, last_stored_at)
  values
    ((now() at time zone 'America/Los_Angeles')::date, 1,
     coalesce((p_report ->> 'malformed')::integer, 0),
     coalesce((p_report ->> 'over_limit')::integer, 0), now())
  on conflict (day) do update
    set stored = saved.stored + 1,
        malformed = saved.malformed + excluded.malformed,
        over_limit = saved.over_limit + excluded.over_limit,
        last_stored_at = excluded.last_stored_at;
end;
$$;
revoke all on function public.record_guest_activity(jsonb) from public, anon, authenticated;
grant execute on function public.record_guest_activity(jsonb) to service_role;

-- One report for the admin page: the last `p_days` complete days, Pacific time, against the same
-- number of days before them.
--
--   used       a page the visitor pressed something on (not a link) or had on screen for 30 seconds
--              in all, adding up every look at it and every lesson in it
--   learning   the visit used at least one module, simulator, chapter or challenge, or opened a
--              challenge
--
-- Breakdowns leave out rows of fewer than five visits.
create function public.guest_activity_report(p_days integer) returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with bounds as (
    select today - p_days as from_day, today - 2 * p_days as before_day, today
    from (select (now() at time zone 'America/Los_Angeles')::date as today) t
  ),
  recent as (
    select v.*, (v.started_at at time zone 'America/Los_Angeles')::date as day,
           coalesce(v.source, case when v.referrer <> 'none' then v.referrer end, 'unknown') as channel
    from public.guest_visits v, bounds b
    where v.started_at >= (b.before_day::timestamp at time zone 'America/Los_Angeles')
      and v.started_at < (b.today::timestamp at time zone 'America/Los_Angeles')
  ),
  pages as (
    select p.visit_id, p.page, split_part(p.page, ':', 1) as root, p.kind, p.page_group,
           sum(p.visible_seconds) as seconds,
           bool_or(p.interacted) or sum(p.visible_seconds) >= 30 as used
    from public.guest_page_views p
    join recent r using (visit_id)
    group by p.visit_id, p.page, p.kind, p.page_group
  ),
  visits as (
    select r.visit_id, r.day, r.day >= b.from_day as is_current, r.channel, r.campaign,
           r.landing_page, r.interface,
           coalesce(s.seconds, 0) as seconds,
           coalesce(s.learning, false)
             or exists (select 1 from public.guest_events e
                        where e.visit_id = r.visit_id and e.event = 'challenge_open') as learning
    from recent r
    cross join bounds b
    left join (
      select visit_id, sum(seconds) as seconds,
             bool_or(used and kind = 'learning') as learning
      from pages group by visit_id
    ) s using (visit_id)
  ),
  events as (
    select e.visit_id, e.event, e.subject
    from public.guest_events e
    join visits v on v.visit_id = e.visit_id and v.is_current
  )
  select jsonb_build_object(
    'from', (select from_day from bounds),
    'to', (select today - 1 from bounds),
    'periods', (
      select jsonb_object_agg(case when is_current then 'current' else 'previous' end, totals)
      from (
        select is_current, jsonb_build_object(
          'visits', count(*),
          'learning', count(*) filter (where learning),
          'median_seconds', percentile_cont(0.5) within group (order by seconds)
        ) as totals
        from visits group by is_current
      ) t
    ),
    'daily', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'day', d.day, 'visits', d.visits, 'learning', d.learning) order by d.day), '[]'::jsonb)
      from (
        select g.day::date as day, count(v.visit_id) as visits,
               count(v.visit_id) filter (where v.learning) as learning
        from bounds b
        cross join lateral generate_series(b.from_day, b.today - 1, interval '1 day') as g(day)
        left join visits v on v.day = g.day::date
        group by g.day
      ) d
    ),
    'channels', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', t.name, 'visits', t.visits, 'learning', t.learning)
        order by t.visits desc, t.name), '[]'::jsonb)
      from (select channel as name, count(*) as visits, count(*) filter (where learning) as learning
            from visits where is_current group by channel having count(*) >= 5) t
    ),
    'campaigns', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', t.name, 'visits', t.visits, 'learning', t.learning)
        order by t.visits desc, t.name), '[]'::jsonb)
      from (select campaign as name, count(*) as visits,
                   count(*) filter (where learning) as learning
            from visits where is_current and campaign is not null
            group by campaign having count(*) >= 5) t
    ),
    'landings', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', t.name, 'visits', t.visits, 'learning', t.learning)
        order by t.visits desc, t.name), '[]'::jsonb)
      from (select landing_page as name, count(*) as visits,
                   count(*) filter (where learning) as learning
            from visits where is_current group by landing_page having count(*) >= 5) t
    ),
    -- A module's lessons, cases and assessment count as the module.
    'modules', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', t.name, 'group', t.page_group, 'visits', t.visits, 'used', t.used,
        'median_seconds', t.median_seconds, 'finished', t.finished)
        order by t.visits desc, t.name), '[]'::jsonb)
      from (
        select m.name, m.page_group, count(*) as visits, count(*) filter (where m.used) as used,
               percentile_cont(0.5) within group (order by m.seconds) as median_seconds,
               count(*) filter (where exists (
                 select 1 from events e where e.visit_id = m.visit_id
                   and e.event = 'lesson_finish' and e.subject = m.name)) as finished
        from (
          select p.visit_id, p.page_group,
                 case when p.root in ('board-prep', 'ebus-training', 'anatomy', 'challenges',
                                      'intro-bronchoscopy', 'pleural-procedures')
                      then p.page else p.root end as name,
                 sum(p.seconds) as seconds,
                 bool_or(p.used) or sum(p.seconds) >= 30 as used
          from pages p join visits v on v.visit_id = p.visit_id and v.is_current
          where p.kind = 'learning'
          group by p.visit_id, p.page_group, 3
        ) m
        group by m.name, m.page_group having count(*) >= 5
      ) t
    ),
    -- From the home page to a learning activity, for visits that began there.
    'home', (
      select jsonb_build_object(
        'landed', count(*),
        'chose', count(*) filter (where chose or opened),
        'opened', count(*) filter (where opened),
        'learning', count(*) filter (where opened and learning))
      from (
        select v.learning,
               exists (select 1 from events e where e.visit_id = v.visit_id and e.event in
                 ('card_select', 'search_select', 'challenge_open')) as chose,
               exists (select 1 from pages p
                 where p.visit_id = v.visit_id and p.kind = 'learning') as opened
        from visits v where v.is_current and v.landing_page = 'home'
      ) h
    ),
    -- Visits in which each action happened at least once, whatever it was about.
    'actions', (
      select coalesce(jsonb_object_agg(t.event, t.visits), '{}'::jsonb)
      from (select event, count(distinct visit_id) as visits from events group by event) t
    ),
    'subjects', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'event', t.event, 'name', t.subject, 'visits', t.visits)
        order by t.event, t.visits desc, t.subject), '[]'::jsonb)
      from (select event, subject, count(*) as visits from events
            group by event, subject having count(*) >= 5) t
    ),
    'collection', (
      select jsonb_build_object(
        'stored', coalesce(sum(c.stored), 0),
        'malformed', coalesce(sum(c.malformed), 0),
        'over_limit', coalesce(sum(c.over_limit), 0),
        'last_stored_at', (select max(last_stored_at) from public.guest_collection_days),
        'first_day', (select min(day) from public.guest_collection_days))
      from public.guest_collection_days c, bounds b
      where c.day >= b.from_day and c.day < b.today
    )
  );
$$;
revoke all on function public.guest_activity_report(integer) from public, anon, authenticated;
grant execute on function public.guest_activity_report(integer) to service_role;

notify pgrst, 'reload schema';
