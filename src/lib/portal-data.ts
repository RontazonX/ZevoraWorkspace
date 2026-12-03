import {
  createClient as createSupabaseJsClient,
  type SupabaseClient,
} from "@supabase/supabase-js";
import {
  createPortalAdminClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import { sanitizeDiscoveryBrief } from "@/lib/discovery-presets";
import type {
  AccentColor,
  ClientAssetStatus,
  ClientRevisionStatus,
  InvoiceLineItem,
  MilestoneStatus,
  PaymentStatus,
  ProjectDiscoveryBrief,
  ProjectPhase,
  TaskStatus,
} from "@/types/zevora";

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
  allow_client_revisions?: boolean;
  revision_limit?: number;
  discovery_brief?: unknown;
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
  transfer_proof_url?: string | null;
  transfer_sender_name?: string | null;
  transfer_note?: string | null;
  transfer_submitted_at?: string | null;
}

interface RawPreviewLinkRow {
  id: string;
  category: string;
  label: string;
  url: string;
  notes: string | null;
}

interface RawRevisionRow {
  id: string;
  title: string;
  page_section: string | null;
  description: string;
  reference_url: string | null;
  status: string;
  admin_note: string | null;
  submitted_by_name: string | null;
  created_at: string;
}

interface RawAssetRequestRow {
  id: string;
  title: string;
  description: string | null;
  status: string;
  client_link: string | null;
  client_notes: string | null;
  submitted_at: string | null;
  created_at: string;
}

interface RpcPortalResponse {
  project: RawProjectRow;
  milestones?: unknown[];
  tasks?: unknown[];
  payments?: RawPaymentRow[];
  preview_links?: RawPreviewLinkRow[];
  revisions?: RawRevisionRow[];
  asset_requests?: RawAssetRequestRow[];
}

export interface PortalPaymentItem {
  id: string;
  label: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  due_date: string | null;
  paid_at: string | null;
  invoice_url: string | null;
  notes: string | null;
  invoice_number?: string | null;
  line_items?: InvoiceLineItem[];
  discount_amount?: number;
  tax_percent?: number;
  payment_instructions?: string | null;
  transfer_proof_url?: string | null;
  transfer_sender_name?: string | null;
  transfer_note?: string | null;
  transfer_submitted_at?: string | null;
}

export interface PortalPreviewLink {
  id: string;
  category: string;
  label: string;
  url: string;
  notes: string | null;
}

export interface PortalRevisionItem {
  id: string;
  title: string;
  page_section: string | null;
  description: string;
  reference_url: string | null;
  status: ClientRevisionStatus;
  admin_note: string | null;
  submitted_by_name: string | null;
  created_at: string;
}

export interface PortalAssetRequestItem {
  id: string;
  title: string;
  description: string | null;
  status: ClientAssetStatus;
  client_link: string | null;
  client_notes: string | null;
  submitted_at: string | null;
  created_at: string;
}

export interface PortalPayload {
  project: {
    id: string;
    name: string;
    client_name: string;
    description: string | null;
    accent_color: AccentColor;
    phase: ProjectPhase;
    start_date: string | null;
    target_date: string | null;
    show_payments_in_portal: boolean;
    show_preview_in_portal: boolean;
    portal_preview_url: string | null;
    allow_client_revisions: boolean;
    revision_limit: number;
    discovery_brief: ProjectDiscoveryBrief | null;
    updated_at: string;
  };
  milestones: {
    id: string;
    title: string;
    description: string | null;
    status: MilestoneStatus;
    due_date: string | null;
  }[];
  tasks: {
    id: string;
    milestone_id: string | null;
    title: string;
    status: TaskStatus;
    due_date: string | null;
  }[];
  payments: PortalPaymentItem[];
  preview_links: PortalPreviewLink[];
  revisions: PortalRevisionItem[];
  asset_requests: PortalAssetRequestItem[];
  preview_mode?: "public" | "admin_session";
}

export type PortalLookupResult =
  | { status: 200; body: PortalPayload }
  | { status: 404 | 500 | 503; body: { error: string; code: string } };

export function sanitizeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

export function sanitizeProofUrl(
  url: string | null | undefined
): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (
    /^data:image\/(jpeg|jpg|png|webp);base64,[a-z0-9+/=]+$/i.test(trimmed) &&
    trimmed.length <= 450_000
  ) {
    return trimmed;
  }
  return null;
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

function isMissingProjectFeatureColumnError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  const msg = (err.message ?? "").toLowerCase();
  return (
    err.code === "42703" ||
    msg.includes("show_preview_in_portal") ||
    msg.includes("portal_preview_url") ||
    msg.includes("allow_client_revisions") ||
    msg.includes("revision_limit") ||
    msg.includes("discovery_brief") ||
    msg.includes("schema cache")
  );
}

function isMissingPaymentExtraColumnError(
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
    msg.includes("transfer_proof_url") ||
    msg.includes("transfer_sender_name") ||
    msg.includes("transfer_note") ||
    msg.includes("transfer_submitted_at") ||
    msg.includes("schema cache")
  );
}

