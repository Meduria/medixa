-- Medixa platform data layer v1. Run after schema.sql and rate-limits.sql.
-- Safe to re-run. All user-owned records are isolated by auth.uid().
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  university text,
  faculty_year smallint check (faculty_year between 1 and 12),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.course_enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_slug text not null,
  enrolled_at timestamptz not null default now(),
  unique(user_id, course_slug)
);

create table if not exists public.learning_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  resource_slug text not null,
  resource_type text not null check (resource_type in ('course','lesson','article','question_bank')),
  status text not null default 'in_progress' check (status in ('not_started','in_progress','completed')),
  progress_percent smallint not null default 0 check (progress_percent between 0 and 100),
  last_position jsonb not null default '{}'::jsonb,
  last_opened_at timestamptz not null default now(),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique(user_id, resource_slug)
);

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  quiz_slug text not null,
  total_questions integer not null check (total_questions > 0 and total_questions <= 5000),
  correct_answers integer not null check (correct_answers >= 0 and correct_answers <= total_questions),
  answers jsonb not null default '[]'::jsonb,
  duration_seconds integer not null default 0 check (duration_seconds between 0 and 86400),
  score_percent numeric(5,2) generated always as (round((correct_answers::numeric / total_questions) * 100, 2)) stored,
  completed_at timestamptz not null default now()
);

create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_slug text,
  duration_seconds integer not null check (duration_seconds between 1 and 86400),
  session_type text not null default 'focus' check (session_type in ('focus','break','revision')),
  started_at timestamptz not null,
  ended_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (ended_at >= started_at)
);

create table if not exists public.study_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 180),
  subject_slug text,
  due_at timestamptz,
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_audit_log (
  id bigint generated always as identity primary key,
  actor_user_id uuid not null references auth.users(id),
  action text not null,
  target_type text not null,
  target_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists learning_progress_user_updated_idx on public.learning_progress(user_id, updated_at desc);
create index if not exists quiz_attempts_user_date_idx on public.quiz_attempts(user_id, completed_at desc);
create index if not exists study_sessions_user_date_idx on public.study_sessions(user_id, started_at desc);
create index if not exists study_tasks_user_due_idx on public.study_tasks(user_id, due_at);
create index if not exists enrollments_user_idx on public.course_enrollments(user_id);

alter table public.profiles enable row level security;
alter table public.course_enrollments enable row level security;
alter table public.learning_progress enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.study_sessions enable row level security;
alter table public.study_tasks enable row level security;
alter table public.admin_audit_log enable row level security;

drop policy if exists "profile owner read" on public.profiles;
create policy "profile owner read" on public.profiles for select to authenticated using (auth.uid() = user_id);
drop policy if exists "profile owner insert" on public.profiles;
create policy "profile owner insert" on public.profiles for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "profile owner update" on public.profiles;
create policy "profile owner update" on public.profiles for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

do $$
declare t text;
begin
  foreach t in array array['course_enrollments','learning_progress','quiz_attempts','study_sessions','study_tasks'] loop
    execute format('drop policy if exists %I on public.%I', t || ' owner access', t);
    execute format('create policy %I on public.%I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)', t || ' owner access', t);
  end loop;
end $$;

drop policy if exists "audit actor read" on public.admin_audit_log;
create policy "audit actor read" on public.admin_audit_log for select to authenticated using (auth.uid() = actor_user_id);

-- No client-side writes to admin audit logs. Service role is used only after server-side admin verification.
revoke all on public.admin_audit_log from anon, authenticated;
grant select on public.admin_audit_log to authenticated;
grant select, insert, update, delete on public.profiles, public.course_enrollments, public.learning_progress, public.quiz_attempts, public.study_sessions, public.study_tasks to authenticated;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists profiles_touch_updated on public.profiles;
create trigger profiles_touch_updated before update on public.profiles for each row execute function public.touch_updated_at();
drop trigger if exists progress_touch_updated on public.learning_progress;
create trigger progress_touch_updated before update on public.learning_progress for each row execute function public.touch_updated_at();
drop trigger if exists tasks_touch_updated on public.study_tasks;
create trigger tasks_touch_updated before update on public.study_tasks for each row execute function public.touch_updated_at();

-- Do not expose service-role credentials in browser code. API routes validate JWTs before privileged writes.
