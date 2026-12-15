-- Separate chapter audio from Board Review page usage and Journal Club podcasts.
create table public.board_review_audio_sessions (
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null,
  chapter_slug text not null check (length(chapter_slug) between 1 and 128),
  listened_seconds integer not null check (listened_seconds between 1 and 21600),
  covered_seconds integer not null check (covered_seconds between 1 and duration_seconds),
  duration_seconds integer not null check (duration_seconds between 1 and 21600),
  started_at timestamptz not null default now(),
  primary key (user_id, session_id, chapter_slug)
);

alter table public.board_review_audio_sessions enable row level security;
revoke all on table public.board_review_audio_sessions from public, anon, authenticated;
grant select, insert, update on table public.board_review_audio_sessions to service_role;

create function public.record_board_review_audio(
  p_user_id uuid, p_session_id uuid, p_chapter_slug text,
  p_listened_seconds integer, p_covered_seconds integer, p_duration_seconds integer
) returns void
language sql security invoker set search_path = ''
as $$
  insert into public.board_review_audio_sessions as saved
    (user_id, session_id, chapter_slug, listened_seconds, covered_seconds, duration_seconds)
  values
    (p_user_id, p_session_id, p_chapter_slug, p_listened_seconds, p_covered_seconds, p_duration_seconds)
  on conflict (user_id, session_id, chapter_slug) do update
    set listened_seconds = greatest(saved.listened_seconds, excluded.listened_seconds),
        covered_seconds = greatest(saved.covered_seconds, excluded.covered_seconds),
        duration_seconds = greatest(saved.duration_seconds, excluded.duration_seconds);
$$;
revoke all on function public.record_board_review_audio(uuid, uuid, text, integer, integer, integer)
  from public, anon, authenticated;
grant execute on function public.record_board_review_audio(uuid, uuid, text, integer, integer, integer)
  to service_role;

-- The null slug is the overall row, with distinct listeners across all chapters.
create function public.board_review_audio_summary()
returns table (
  chapter_slug text, listeners bigint, sessions bigint, listened_seconds bigint,
  completed_sessions bigint, first_session_at timestamptz
)
language sql stable security invoker set search_path = ''
as $$
  select a.chapter_slug, count(distinct a.user_id), count(*), coalesce(sum(a.listened_seconds), 0),
         count(*) filter (where a.covered_seconds * 100 >= a.duration_seconds * 95),
         min(a.started_at)
  from public.board_review_audio_sessions a
  where not exists (
    select 1 from public.site_entitlements e
    where e.user_id = a.user_id and e.entitlement = 'site_admin' and e.status = 'active'
  )
  group by grouping sets ((a.chapter_slug), ());
$$;
revoke all on function public.board_review_audio_summary() from public, anon, authenticated;
grant execute on function public.board_review_audio_summary() to service_role;

notify pgrst, 'reload schema';
