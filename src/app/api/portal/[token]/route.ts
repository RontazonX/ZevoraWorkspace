import { NextResponse } from "next/server";
import {
  createClient as createSupabaseJsClient,
  type SupabaseClient,
} from "@supabase/supabase-js";
import {
  createPortalAdminClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import type { InvoiceLineItem } from "@/types/zevora";

interface RawProjectRow {
  id: string;
  name: string;
  client_name: string;
  description: string | null;
  accent_color: string;
  phase: string;
  start_date: string | null;
  target_date: string | null;
  portal_enabled: boolean;
  show_payments_in_portal: boolean;
  show_preview_in_portal?: boolean;
  portal_preview_url?: string | null;
  updated_at: string;
}

interface RawPaymentRow {
  id: string;
  label: string;
  amount: number | string;
  currency: string;
  status: string;
  due_date: string | null;
  paid_at: string | null;
  invoice_url: string | null;
  notes: string | null;
  invoice_number?: string | null;
  line_items?: unknown;
  discount_amount?: number | string | null;
  tax_percent?: number | string | null;
  payment_instructions?: string | null;
}

interface RawPreviewLinkRow {
  id: string;
  category: string;
  label: string;
  url: string;
  notes: string | null;
}

interface RpcPortalResponse {
  project: RawProjectRow;
  milestones?: unknown[];
  tasks?: unknown[];
  payments?: RawPaymentRow[];
  preview_links?: RawPreviewLinkRow[];
}

function sanitizeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

function sanitizeLineItems(raw: unknown): InvoiceLineItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is InvoiceLineItem =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as InvoiceLineItem).description === "string" &&
        (item as InvoiceLineItem).description.trim().length > 0
    )
    .map((item, idx) => ({
      id: item.id || `li-${idx}`,
      description: item.description.trim(),
      quantity:
        Number.isFinite(Number(item.quantity)) && Number(item.quantity) > 0
          ? Number(item.quantity)
          : 1,
      unit_price:
        Number.isFinite(Number(item.unit_price)) && Number(item.unit_price) >= 0
          ? Number(item.unit_price)
          : 0,
    }));
}

function isMissingPreviewColumnError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  const msg = (err.message ?? "").toLowerCase();
  return (
    err.code === "42703" ||
    msg.includes("show_preview_in_portal") ||
    msg.includes("portal_preview_url") ||
    msg.includes("schema cache")
  );
}

function isMissingInvoiceColumnError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  const msg = (err.message ?? "").toLowerCase();
  return (
    err.code === "42703" ||
    msg.includes("invoice_number") ||
    msg.includes("line_items") ||
    msg.includes("discount_amount") ||
    msg.includes("tax_percent") ||
    msg.includes("payment_instructions") ||
    msg.includes("schema cache")
  );
}

function formatPortalResponseBody(
  raw: RpcPortalResponse,
  previewMode: "public" | "admin_session"
) {
  const showPreview = Boolean(raw.project.show_preview_in_portal);
  const showPayments = Boolean(raw.project.show_payments_in_portal);

  return {
    project: {
      id: raw.project.id,
      name: raw.project.name,
      client_name: raw.project.client_name,
      description: raw.project.description,
      accent_color: raw.project.accent_color,
      phase: raw.project.phase,
      start_date: raw.project.start_date,
      target_date: raw.project.target_date,
      show_payments_in_portal: showPayments,
      show_preview_in_portal: showPreview,
      portal_preview_url: showPreview
        ? sanitizeUrl(raw.project.portal_preview_url)
        : null,
      updated_at: raw.project.updated_at,
    },
    milestones: Array.isArray(raw.milestones) ? raw.milestones : [],
    tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
    payments: showPayments
      ? (raw.payments ?? []).map((item) => ({
          id: item.id,
          label: item.label,
          amount: Number(item.amount),
          currency: item.currency || "IDR",
          status: item.status,
          due_date: item.due_date,
          paid_at: item.paid_at ?? null,
          invoice_url: sanitizeUrl(item.invoice_url),
          notes: item.notes ?? null,
          invoice_number: item.invoice_number ?? null,
          line_items: sanitizeLineItems(item.line_items),
          discount_amount: Number(item.discount_amount ?? 0) || 0,
          tax_percent: Number(item.tax_percent ?? 0) || 0,
          payment_instructions: item.payment_instructions ?? null,
        }))
      : [],
    preview_links: showPreview
      ? (raw.preview_links ?? [])
          .map((item) => ({
            id: item.id,
            category: item.category,
            label: item.label,
            url: sanitizeUrl(item.url),
            notes: item.notes ?? null,
          }))
          .filter(
            (
              item
            ): item is {
              id: string;
              category: string;
              label: string;
              url: string;
              notes: string | null;
            } => Boolean(item.url)
          )
      : [],
    preview_mode: previewMode,
  };
}

