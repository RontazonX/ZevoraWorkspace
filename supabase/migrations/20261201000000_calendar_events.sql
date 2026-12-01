-- ============================================================
-- ZEVORA WORKSPACE: PROJECT CALENDAR EVENTS MIGRATION
-- ============================================================

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects (id) on delete cascade,
  title text not null,
  level text not null default 'primary'
    check (level in ('primary', 'danger', 'success', 'warning', 'info')),
  start_date date not null,
  end_date date not null,
  start_time text,
  end_time text,
  notes text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create index if not exists idx_calendar_events_dates
  on public.calendar_events (start_date, end_date);

create index if not exists idx_calendar_events_project
  on public.calendar_events (project_id)
  where project_id is not null;

drop trigger if exists trg_calendar_events_updated_at on public.calendar_events;
create trigger trg_calendar_events_updated_at
  before update on public.calendar_events
  for each row execute function private.handle_updated_at();

alter table public.calendar_events enable row level security;

drop policy if exists "members_all_calendar_events" on public.calendar_events;
create policy "members_all_calendar_events" on public.calendar_events
  for all to authenticated
  using (private.is_zevora_member())
  with check (private.is_zevora_member());

alter publication supabase_realtime add table public.calendar_events;
