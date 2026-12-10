-- Aurelia ATC — Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Run this entire script once in your Supabase Dashboard -> SQL Editor.

-- 1. Subjects
create table if not exists public.subjects (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text not null,
  color text not null default '#2ec486',
  weekly_target_minutes integer not null default 360,
  daily_target_minutes integer not null default 60,
  archived boolean not null default false,
  sort_order integer not null default 0,
  created_at bigint not null,
  updated_at bigint not null,
  primary key (user_id, id)
);

-- 2. Study Sessions
create table if not exists public.study_sessions (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  subject_id text not null,
  study_date text not null,
  started_at bigint not null,
  ended_at bigint not null,
  duration_ms bigint not null check (duration_ms >= 0),
  notes text not null default '',
  source text not null default 'timer' check (source in ('timer', 'manual', 'report-edit')),
  created_at bigint not null,
  updated_at bigint not null,
  primary key (user_id, id)
);

create index if not exists idx_study_sessions_user_date
  on public.study_sessions (user_id, study_date);

create index if not exists idx_study_sessions_user_subject_date
  on public.study_sessions (user_id, subject_id, study_date);

-- 3. Active Timer (one row per user for sleep/refresh recovery across devices)
create table if not exists public.active_timers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  subject_id text not null,
  study_date text not null,
  status text not null check (status in ('running', 'paused')),
  session_start_timestamp bigint not null,
  last_resumed_at bigint,
  accumulated_ms_before_resume bigint not null default 0,
  notes text not null default '',
  updated_at bigint not null
);

-- 4. Daily Reports (includes finalized reports, drafts, pending edits & sick days)
create table if not exists public.daily_reports (
  user_id uuid not null references auth.users(id) on delete cascade,
  study_date text not null,
  status text not null check (status in ('pending', 'draft', 'finalized')),
  is_sick_day boolean not null default false,
  sick_day_reason text,
  entries jsonb not null default '[]'::jsonb,
  total_recorded_ms bigint not null default 0,
  submitted_at bigint,
  finalized_at bigint,
  edit_history jsonb not null default '[]'::jsonb,
  day_notes text,
  created_at bigint not null,
  updated_at bigint not null,
  primary key (user_id, study_date)
);

create index if not exists idx_daily_reports_user_status
  on public.daily_reports (user_id, status);

-- 5. User Settings (goals, 4 AM boundary, reset mode, theme, backup timestamp)
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  min_daily_hours double precision not null default 6,
  target_daily_hours double precision not null default 9,
  weekly_target_hours double precision not null default 45,
  day_boundary_hour integer not null default 4,
  reset_mode text not null default 'auto' check (reset_mode in ('auto', 'manual')),
  manual_current_study_date text not null,
  accent_color text not null default 'radar',
  notifications_enabled boolean not null default false,
  backup_reminder_days integer not null default 7,
  last_backup_at bigint,
  sync_device_id text not null default '',
  last_synced_at bigint,
  schema_version integer not null default 3,
  updated_at bigint not null
);

-- 6. ATC Flight Milestone Unlocks
create table if not exists public.achievement_unlocks (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  unlocked_at bigint not null,
  study_date text,
  primary key (user_id, id)
);

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- Strictly isolates every user's study data to auth.uid().
-- ============================================================

alter table public.subjects enable row level security;
alter table public.study_sessions enable row level security;
alter table public.active_timers enable row level security;
alter table public.daily_reports enable row level security;
alter table public.user_settings enable row level security;
alter table public.achievement_unlocks enable row level security;

-- Subjects policies
drop policy if exists "subjects_owner_all" on public.subjects;
create policy "subjects_owner_all" on public.subjects
  for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Study Sessions policies
drop policy if exists "study_sessions_owner_all" on public.study_sessions;
create policy "study_sessions_owner_all" on public.study_sessions
  for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Active Timers policies
drop policy if exists "active_timers_owner_all" on public.active_timers;
create policy "active_timers_owner_all" on public.active_timers
  for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Daily Reports policies
drop policy if exists "daily_reports_owner_all" on public.daily_reports;
create policy "daily_reports_owner_all" on public.daily_reports
  for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- User Settings policies
drop policy if exists "user_settings_owner_all" on public.user_settings;
create policy "user_settings_owner_all" on public.user_settings
  for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Achievement Unlocks policies
drop policy if exists "achievement_unlocks_owner_all" on public.achievement_unlocks;
create policy "achievement_unlocks_owner_all" on public.achievement_unlocks
  for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
