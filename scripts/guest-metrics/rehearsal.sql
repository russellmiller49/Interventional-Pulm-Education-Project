-- Rehearses the guest-count migrations on an empty, disposable database. Never run it on a real
-- one. How to run it: docs/guest-metrics.md, "Rehearsing the migration".
\set ON_ERROR_STOP on
create role anon; create role authenticated; create role service_role bypassrls;
\i /migrations/20261222230000_add_guest_page_visits.sql
\i /migrations/20261229170000_guest_activity.sql
grant usage on schema public to anon, authenticated, service_role;
set role service_role;

create function pg_temp.report(visit int, view int, page text, seconds int, more jsonb default '{}')
returns jsonb language sql as $$
  select jsonb_build_object(
    'visit', lpad(visit::text, 8, '0') || '-0000-4000-8000-000000000000',
    'view', lpad(view::text, 8, '0') || '-0000-4000-8000-000000000001',
    'position', 1, 'page', page, 'lesson', null, 'kind', 'learning', 'group', 'public',
    'landing', 'home', 'locale', 'en', 'interface', 'next', 'seconds', seconds,
    'interacted', false, 'events', '[]'::jsonb, 'malformed', 0, 'over_limit', 0,
    'origin', jsonb_build_object('source', null, 'medium', null, 'campaign', null,
                                 'referrer', 'none')) || more
$$;

do $$
declare n int; r jsonb;
begin
  -- Repeated, late and out-of-order reports: the largest total stands.
  perform public.record_guest_activity(pg_temp.report(1, 1, 'rigid-bronchoscopy:learn', 5, '{"lesson":"instrument"}'));
  perform public.record_guest_activity(pg_temp.report(1, 1, 'rigid-bronchoscopy:learn', 20, '{"lesson":"instrument"}'));
  perform public.record_guest_activity(pg_temp.report(1, 1, 'rigid-bronchoscopy:learn', 5, '{"lesson":"instrument"}'));
  -- A second lesson of the same section, 20 seconds: 40 in all, which is use.
  perform public.record_guest_activity(pg_temp.report(1, 2, 'rigid-bronchoscopy:learn', 20, '{"lesson":"candidates"}'));
  select sum(visible_seconds) into n from public.guest_page_views;
  assert n = 40, format('expected 40 seconds, got %s', n);
  select active_seconds into n from public.guest_page_visits;
  assert n = 20, 'the first version keeps its own rule';

  -- One view id cannot be moved to another visit or page.
  perform public.record_guest_activity(pg_temp.report(2, 1, 'fluoroview', 900));
  select max(visible_seconds) into n from public.guest_page_views;
  assert n = 20, 'a view was overwritten by another visit';

  -- Ten visits from LinkedIn that landed on the home page and chose a module; four from search.
  for i in 10..19 loop
    perform public.record_guest_activity(pg_temp.report(i, 100 + i, 'home', 8, jsonb_build_object(
      'kind', 'browse',
      'origin', '{"source":"linkedin","medium":"social","campaign":"january-2027","referrer":"linkedin"}'::jsonb,
      'events', '[{"event":"card_select","subject":"fluoroview"}]'::jsonb)));
    perform public.record_guest_activity(pg_temp.report(i, 200 + i, 'fluoroview', 12, jsonb_build_object(
      'interacted', i < 16, 'malformed', 1,
      'events', '[{"event":"card_select","subject":"fluoroview"}]'::jsonb)));
  end loop;
  for i in 30..33 loop
    perform public.record_guest_activity(pg_temp.report(i, 300 + i, 'home', 3,
      '{"kind":"browse","origin":{"source":null,"medium":null,"campaign":null,"referrer":"search"}}'));
  end loop;
  select count(*) into n from public.guest_events;
  assert n = 10, 'an action counts once in a visit';

  -- Today is not a complete day, so nothing is reported yet; a day later everything is.
  r := public.guest_activity_report(7);
  assert r -> 'periods' = 'null'::jsonb and jsonb_array_length(r -> 'daily') = 7, r::text;
  update public.guest_visits set started_at = started_at - interval '1 day';
  update public.guest_collection_days set day = day - 1;
  r := public.guest_activity_report(7);
  raise notice '%', jsonb_pretty(r);
  assert (r #>> '{periods,current,visits}')::int = 16, 'visits';
  assert (r #>> '{periods,current,learning}')::int = 7, 'learning: visit 1 by time, six by use';
  assert r #> '{home}' = '{"landed":16,"chose":11,"opened":11,"learning":7}'::jsonb, r ->> 'home';
  assert r #>> '{channels,0,name}' = 'linkedin' and jsonb_array_length(r -> 'channels') = 1,
    'a source with fewer than five visits is left out';
  assert (r #>> '{campaigns,0,learning}')::int = 6, 'campaign learning';
  assert (r #>> '{modules,0,used}')::int = 6 and r #>> '{modules,0,name}' = 'fluoroview', 'module';
  assert (r #>> '{collection,malformed}')::int = 10, 'refused reports';

  -- The period before, and the end of the 13 months.
  update public.guest_visits set started_at = started_at - interval '7 days' where landing_page = 'home' and source is null;
  assert (public.guest_activity_report(7) #>> '{periods,previous,visits}')::int = 6, 'previous period';
  update public.guest_visits set started_at = now() - interval '14 months' where source is null;
  update public.guest_page_visits set started_at = now() - interval '14 months';
  perform public.purge_guest_activity();
  select count(*) into n from public.guest_visits;
  assert n = 10, 'old visits are deleted';
  assert not exists (select 1 from public.guest_page_visits), 'and their first-version rows';
  assert not exists (select 1 from public.guest_page_views v where not exists
    (select 1 from public.guest_visits g where g.visit_id = v.visit_id)), 'and their views';
end $$;

-- Nobody but the server reads or writes any of it.
reset role;
do $$
declare who text; what text;
begin
  foreach who in array array['anon', 'authenticated'] loop
    foreach what in array array['guest_visits', 'guest_page_views', 'guest_events', 'guest_collection_days'] loop
      assert not has_table_privilege(who, 'public.' || what, 'select,insert,update,delete'), who || ' ' || what;
    end loop;
    assert not has_function_privilege(who, 'public.record_guest_activity(jsonb)', 'execute'), who;
    assert not has_function_privilege(who, 'public.guest_activity_report(integer)', 'execute'), who;
    assert not has_function_privilege(who, 'public.purge_guest_activity()', 'execute'), who;
  end loop;
end $$;
select 'rehearsal passed' as result;
