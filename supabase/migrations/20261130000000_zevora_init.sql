-- ============================================================
-- ZEVORA WORKSPACE: INITIAL POSTGRESQL / SUPABASE MIGRATION
-- ============================================================
-- 1. SCHEMA & UTILITY FUNCTIONS
-- ============================================================
create schema if not exists private;

create or replace function private.handle_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================
-- 2. TABLES
-- ============================================================

-- 2.1 Profiles (3 Founder Zevora: terhubung 1:1 ke auth.users)
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  avatar_url text,
  specialties text[] not null default '{}',
  daily_status text,
  weekly_capacity_points integer not null default 20 check (weekly_capacity_points > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Helper untuk RLS: memastikan user adalah anggota aktif Zevora
create or replace function private.is_zevora_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
  );
$$;

revoke all on function private.is_zevora_member() from public;
grant execute on function private.is_zevora_member() to authenticated;

-- Otomatis membuat profil saat founder diundang / dibuat di auth.users
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, specialties)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), split_part(new.email, '@', 1)),
    array['Fullstack']
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- 2.2 Projects (Client & Project Hub)
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  client_name text not null,
  description text,
  accent_color text not null default 'blue'
    check (accent_color in ('blue', 'indigo', 'purple', 'pink', 'red', 'orange', 'amber', 'emerald', 'teal', 'zinc')),
  phase text not null default 'discovery'
    check (phase in ('discovery', 'design', 'development', 'qa', 'handover', 'completed', 'paused')),
  start_date date,
  target_date date,
  portal_token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  portal_enabled boolean not null default false,
  show_payments_in_portal boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.3 Milestones
