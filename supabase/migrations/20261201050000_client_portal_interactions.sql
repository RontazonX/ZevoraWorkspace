-- ============================================================
-- ZEVORA WORKSPACE - CLIENT PORTAL INTERACTIONS
-- Menambahkan fitur kolaborasi client pada Client Progress Portal:
-- 1. Approval & Pengajuan Revisi (dengan kuota revisi per proyek)
-- 2. Checklist Kebutuhan Materi Client (Brief, Logo, Aset, Domain)
-- 3. Konfirmasi & Upload Bukti Transfer Pembayaran
-- ============================================================

alter table public.projects
  add column if not exists allow_client_revisions boolean not null default true,
  add column if not exists revision_limit integer not null default 3 check (revision_limit >= 0);

alter table public.project_payments
  add column if not exists transfer_proof_url text,
  add column if not exists transfer_sender_name text,
  add column if not exists transfer_note text,
  add column if not exists transfer_submitted_at timestamptz;

create table if not exists public.client_revisions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  title text not null,
  page_section text,
  description text not null,
  reference_url text,
  status text not null default 'open'
    check (status in ('open', 'in_progress', 'resolved', 'declined')),
  admin_note text,
  submitted_by_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_client_revisions_project_created
  on public.client_revisions (project_id, created_at desc);

drop trigger if exists trg_client_revisions_updated_at on public.client_revisions;
create trigger trg_client_revisions_updated_at
  before update on public.client_revisions
  for each row execute function private.handle_updated_at();

alter table public.client_revisions enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'client_revisions'
      and policyname = 'members_all_client_revisions'
  ) then
    create policy "members_all_client_revisions" on public.client_revisions
      for all to authenticated
      using (private.is_zevora_member())
      with check (private.is_zevora_member());
  end if;
end $$;

create table if not exists public.client_asset_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null,
  description text,
  status text not null default 'waiting_client'
    check (status in ('waiting_client', 'submitted', 'approved')),
  client_link text,
  client_notes text,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_client_asset_requests_project_created
  on public.client_asset_requests (project_id, created_at asc);

drop trigger if exists trg_client_asset_requests_updated_at on public.client_asset_requests;
create trigger trg_client_asset_requests_updated_at
  before update on public.client_asset_requests
  for each row execute function private.handle_updated_at();

alter table public.client_asset_requests enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'client_asset_requests'
      and policyname = 'members_all_client_asset_requests'
  ) then
    create policy "members_all_client_asset_requests" on public.client_asset_requests
      for all to authenticated
      using (private.is_zevora_member())
      with check (private.is_zevora_member());
  end if;
end $$;

do $$
begin
  begin
    alter publication supabase_realtime add table public.client_revisions;
  exception
    when duplicate_object then null;
  end;

  begin
    alter publication supabase_realtime add table public.client_asset_requests;
  exception
    when duplicate_object then null;
  end;
end $$;

create or replace function public.get_public_client_portal(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project public.projects%rowtype;
  v_milestones jsonb;
  v_tasks jsonb;
  v_payments jsonb;
  v_preview_links jsonb;
  v_revisions jsonb;
  v_asset_requests jsonb;
begin
  select *
    into v_project
  from public.projects
  where portal_token = p_token
    and portal_enabled = true
  limit 1;

  if not found then
    return null;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', m.id,
        'title', m.title,
        'description', m.description,
        'status', m.status,
        'due_date', m.due_date,
        'position', m.position
      )
      order by m.position asc
    ),
    '[]'::jsonb
  )
    into v_milestones
  from public.milestones m
  where m.project_id = v_project.id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', t.id,
        'milestone_id', t.milestone_id,
        'title', t.title,
        'status', t.status,
        'due_date', t.due_date,
        'position', t.position
      )
      order by t.position asc
    ),
    '[]'::jsonb
  )
    into v_tasks
  from public.tasks t
  where t.project_id = v_project.id
    and t.is_client_visible = true;

  if v_project.show_payments_in_portal then
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', p.id,
          'label', p.label,
          'amount', p.amount::numeric,
          'currency', p.currency,
          'status', p.status,
          'due_date', p.due_date,
          'paid_at', p.paid_at,
          'invoice_url', p.invoice_url,
          'notes', p.notes,
          'invoice_number', p.invoice_number,
          'line_items', coalesce(p.line_items, '[]'::jsonb),
          'discount_amount', coalesce(p.discount_amount, 0)::numeric,
          'tax_percent', coalesce(p.tax_percent, 0)::numeric,
          'payment_instructions', p.payment_instructions,
          'transfer_proof_url', p.transfer_proof_url,
          'transfer_sender_name', p.transfer_sender_name,
          'transfer_note', p.transfer_note,
          'transfer_submitted_at', p.transfer_submitted_at
        )
        order by p.created_at asc
      ),
      '[]'::jsonb
    )
      into v_payments
    from public.project_payments p
    where p.project_id = v_project.id;
  else
    v_payments := '[]'::jsonb;
  end if;

  if v_project.show_preview_in_portal then
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', l.id,
          'category', l.category,
          'label', l.label,
          'url', l.url,
          'notes', l.notes
        )
        order by l.created_at desc
      ),
      '[]'::jsonb
    )
      into v_preview_links
    from public.project_links l
    where l.project_id = v_project.id
      and l.category in ('staging', 'production');
  else
    v_preview_links := '[]'::jsonb;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', r.id,
        'title', r.title,
        'page_section', r.page_section,
        'description', r.description,
        'reference_url', r.reference_url,
        'status', r.status,
        'admin_note', r.admin_note,
        'submitted_by_name', r.submitted_by_name,
        'created_at', r.created_at
      )
      order by r.created_at desc
    ),
    '[]'::jsonb
  )
    into v_revisions
  from public.client_revisions r
  where r.project_id = v_project.id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', a.id,
        'title', a.title,
        'description', a.description,
        'status', a.status,
        'client_link', a.client_link,
        'client_notes', a.client_notes,
        'submitted_at', a.submitted_at,
        'created_at', a.created_at
      )
      order by a.created_at asc
    ),
    '[]'::jsonb
  )
    into v_asset_requests
  from public.client_asset_requests a
  where a.project_id = v_project.id;

  return jsonb_build_object(
    'project', jsonb_build_object(
      'id', v_project.id,
      'name', v_project.name,
      'client_name', v_project.client_name,
      'description', v_project.description,
      'accent_color', v_project.accent_color,
      'phase', v_project.phase,
      'start_date', v_project.start_date,
      'target_date', v_project.target_date,
      'show_payments_in_portal', v_project.show_payments_in_portal,
      'show_preview_in_portal', v_project.show_preview_in_portal,
      'portal_preview_url', case
        when v_project.show_preview_in_portal then v_project.portal_preview_url
        else null
      end,
      'allow_client_revisions', coalesce(v_project.allow_client_revisions, true),
      'revision_limit', coalesce(v_project.revision_limit, 3),
      'updated_at', v_project.updated_at
    ),
    'milestones', v_milestones,
    'tasks', v_tasks,
    'payments', v_payments,
    'preview_links', v_preview_links,
    'revisions', v_revisions,
    'asset_requests', v_asset_requests
  );
end;
$$;

revoke all on function public.get_public_client_portal(text) from public;
grant execute on function public.get_public_client_portal(text) to anon, authenticated;