async function queryPortalWithClient(
  client: SupabaseClient,
  token: string,
  previewMode: "public" | "admin_session"
) {
  let project: RawProjectRow | null = null;
  let projErr: { code?: string; message?: string } | null = null;

  const fullRes = await client
    .from("projects")
    .select(
      "id, name, client_name, description, accent_color, phase, start_date, target_date, portal_enabled, show_payments_in_portal, show_preview_in_portal, portal_preview_url, updated_at"
    )
    .eq("portal_token", token)
    .eq("portal_enabled", true)
    .maybeSingle();

  if (fullRes.error && isMissingPreviewColumnError(fullRes.error)) {
    const baseRes = await client
      .from("projects")
      .select(
        "id, name, client_name, description, accent_color, phase, start_date, target_date, portal_enabled, show_payments_in_portal, updated_at"
      )
      .eq("portal_token", token)
      .eq("portal_enabled", true)
      .maybeSingle();

    projErr = baseRes.error;
    project = baseRes.data
      ? {
          ...(baseRes.data as RawProjectRow),
          show_preview_in_portal: false,
          portal_preview_url: null,
        }
      : null;
  } else {
    projErr = fullRes.error;
    project = fullRes.data as RawProjectRow | null;
  }

  if (projErr) {
    return {
      status: 500 as const,
      body: {
        error: projErr.message || "Gagal memuat data portal dari database.",
        code: "DB_ERROR",
      },
    };
  }

  if (!project) {
    return {
      status: 404 as const,
      body: {
        error: "Portal tidak ditemukan atau sedang dinonaktifkan.",
        code: "NOT_FOUND",
      },
    };
  }

  const showPreview = Boolean(project.show_preview_in_portal);

  const [milestonesRes, tasksRes, paymentsRes, previewLinksRes] =
    await Promise.all([
      client
        .from("milestones")
        .select("id, title, description, status, due_date, position")
        .eq("project_id", project.id)
        .order("position"),
      client
        .from("tasks")
        .select("id, milestone_id, title, status, due_date, position")
        .eq("project_id", project.id)
        .eq("is_client_visible", true)
        .order("position"),
      (async (): Promise<{ data: RawPaymentRow[]; error: unknown }> => {
        if (!project.show_payments_in_portal) {
          return { data: [], error: null };
        }
        const fullPayRes = await client
          .from("project_payments")
          .select(
            "id, label, amount, currency, status, due_date, paid_at, invoice_url, notes, invoice_number, line_items, discount_amount, tax_percent, payment_instructions"
          )
          .eq("project_id", project.id)
          .order("created_at");

        if (fullPayRes.error && isMissingInvoiceColumnError(fullPayRes.error)) {
          const basePayRes = await client
            .from("project_payments")
            .select(
              "id, label, amount, currency, status, due_date, paid_at, invoice_url, notes"
            )
            .eq("project_id", project.id)
            .order("created_at");
          return {
            data: (basePayRes.data ?? []) as RawPaymentRow[],
            error: basePayRes.error,
          };
        }

        return {
          data: (fullPayRes.data ?? []) as RawPaymentRow[],
          error: fullPayRes.error,
        };
      })(),
      showPreview
        ? client
            .from("project_links")
            .select("id, category, label, url, notes")
            .eq("project_id", project.id)
            .in("category", ["staging", "production"])
            .order("created_at", { ascending: false })
        : Promise.resolve({
            data: [] as RawPreviewLinkRow[],
            error: null,
          }),
    ]);

  return {
    status: 200 as const,
    body: formatPortalResponseBody(
      {
        project,
        milestones: milestonesRes.data ?? [],
        tasks: tasksRes.data ?? [],
        payments: (paymentsRes.data ?? []) as RawPaymentRow[],
        preview_links: (previewLinksRes.data ?? []) as RawPreviewLinkRow[],
      },
      previewMode
    ),
  };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;

  // Tier 1: Server service role client (bypass RLS untuk publik)
  const admin = createPortalAdminClient();
  if (admin) {
    const result = await queryPortalWithClient(admin, token, "public");
    return NextResponse.json(result.body, { status: result.status });
  }

  // Tier 2: Public Anon RPC (berjalan setelah migrasi SQL get_public_client_portal)
  const supabaseUrl = (
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    ""
  ).trim();
  const supabaseAnonKey = (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    ""
  ).trim();

  if (supabaseUrl && supabaseAnonKey) {
    const anonClient = createSupabaseJsClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: rpcData, error: rpcErr } = await anonClient.rpc(
      "get_public_client_portal",
      { p_token: token }
    );

    if (!rpcErr) {
      if (!rpcData) {
        return NextResponse.json(
          {
            error: "Portal tidak ditemukan atau sedang dinonaktifkan.",
            code: "NOT_FOUND",
          },
          { status: 404 }
        );
      }
      return NextResponse.json(
        formatPortalResponseBody(rpcData as RpcPortalResponse, "public"),
        { status: 200 }
      );
    }
  }

  // Tier 3: Sesi admin terautentikasi (agar pratinjau admin tetap langsung jalan)
  const serverClient = await createServerSupabaseClient();
  if (serverClient) {
    const { data: authData } = await serverClient.auth.getUser();
    if (authData?.user) {
      const result = await queryPortalWithClient(
        serverClient,
        token,
        "admin_session"
      );
      return NextResponse.json(result.body, { status: result.status });
    }
  }

  return NextResponse.json(
    {
      error:
        "Akses publik portal memerlukan migrasi SQL get_public_client_portal atau SUPABASE_SERVICE_ROLE_KEY di server.",
      code: "PORTAL_PUBLIC_CONFIG_REQUIRED",
    },
    { status: 503 }
  );
}