function formatPortalResponseBody(
  raw: RpcPortalResponse,
  previewMode: "public" | "admin_session"
): PortalPayload {
  const showPreview = Boolean(raw.project.show_preview_in_portal);
  const showPayments = Boolean(raw.project.show_payments_in_portal);

  return {
    project: {
      id: raw.project.id,
      name: raw.project.name,
      client_name: raw.project.client_name,
      description: raw.project.description,
      accent_color: raw.project.accent_color as AccentColor,
      phase: raw.project.phase as ProjectPhase,
      start_date: raw.project.start_date,
      target_date: raw.project.target_date,
      show_payments_in_portal: showPayments,
      show_preview_in_portal: showPreview,
      portal_preview_url: showPreview
        ? sanitizeUrl(raw.project.portal_preview_url)
        : null,
      allow_client_revisions:
        typeof raw.project.allow_client_revisions === "boolean"
          ? raw.project.allow_client_revisions
          : true,
      revision_limit:
        typeof raw.project.revision_limit === "number"
          ? raw.project.revision_limit
          : 3,
      discovery_brief: sanitizeDiscoveryBrief(raw.project.discovery_brief, {
        includeTeamNotes: false,
      }),
      updated_at: raw.project.updated_at,
    },
    milestones: Array.isArray(raw.milestones)
      ? (raw.milestones as PortalPayload["milestones"])
      : [],
    tasks: Array.isArray(raw.tasks)
      ? (raw.tasks as PortalPayload["tasks"])
      : [],
    payments: showPayments
      ? (raw.payments ?? []).map((item) => ({
          id: item.id,
          label: item.label,
          amount: Number(item.amount),
          currency: item.currency || "IDR",
          status: item.status as PaymentStatus,
          due_date: item.due_date,
          paid_at: item.paid_at ?? null,
          invoice_url: sanitizeUrl(item.invoice_url),
          notes: item.notes ?? null,
          invoice_number: item.invoice_number ?? null,
          line_items: sanitizeLineItems(item.line_items),
          discount_amount: Number(item.discount_amount ?? 0) || 0,
          tax_percent: Number(item.tax_percent ?? 0) || 0,
          payment_instructions: item.payment_instructions ?? null,
          transfer_proof_url: sanitizeProofUrl(item.transfer_proof_url),
          transfer_sender_name: item.transfer_sender_name ?? null,
          transfer_note: item.transfer_note ?? null,
          transfer_submitted_at: item.transfer_submitted_at ?? null,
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
          .filter((item): item is PortalPreviewLink => Boolean(item.url))
      : [],
    revisions: Array.isArray(raw.revisions)
      ? raw.revisions.map((r) => ({
          id: r.id,
          title: r.title,
          page_section: r.page_section ?? null,
          description: r.description,
          reference_url: sanitizeUrl(r.reference_url),
          status: r.status as ClientRevisionStatus,
          admin_note: r.admin_note ?? null,
          submitted_by_name: r.submitted_by_name ?? null,
          created_at: r.created_at,
        }))
      : [],
    asset_requests: Array.isArray(raw.asset_requests)
      ? raw.asset_requests.map((a) => ({
          id: a.id,
          title: a.title,
          description: a.description ?? null,
          status: a.status as ClientAssetStatus,
          client_link: sanitizeUrl(a.client_link),
          client_notes: a.client_notes ?? null,
          submitted_at: a.submitted_at ?? null,
          created_at: a.created_at,
        }))
      : [],
    preview_mode: previewMode,
  };
}

async function fetchProjectRowByToken(
  client: SupabaseClient,
  token: string
): Promise<{
  project: RawProjectRow | null;
  error: { code?: string; message?: string } | null;
}> {
  const fullRes = await client
    .from("projects")
    .select(
      "id, name, client_name, description, accent_color, phase, start_date, target_date, portal_enabled, show_payments_in_portal, show_preview_in_portal, portal_preview_url, allow_client_revisions, revision_limit, discovery_brief, updated_at"
    )
    .eq("portal_token", token)
    .eq("portal_enabled", true)
    .maybeSingle();

  if (fullRes.error && isMissingProjectFeatureColumnError(fullRes.error)) {
    const baseRes = await client
      .from("projects")
      .select(
        "id, name, client_name, description, accent_color, phase, start_date, target_date, portal_enabled, show_payments_in_portal, updated_at"
      )
      .eq("portal_token", token)
      .eq("portal_enabled", true)
      .maybeSingle();

    return {
      error: baseRes.error,
      project: baseRes.data
        ? {
            ...(baseRes.data as RawProjectRow),
            show_preview_in_portal: false,
            portal_preview_url: null,
            allow_client_revisions: true,
            revision_limit: 3,
            discovery_brief: null,
          }
        : null,
    };
  }

  return {
    error: fullRes.error,
    project: fullRes.data as RawProjectRow | null,
  };
}

async function queryPortalWithClient(
  client: SupabaseClient,
  token: string,
  previewMode: "public" | "admin_session"
): Promise<PortalLookupResult> {
  const { project, error: projErr } = await fetchProjectRowByToken(client, token);

  if (projErr) {
    return {
      status: 500,
      body: {
        error: projErr.message || "Gagal memuat data portal dari database.",
        code: "DB_ERROR",
      },
    };
  }

  if (!project) {
    return {
      status: 404,
      body: {
        error: "Portal tidak ditemukan atau sedang dinonaktifkan.",
        code: "NOT_FOUND",
      },
    };
  }

  const showPreview = Boolean(project.show_preview_in_portal);

  const [
    milestonesRes,
    tasksRes,
    paymentsRes,
    previewLinksRes,
    revisionsRes,
    assetsRes,
  ] = await Promise.all([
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
          "id, label, amount, currency, status, due_date, paid_at, invoice_url, notes, invoice_number, line_items, discount_amount, tax_percent, payment_instructions, transfer_proof_url, transfer_sender_name, transfer_note, transfer_submitted_at"
        )
        .eq("project_id", project.id)
        .order("created_at");

      if (fullPayRes.error && isMissingPaymentExtraColumnError(fullPayRes.error)) {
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
    (async (): Promise<RawRevisionRow[]> => {
      const res = await client
        .from("client_revisions")
        .select(
          "id, title, page_section, description, reference_url, status, admin_note, submitted_by_name, created_at"
        )
        .eq("project_id", project.id)
        .order("created_at", { ascending: false });
      return res.error ? [] : ((res.data ?? []) as RawRevisionRow[]);
    })(),
    (async (): Promise<RawAssetRequestRow[]> => {
      const res = await client
        .from("client_asset_requests")
        .select(
          "id, title, description, status, client_link, client_notes, submitted_at, created_at"
        )
        .eq("project_id", project.id)
        .order("created_at", { ascending: true });
      return res.error ? [] : ((res.data ?? []) as RawAssetRequestRow[]);
    })(),
  ]);

  return {
    status: 200,
    body: formatPortalResponseBody(
      {
        project,
        milestones: milestonesRes.data ?? [],
        tasks: tasksRes.data ?? [],
        payments: (paymentsRes.data ?? []) as RawPaymentRow[],
        preview_links: (previewLinksRes.data ?? []) as RawPreviewLinkRow[],
        revisions: revisionsRes,
        asset_requests: assetsRes,
      },
      previewMode
    ),
  };
}

export async function getPortalPayloadByToken(
  token: string
): Promise<PortalLookupResult> {
  // Tier 1: Server service role client (bypass RLS untuk publik)
  const admin = createPortalAdminClient();
  if (admin) {
    return queryPortalWithClient(admin, token, "public");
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
        return {
          status: 404,
          body: {
            error: "Portal tidak ditemukan atau sedang dinonaktifkan.",
            code: "NOT_FOUND",
          },
        };
      }
      return {
        status: 200,
        body: formatPortalResponseBody(rpcData as RpcPortalResponse, "public"),
      };
    }
  }

  // Tier 3: Sesi admin terautentikasi
  const serverClient = await createServerSupabaseClient();
  if (serverClient) {
    const { data: authData } = await serverClient.auth.getUser();
    if (authData?.user) {
      return queryPortalWithClient(serverClient, token, "admin_session");
    }
  }

  return {
    status: 503,
    body: {
      error:
        "Akses publik portal memerlukan migrasi SQL get_public_client_portal atau SUPABASE_SERVICE_ROLE_KEY di server.",
      code: "PORTAL_PUBLIC_CONFIG_REQUIRED",
    },
  };
}

export async function resolvePortalWriteContext(token: string): Promise<
  | { ok: true; client: SupabaseClient; project: RawProjectRow }
  | {
      ok: false;
      status: 404 | 500 | 503;
      error: string;
      code: string;
    }
> {
  let writeClient: SupabaseClient | null = createPortalAdminClient();
  if (!writeClient) {
    const serverClient = await createServerSupabaseClient();
    if (serverClient) {
      const { data: authData } = await serverClient.auth.getUser();
      if (authData?.user) {
        writeClient = serverClient;
      }
    }
  }

  if (!writeClient) {
    return {
      ok: false,
      status: 503,
      error:
        "Fitur kirim interaksi dari portal memerlukan SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY di server.",
      code: "PORTAL_WRITE_UNCONFIGURED",
    };
  }

  const { project, error } = await fetchProjectRowByToken(writeClient, token);
  if (error) {
    return {
      ok: false,
      status: 500,
      error: error.message || "Gagal memverifikasi portal.",
      code: "DB_ERROR",
    };
  }

  if (!project) {
    return {
      ok: false,
      status: 404,
      error: "Portal tidak aktif atau tidak ditemukan.",
      code: "NOT_FOUND",
    };
  }

  return { ok: true, client: writeClient, project };
}