create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null,
  description text,
  status text not null default 'upcoming'
    check (status in ('upcoming', 'active', 'completed')),
  due_date date,
  position double precision not null default 1000,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.4 Tasks (5-Status Workflow)
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  milestone_id uuid references public.milestones (id) on delete set null,
  assignee_id uuid references public.profiles (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  title text not null,
  description text,
  status text not null default 'backlog'
    check (status in ('backlog', 'todo', 'in_progress', 'client_review', 'done')),
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high', 'urgent')),
  tags text[] not null default '{}',
  effort_points integer not null default 2 check (effort_points between 1 and 13),
  due_date date,
  position double precision not null default 1000,
  is_client_visible boolean not null default true,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.5 Task Subtasks (Checklist)
create table public.task_subtasks (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  title text not null,
  is_done boolean not null default false,
  position double precision not null default 1000,
  created_at timestamptz not null default now()
);

-- 2.6 Task Comments (Diskusi Internal)
create table public.task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.7 Project Links (Quick Links Vault)
create table public.project_links (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  category text not null default 'other'
    check (category in ('github', 'figma', 'staging', 'production', 'docs', 'other')),
  label text not null,
  url text not null,
  notes text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- 2.8 Project Payments (Termin Tracker)
create table public.project_payments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  label text not null,
  amount numeric(14, 2) not null check (amount >= 0),
  currency text not null default 'IDR',
  status text not null default 'unpaid'
    check (status in ('unpaid', 'invoiced', 'paid')),
  due_date date,
  paid_at timestamptz,
  invoice_url text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.9 Activity Logs (Histori Tim & Audit Ringan)
create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  entity_type text not null
    check (entity_type in ('project', 'milestone', 'task', 'payment', 'link')),
  entity_id uuid not null,
  action text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ============================================================
-- 3. INDEXES
-- ============================================================
create index idx_milestones_project_pos on public.milestones (project_id, position);
create index idx_tasks_kanban on public.tasks (project_id, status, position);
create index idx_tasks_assignee_status on public.tasks (assignee_id, status);
create index idx_tasks_milestone on public.tasks (milestone_id) where milestone_id is not null;
create index idx_tasks_due_date on public.tasks (due_date) where status <> 'done';
create index idx_task_subtasks_task_pos on public.task_subtasks (task_id, position);
create index idx_task_comments_task_created on public.task_comments (task_id, created_at);
create index idx_project_links_project on public.project_links (project_id, category);
create index idx_project_payments_project_status on public.project_payments (project_id, status);
create index idx_activity_logs_project_created on public.activity_logs (project_id, created_at desc);
create index idx_activity_logs_created on public.activity_logs (created_at desc);

-- ============================================================
-- 4. TRIGGERS (Auto updated_at & completed_at)
-- ============================================================
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function private.handle_updated_at();
create trigger trg_projects_updated_at before update on public.projects
  for each row execute function private.handle_updated_at();
create trigger trg_milestones_updated_at before update on public.milestones
  for each row execute function private.handle_updated_at();
create trigger trg_tasks_updated_at before update on public.tasks
  for each row execute function private.handle_updated_at();
create trigger trg_task_comments_updated_at before update on public.task_comments
  for each row execute function private.handle_updated_at();
create trigger trg_project_payments_updated_at before update on public.project_payments
  for each row execute function private.handle_updated_at();

create or replace function private.sync_task_completed_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'done' and old.status is distinct from 'done' then
    new.completed_at = now();
  elsif new.status <> 'done' and old.status = 'done' then
    new.completed_at = null;
  end if;
  return new;
end;
$$;

create trigger trg_tasks_completed_at before update on public.tasks
  for each row execute function private.sync_task_completed_at();

-- ============================================================
-- 5. ROW LEVEL SECURITY (RLS)
-- ============================================================
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.milestones enable row level security;
alter table public.tasks enable row level security;
alter table public.task_subtasks enable row level security;
alter table public.task_comments enable row level security;
alter table public.project_links enable row level security;
alter table public.project_payments enable row level security;
alter table public.activity_logs enable row level security;

create policy "members_select_profiles" on public.profiles
  for select to authenticated
  using (private.is_zevora_member());

create policy "self_update_profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id and private.is_zevora_member())
  with check ((select auth.uid()) = id and private.is_zevora_member());

create policy "members_all_projects" on public.projects
  for all to authenticated
  using (private.is_zevora_member())
  with check (private.is_zevora_member());

create policy "members_all_milestones" on public.milestones
  for all to authenticated
  using (private.is_zevora_member())
  with check (private.is_zevora_member());

create policy "members_all_tasks" on public.tasks
  for all to authenticated
  using (private.is_zevora_member())
  with check (private.is_zevora_member());

create policy "members_all_subtasks" on public.task_subtasks
  for all to authenticated
  using (private.is_zevora_member())
  with check (private.is_zevora_member());

create policy "members_select_comments" on public.task_comments
  for select to authenticated
  using (private.is_zevora_member());

create policy "members_insert_comments" on public.task_comments
  for insert to authenticated
  with check (private.is_zevora_member() and author_id = (select auth.uid()));

create policy "author_update_comments" on public.task_comments
  for update to authenticated
  using (private.is_zevora_member() and author_id = (select auth.uid()))
  with check (private.is_zevora_member() and author_id = (select auth.uid()));

create policy "author_delete_comments" on public.task_comments
  for delete to authenticated
  using (private.is_zevora_member() and author_id = (select auth.uid()));

create policy "members_all_links" on public.project_links
  for all to authenticated
  using (private.is_zevora_member())
  with check (private.is_zevora_member());

create policy "members_all_payments" on public.project_payments
  for all to authenticated
  using (private.is_zevora_member())
  with check (private.is_zevora_member());

create policy "members_select_activity" on public.activity_logs
  for select to authenticated
  using (private.is_zevora_member());

create policy "members_insert_activity" on public.activity_logs
  for insert to authenticated
  with check (private.is_zevora_member() and actor_id = (select auth.uid()));

-- ============================================================
-- 6. REALTIME PUBLICATION
-- ============================================================
alter publication supabase_realtime add table public.tasks;
alter publication supabase_realtime add table public.milestones;
alter publication supabase_realtime add table public.activity_logs;
