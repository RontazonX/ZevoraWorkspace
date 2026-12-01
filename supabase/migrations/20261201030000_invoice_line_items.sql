-- ============================================================
-- ZEVORA WORKSPACE - INVOICE LINE ITEMS & STUDIO BILLING
-- Menambahkan rincian item biaya (line_items), nomor invoice,
-- diskon, pajak (PPN %), dan instruksi pembayaran pada project_payments,
-- serta memperbarui RPC get_public_client_portal agar rincian invoice tampil di portal.
-- ============================================================

alter table public.project_payments
  add column if not exists invoice_number text,
  add column if not exists line_items jsonb not null default '[]'::jsonb,
  add column if not exists discount_amount numeric(14, 2) not null default 0 check (discount_amount >= 0),
  add column if not exists tax_percent numeric(5, 2) not null default 0 check (tax_percent >= 0 and tax_percent <= 100),
  add column if not exists payment_instructions text;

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
          'payment_instructions', p.payment_instructions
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
      'updated_at', v_project.updated_at
    ),
    'milestones', v_milestones,
    'tasks', v_tasks,
    'payments', v_payments,
    'preview_links', v_preview_links
  );
end;
$$;

revoke all on function public.get_public_client_portal(text) from public;
grant execute on function public.get_public_client_portal(text) to anon, authenticated;
