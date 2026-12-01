-- ============================================================
-- ZEVORA WORKSPACE: FINANCE TRANSACTIONS (CASHFLOW LEDGER)
-- ============================================================

create table if not exists public.finance_transactions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects (id) on delete set null,
  founder_id uuid references public.profiles (id) on delete set null,
  type text not null check (type in ('income', 'expense')),
  category text not null default 'operations'
    check (
      category in (
        'server_cloud',
        'tools_saas',
        'team_payout',
        'operations',
        'marketing',
        'client_payment',
        'other'
      )
    ),
  title text not null,
  amount numeric(14, 2) not null check (amount >= 0),
  currency text not null default 'IDR',
  transaction_date date not null default current_date,
  status text not null default 'completed'
    check (status in ('completed', 'pending')),
  notes text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_finance_transactions_date
  on public.finance_transactions (transaction_date desc);

create index if not exists idx_finance_transactions_type_cat
  on public.finance_transactions (type, category);

create index if not exists idx_finance_transactions_project
  on public.finance_transactions (project_id)
  where project_id is not null;

drop trigger if exists trg_finance_transactions_updated_at on public.finance_transactions;
create trigger trg_finance_transactions_updated_at
  before update on public.finance_transactions
  for each row execute function private.handle_updated_at();

alter table public.finance_transactions enable row level security;

drop policy if exists "members_all_finance_transactions" on public.finance_transactions;
create policy "members_all_finance_transactions" on public.finance_transactions
  for all to authenticated
  using (private.is_zevora_member())
  with check (private.is_zevora_member());

alter publication supabase_realtime add table public.finance_transactions;
