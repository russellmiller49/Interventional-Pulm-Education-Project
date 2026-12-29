-- The learning-management layer of the rebuilt interface (src/features/lms): a learner's progress
-- summary and study plan, training programs with directors and trainees, the modules a program
-- assigns, and who may run a program.
--
-- Written with the rebuild and NOT APPLIED. Until it is, /api/lms/* answers "storage unavailable"
-- and the learner pages keep everything in the browser; nothing else on the site is affected.
-- Apply it from the primary checkout, after rechecking the live objects (AGENTS.md).
--
-- Access model, as for module_beta_feedback: browser roles have no access to any of these tables.
-- Authenticated API handlers verify the account, apply the rules in
-- src/features/lms/server/service.ts, and only then use the service role. Which module ids are
-- accepted is checked by the API against the catalog; the checks here only bound the values.
--
-- What is stored about a learner is a summary: per catalog module, counts of units opened, done
-- and finished with every step done, time, dates, and the state of each unit touched. No answer,
-- choice, score or correctness is stored anywhere in this schema.

create table public.lms_module_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  module_id text not null check (module_id ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
  total_units integer not null default 0 check (total_units between 0 and 500),
  opened_units integer not null default 0 check (opened_units between 0 and 500),
  done_units integer not null default 0 check (done_units between 0 and 500),
  complete_units integer not null default 0 check (complete_units between 0 and 500),
  percent_complete integer not null default 0 check (percent_complete between 0 and 100),
  marked_done boolean not null default false,
  seconds integer not null default 0 check (seconds >= 0),
  -- Unit id -> 'opened' | 'done' | 'complete', for the units the learner has touched.
  unit_states jsonb not null default '{}'::jsonb
    check (jsonb_typeof(unit_states) = 'object' and pg_column_size(unit_states) <= 32768),
  last_activity_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, module_id)
);
create index lms_module_progress_module_idx
  on public.lms_module_progress (module_id, updated_at desc);

create table public.lms_study_plans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan jsonb not null check (jsonb_typeof(plan) = 'object' and pg_column_size(plan) <= 16384),
  updated_at timestamptz not null default now()
);

create table public.lms_programs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 120),
  institution text check (institution is null or length(institution) <= 160),
  -- Shared by a director with their trainees; a director can rotate it. It admits a trainee to
  -- the program and shows them their own assignments, nothing more.
  join_code text not null unique check (join_code ~ '^[A-Z0-9]{4}-[A-Z0-9]{4}$'),
  default_step_policy text not null default 'open'
    check (default_step_policy in ('open', 'required')),
  archived_at timestamptz,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.lms_program_members (
  program_id uuid not null references public.lms_programs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('director', 'trainee')),
  active boolean not null default true,
  -- The version of the sharing agreement a trainee accepted on joining
  -- (PROGRAM_CONSENT_VERSION in src/features/lms/shared.ts). Null for a director.
  consent_version text check (consent_version is null or length(consent_version) <= 32),
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (program_id, user_id)
);
create index lms_program_members_user_idx on public.lms_program_members (user_id);

create table public.lms_assignments (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.lms_programs(id) on delete cascade,
  module_id text not null check (module_id ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
  -- 'required': the trainee completes every step of the module (attempted, never "correct").
  step_policy text not null default 'open' check (step_policy in ('open', 'required')),
  due_on date,
  note text check (note is null or length(note) <= 500),
  -- Null: every trainee of the program, including ones who join later.
  trainee_ids uuid[] check (trainee_ids is null or cardinality(trainee_ids) between 1 and 500),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);
create index lms_assignments_program_idx
  on public.lms_assignments (program_id) where archived_at is null;

-- Who may create programs. Granted by a site admin, usually by approving a request below.
create table public.lms_director_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_by uuid references auth.users(id) on delete set null,
  granted_at timestamptz not null default now()
);

create table public.lms_director_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  program_name text not null check (length(trim(program_name)) between 2 and 120),
  institution text not null check (length(trim(institution)) between 2 and 160),
  role_title text not null check (length(trim(role_title)) between 2 and 120),
  message text check (message is null or length(message) <= 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index lms_director_requests_user_idx
  on public.lms_director_requests (user_id, created_at desc);
create unique index lms_director_requests_one_pending_idx
  on public.lms_director_requests (user_id) where status = 'pending';

alter table public.lms_module_progress enable row level security;
alter table public.lms_study_plans enable row level security;
alter table public.lms_programs enable row level security;
alter table public.lms_program_members enable row level security;
alter table public.lms_assignments enable row level security;
alter table public.lms_director_access enable row level security;
alter table public.lms_director_requests enable row level security;

revoke all on public.lms_module_progress from public, anon, authenticated;
revoke all on public.lms_study_plans from public, anon, authenticated;
revoke all on public.lms_programs from public, anon, authenticated;
revoke all on public.lms_program_members from public, anon, authenticated;
revoke all on public.lms_assignments from public, anon, authenticated;
revoke all on public.lms_director_access from public, anon, authenticated;
revoke all on public.lms_director_requests from public, anon, authenticated;

grant select, insert, update, delete on public.lms_module_progress to service_role;
grant select, insert, update, delete on public.lms_study_plans to service_role;
grant select, insert, update, delete on public.lms_programs to service_role;
grant select, insert, update, delete on public.lms_program_members to service_role;
grant select, insert, update, delete on public.lms_assignments to service_role;
grant select, insert, update, delete on public.lms_director_access to service_role;
grant select, insert, update, delete on public.lms_director_requests to service_role;

notify pgrst, 'reload schema';
