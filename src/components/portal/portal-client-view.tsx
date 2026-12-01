"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  Lock,
  Monitor,
  RotateCw,
  ShieldCheck,
  Smartphone,
  Tablet,
} from "lucide-react";
import { useWorkspace } from "@/context/workspace-context";
import { AdaptiveSheet } from "@/components/ui/adaptive-sheet";
import {
  calculateInvoiceTotals,
  InvoiceDocument,
} from "@/components/invoice/invoice-document";
import {
  SpringButton,
  SpringProgressBar,
  SurfaceCard,
} from "@/components/ui/motion-primitives";
import type { PortalPayload } from "@/lib/portal-data";
import {
  ACCENT_DOT_MAP,
  LINK_CATEGORY_MAP,
  PAYMENT_STATUS_MAP,
  PHASE_MAP,
  TASK_STATUS_LIST,
  type InvoiceLineItem,
  type LinkCategory,
  type ProjectPhase,
} from "@/types/zevora";
import {
  calculateProjectProgress,
  cn,
  formatCurrency,
  formatShortDate,
} from "@/lib/utils";

const LOCAL_PORTAL_PREVIEW_FALLBACK_KEY = "zevora-portal-preview-fallback-v1";
const LOCAL_INVOICE_DETAILS_FALLBACK_KEY = "zevora-invoice-details-v1";

const WEBSITE_STAGE_ORDER: Exclude<ProjectPhase, "paused">[] = [
  "discovery",
  "design",
  "development",
  "qa",
  "handover",
  "completed",
];

type PreviewViewport = "desktop" | "tablet" | "mobile";
type TaskFilter = "all" | "client_review" | "active" | "done";

export interface RemotePortalError {
  status: number;
  code?: string;
  message: string;
}

function sanitizeHttpUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

function readLocalPreviewFallbackForProject(projectId: string): {
  show_preview_in_portal: boolean;
  portal_preview_url: string | null;
} | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_PORTAL_PREVIEW_FALLBACK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<
      string,
      { show_preview_in_portal?: boolean; portal_preview_url?: string | null }
    >;
    const entry = parsed?.[projectId];
    if (!entry) return null;
    return {
      show_preview_in_portal: Boolean(entry.show_preview_in_portal),
      portal_preview_url: sanitizeHttpUrl(entry.portal_preview_url),
    };
  } catch {
    return null;
  }
}

function readLocalInvoiceFallbackMap(): Record<
  string,
  {
    invoice_number?: string | null;
    line_items?: InvoiceLineItem[];
    discount_amount?: number;
    tax_percent?: number;
    payment_instructions?: string | null;
  }
> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_INVOICE_DETAILS_FALLBACK_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function PortalClientView({
  token,
  serverConfigured,
  initialData,
  initialError,
}: {
  token: string;
  serverConfigured: boolean;
  initialData: PortalPayload | null;
  initialError: RemotePortalError | null;
}) {
  const { mode, projects, milestones, tasks, links, payments } = useWorkspace();

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  // Gabungkan fallback localStorage khusus perangkat admin setelah mount
  // (tanpa memicu SSR hydration mismatch ataupun layar loading ulang)
  const serverMergedData = useMemo<PortalPayload | null>(() => {
    if (!initialData) return null;
    if (!mounted) return initialData;

    const fallbackPreview = !initialData.project.show_preview_in_portal
      ? readLocalPreviewFallbackForProject(initialData.project.id)
      : null;
    const invoiceFallbackMap = readLocalInvoiceFallbackMap();

    const mergedPayments = (initialData.payments ?? []).map((pay) => {
      const fb = invoiceFallbackMap[pay.id];
      const hasRemoteItems =
        Array.isArray(pay.line_items) && pay.line_items.length > 0;
      return {
        ...pay,
        invoice_number: pay.invoice_number ?? fb?.invoice_number ?? null,
        line_items: hasRemoteItems ? pay.line_items : (fb?.line_items ?? []),
        discount_amount:
          pay.discount_amount && pay.discount_amount > 0
            ? pay.discount_amount
            : (fb?.discount_amount ?? 0),
        tax_percent:
          pay.tax_percent && pay.tax_percent > 0
            ? pay.tax_percent
            : (fb?.tax_percent ?? 0),
        payment_instructions:
          pay.payment_instructions ?? fb?.payment_instructions ?? null,
      };
    });

    if (fallbackPreview && fallbackPreview.show_preview_in_portal) {
      return {
        ...initialData,
        payments: mergedPayments,
        project: {
          ...initialData.project,
          show_preview_in_portal: true,
          portal_preview_url:
            initialData.project.portal_preview_url ??
            fallbackPreview.portal_preview_url,
        },
      };
    }

    return {
      ...initialData,
      payments: mergedPayments,
    };
  }, [initialData, mounted]);

  const localData: PortalPayload | null = useMemo(() => {
    if (serverConfigured || mode !== "local" || !token) return null;
    const proj = projects.find(
      (p) => p.portal_token === token && p.portal_enabled
    );
    if (!proj) return null;

    const showPreview = Boolean(proj.show_preview_in_portal);

    return {
      project: {
        id: proj.id,
        name: proj.name,
        client_name: proj.client_name,
        description: proj.description,
        accent_color: proj.accent_color,
        phase: proj.phase,
        start_date: proj.start_date,
        target_date: proj.target_date,
        show_payments_in_portal: proj.show_payments_in_portal,
        show_preview_in_portal: showPreview,
        portal_preview_url: showPreview
          ? sanitizeHttpUrl(proj.portal_preview_url)
          : null,
        updated_at: proj.updated_at,
      },
      milestones: milestones
        .filter((m) => m.project_id === proj.id)
        .map((m) => ({
          id: m.id,
          title: m.title,
          description: m.description,
          status: m.status,
          due_date: m.due_date,
        })),
      tasks: tasks
        .filter((t) => t.project_id === proj.id && t.is_client_visible)
        .map((t) => ({
          id: t.id,
          milestone_id: t.milestone_id,
          title: t.title,
          status: t.status,
          due_date: t.due_date,
        })),
      payments: proj.show_payments_in_portal
        ? payments
            .filter((pay) => pay.project_id === proj.id)
            .map((pay) => ({
              id: pay.id,
              label: pay.label,
              amount: pay.amount,
              currency: pay.currency,
              status: pay.status,
              due_date: pay.due_date,
              paid_at: pay.paid_at,
              invoice_url: sanitizeHttpUrl(pay.invoice_url),
              notes: pay.notes,
              invoice_number: pay.invoice_number ?? null,
              line_items: Array.isArray(pay.line_items) ? pay.line_items : [],
              discount_amount: pay.discount_amount ?? 0,
              tax_percent: pay.tax_percent ?? 0,
              payment_instructions: pay.payment_instructions ?? null,
            }))
        : [],
      preview_links: showPreview
        ? links
            .filter(
              (l) =>
                l.project_id === proj.id &&
                (l.category === "staging" || l.category === "production")
            )
            .map((l) => ({
              id: l.id,
              category: l.category,
              label: l.label,
              url: sanitizeHttpUrl(l.url) ?? "",
              notes: l.notes,
            }))
            .filter((l) => Boolean(l.url))
        : [],
      preview_mode: "public",
    };
  }, [
    serverConfigured,
    mode,
    token,
    projects,
    milestones,
    tasks,
    links,
    payments,
  ]);

  const data = serverConfigured ? serverMergedData : localData;
  const remoteError = serverConfigured ? initialError : null;

  return (
    <div className="min-h-dvh bg-[#F5F5F7] text-zinc-950 px-4 py-6 sm:py-10">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Top Light Vibrancy Header (Tanpa Pengubah Tema) */}
        <header className="print:hidden flex items-center justify-between gap-3 px-5 py-3 rounded-xl backdrop-blur-xl saturate-150 bg-white/85 border border-black/5 shadow-sm">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-zinc-950 text-white inline-flex items-center justify-center text-xs font-bold">
              Z
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-base font-bold tracking-[-0.03em] text-zinc-950">
                Zevora
              </span>
              <span className="text-xs text-zinc-600">
                Client Progress Portal
              </span>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/[0.04] text-[11px] font-medium text-zinc-600">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" strokeWidth={1.75} aria-hidden="true" />
            Portal Resmi Read-Only
          </span>
        </header>

        <main>
          {remoteError && remoteError.status !== 404 ? (
            <SurfaceCard className="p-8 sm:p-10 text-center space-y-3 bg-white border-black/5">
              <div className="w-12 h-12 mx-auto rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
                <AlertTriangle
                  className="w-5 h-5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </div>
              <h1 className="text-xl font-bold tracking-[-0.02em] text-zinc-950">
                Konfigurasi Akses Publik Portal Diperlukan
              </h1>
              <p className="text-sm text-zinc-600 max-w-lg mx-auto">
                {remoteError.message}
              </p>
            </SurfaceCard>
          ) : !data ? (
            <SurfaceCard className="p-10 text-center space-y-3 bg-white border-black/5">
              <div className="w-12 h-12 mx-auto rounded-lg bg-black/[0.04] flex items-center justify-center text-zinc-600">
                <Lock className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <h1 className="text-xl font-bold tracking-[-0.02em] text-zinc-950">
                Portal Tidak Aktif atau Tidak Ditemukan
              </h1>
              <p className="text-sm text-zinc-600 max-w-md mx-auto">
                Tautan portal progres ini belum diaktifkan atau sudah diperbarui
                oleh tim Zevora. Silakan hubungi tim Zevora untuk mendapatkan
                tautan terbaru.
              </p>
            </SurfaceCard>
          ) : (
            <PortalContent data={data} />
          )}
        </main>

        <footer className="print:hidden text-center text-xs text-zinc-500 pt-4">
          Halaman status read-only dikelola oleh tim Zevora.
        </footer>
      </div>
    </div>
  );
}

function PortalContent({ data }: { data: PortalPayload }) {
  const [taskFilter, setTaskFilter] = useState<TaskFilter>("all");
  const [viewport, setViewport] = useState<PreviewViewport>("desktop");
  const [iframeKey, setIframeKey] = useState(0);
  const [invoiceSheetOpen, setInvoiceSheetOpen] = useState(false);
  const [focusedPaymentId, setFocusedPaymentId] = useState<string | null>(null);

  const doneTasks = data.tasks.filter((t) => t.status === "done").length;
  const reviewTasks = data.tasks.filter(
    (t) => t.status === "client_review"
  ).length;
  const activeTasks = data.tasks.filter(
    (t) => t.status === "todo" || t.status === "in_progress"
  ).length;
  const backlogTasks = data.tasks.filter((t) => t.status === "backlog").length;

  const completedMilestones = data.milestones.filter(
    (m) => m.status === "completed"
  ).length;

  const progressInfo = calculateProjectProgress(
    data.project.phase,
    data.tasks,
    data.milestones
  );
  const progressPct = progressInfo.pct;

  const progressBasisLabel =
    progressInfo.basis === "tasks"
      ? `${doneTasks} dari ${data.tasks.length} deliverable selesai`
      : progressInfo.basis === "milestones"
        ? `${completedMilestones} dari ${data.milestones.length} milestone selesai`
        : `Status fase: ${PHASE_MAP[data.project.phase].label}`;

  const currentStageIdx =
    data.project.phase === "paused"
      ? -1
      : WEBSITE_STAGE_ORDER.indexOf(data.project.phase);

  const previewOptions = useMemo(() => {
    if (!data.project.show_preview_in_portal) return [];
    const list: { id: string; label: string; url: string }[] = [];
    const seen = new Set<string>();

    const primaryUrl = sanitizeHttpUrl(data.project.portal_preview_url);
    if (primaryUrl) {
      seen.add(primaryUrl);
      list.push({
        id: "primary-preview",
        label: "Preview Utama",
        url: primaryUrl,
      });
    }

    for (const link of data.preview_links) {
      const clean = sanitizeHttpUrl(link.url);
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        const catLabel =
          LINK_CATEGORY_MAP[link.category as LinkCategory] || link.category;
        list.push({
          id: link.id,
          label: `${catLabel}: ${link.label}`,
          url: clean,
        });
      }
    }

    return list;
  }, [
    data.project.show_preview_in_portal,
    data.project.portal_preview_url,
    data.preview_links,
  ]);

  const [selectedPreviewUrl, setSelectedPreviewUrl] = useState<string>("");

  useEffect(() => {
    setSelectedPreviewUrl((prev) => {
      if (prev && previewOptions.some((o) => o.url === prev)) return prev;
      return previewOptions[0]?.url ?? "";
    });
  }, [previewOptions]);

  const activePreviewUrl = selectedPreviewUrl || previewOptions[0]?.url || "";

  const filteredTasks = useMemo(() => {
    if (taskFilter === "all") return data.tasks;
    if (taskFilter === "client_review") {
      return data.tasks.filter((t) => t.status === "client_review");
    }
    if (taskFilter === "active") {
      return data.tasks.filter(
        (t) => t.status === "todo" || t.status === "in_progress"
      );
    }
    return data.tasks.filter((t) => t.status === "done");
  }, [data.tasks, taskFilter]);

  const primaryCurrency = data.payments[0]?.currency || "IDR";
  const totalContract = data.payments.reduce((sum, p) => sum + p.amount, 0);
  const totalPaid = data.payments
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + p.amount, 0);
  const totalInvoiced = data.payments
    .filter((p) => p.status === "invoiced")
    .reduce((sum, p) => sum + p.amount, 0);
  const totalUnpaid = data.payments
    .filter((p) => p.status === "unpaid")
    .reduce((sum, p) => sum + p.amount, 0);
  const totalRemaining = Math.max(0, totalContract - totalPaid);
  const paidPct =
    totalContract > 0 ? Math.round((totalPaid / totalContract) * 100) : 0;

  const focusedPayment = useMemo(
    () => data.payments.find((p) => p.id === focusedPaymentId) ?? null,
    [data.payments, focusedPaymentId]
  );

  return (
    <div className="space-y-5">
      {data.preview_mode === "admin_session" && (
        <div className="print:hidden px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200/80 text-xs text-amber-800 flex items-center gap-2">
          <AlertTriangle
            className="w-4 h-4 shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>
            Mode Pratinjau Admin: agar link ini dapat dibuka client tanpa login,
            jalankan migrasi SQL portal terbaru atau pasang{" "}
            <code className="font-semibold">SUPABASE_SERVICE_ROLE_KEY</code> di
            server.
          </span>
        </div>
      )}

      {/* 1. Ringkasan & Tahap Pembangunan Website */}
      <SurfaceCard className="p-6 sm:p-7 space-y-5 bg-white border-black/5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "w-2.5 h-2.5 rounded-full",
                  ACCENT_DOT_MAP[data.project.accent_color]
                )}
                aria-hidden="true"
              />
              <span className="text-xs font-semibold text-zinc-600">
                {data.project.client_name}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-zinc-950">
              {data.project.name}
            </h1>
            {data.project.description && (
              <p className="text-sm text-zinc-600 max-w-2xl">
                {data.project.description}
              </p>
            )}
          </div>

          <span
            className={cn(
              "px-3 py-1 rounded-md text-xs font-semibold self-start shrink-0",
              PHASE_MAP[data.project.phase].badgeClass
            )}
          >
            Fase: {PHASE_MAP[data.project.phase].label}
          </span>
        </div>

        {/* 6-Step Website Phase Stepper */}
        <div className="pt-3 border-t border-black/5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-xs font-semibold text-zinc-700">
              Tahap Pembangunan Website
            </p>
            {data.project.phase === "paused" && (
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-800">
                Proyek Sedang Dijeda Sementara
              </span>
            )}
          </div>
          <ol className="grid grid-cols-2 sm:grid-cols-6 gap-2">
            {WEBSITE_STAGE_ORDER.map((stageKey, idx) => {
              const isCompleted =
                currentStageIdx > idx ||
                (data.project.phase === "completed" &&
                  stageKey === "completed");
              const isCurrent =
                currentStageIdx === idx && data.project.phase !== "completed";

              return (
                <li
                  key={stageKey}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium",
                    isCompleted
                      ? "bg-emerald-50/70 border-emerald-200/80 text-emerald-800"
                      : isCurrent
                        ? "bg-[#0071E3]/10 border-[#0071E3]/30 text-[#0071E3]"
                        : "bg-black/[0.02] border-black/5 text-zinc-500"
                  )}
                >
                  <span
                    className={cn(
                      "w-5 h-5 rounded-full inline-flex items-center justify-center text-[10px] font-bold shrink-0",
                      isCompleted
                        ? "bg-emerald-600 text-white"
                        : isCurrent
                          ? "bg-[#0071E3] text-white"
                          : "bg-black/[0.06] text-zinc-600"
                    )}
                  >
                    {isCompleted ? (
                      <Check
                        className="w-3 h-3"
                        strokeWidth={2.5}
                        aria-hidden="true"
                      />
                    ) : (
                      idx + 1
                    )}
                  </span>
                  <span className="truncate">{PHASE_MAP[stageKey].label}</span>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Progress Bar & Status Breakdown */}
        <div className="space-y-3 pt-3 border-t border-black/5">
          <div className="flex items-center justify-between text-sm tabular-nums">
            <span className="text-zinc-600">
              Progres pekerjaan ({progressBasisLabel})
            </span>
            <span className="font-bold text-zinc-950">{progressPct}%</span>
          </div>
          <SpringProgressBar
            value={progressPct}
            tone={progressPct === 100 ? "emerald" : "blue"}
            label={`Progres ${data.project.name}`}
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            <div className="px-3 py-2.5 rounded-lg bg-emerald-50/60 border border-emerald-200/50">
              <p className="text-[11px] font-medium text-emerald-700">
                Selesai
              </p>
              <p className="text-base font-bold tabular-nums text-emerald-800">
                {doneTasks}
              </p>
            </div>
            <div className="px-3 py-2.5 rounded-lg bg-amber-50/70 border border-amber-200/50">
              <p className="text-[11px] font-medium text-amber-700">
                Review Client
              </p>
              <p className="text-base font-bold tabular-nums text-amber-800">
                {reviewTasks}
              </p>
            </div>
            <div className="px-3 py-2.5 rounded-lg bg-blue-50/70 border border-blue-200/50">
              <p className="text-[11px] font-medium text-blue-700">
                Dikerjakan
              </p>
              <p className="text-base font-bold tabular-nums text-blue-800">
                {activeTasks}
              </p>
            </div>
            <div className="px-3 py-2.5 rounded-lg bg-black/[0.03] border border-black/5">
              <p className="text-[11px] font-medium text-zinc-600">Antrean</p>
              <p className="text-base font-bold tabular-nums text-zinc-900">
                {backlogTasks}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 pt-1">
            <span>
              {data.project.start_date
                ? `Mulai: ${formatShortDate(data.project.start_date)}`
                : "Jadwal dimulai sesuai kesepakatan"}
            </span>
            <span>
              Target penyelesaian: {formatShortDate(data.project.target_date)}
            </span>
          </div>
        </div>
      </SurfaceCard>

      {/* 2. Pratinjau Website (Hanya tampil dengan persetujuan Admin) */}
      {data.project.show_preview_in_portal && activePreviewUrl && (
        <SurfaceCard className="p-6 space-y-4 bg-white border-black/5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <Globe
                  className="w-4 h-4 text-[#0071E3] shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <h2 className="text-base font-semibold text-zinc-950">
                  Pratinjau Website
                </h2>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700">
                  Disetujui Admin
                </span>
              </div>
              <p className="text-xs text-zinc-600 truncate">
                {activePreviewUrl}
              </p>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap shrink-0">
              <div
                className="inline-flex items-center p-1 rounded-lg bg-black/[0.04] border border-black/5"
                role="group"
                aria-label="Ukuran tampilan preview"
              >
                <button
                  type="button"
                  onClick={() => setViewport("desktop")}
                  aria-label="Tampilan Desktop"
                  title="Tampilan Desktop"
                  className={cn(
                    "p-1.5 rounded-md transition-colors",
                    viewport === "desktop"
                      ? "bg-white text-zinc-950 shadow-sm"
                      : "text-zinc-500 hover:text-zinc-900"
                  )}
                >
                  <Monitor className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() => setViewport("tablet")}
                  aria-label="Tampilan Tablet"
                  title="Tampilan Tablet"
                  className={cn(
                    "p-1.5 rounded-md transition-colors",
                    viewport === "tablet"
                      ? "bg-white text-zinc-950 shadow-sm"
                      : "text-zinc-500 hover:text-zinc-900"
                  )}
                >
                  <Tablet className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() => setViewport("mobile")}
                  aria-label="Tampilan Mobile"
                  title="Tampilan Mobile"
                  className={cn(
                    "p-1.5 rounded-md transition-colors",
                    viewport === "mobile"
                      ? "bg-white text-zinc-950 shadow-sm"
                      : "text-zinc-500 hover:text-zinc-900"
                  )}
                >
                  <Smartphone className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>

              <SpringButton
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setIframeKey((k) => k + 1)}
              >
                <RotateCw
                  className="w-3.5 h-3.5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                Muat Ulang
              </SpringButton>

              <a
                href={activePreviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[36px] px-3 rounded-lg bg-[#0071E3] hover:bg-[#0062C4] text-white text-xs font-medium inline-flex items-center gap-1.5"
              >
                Buka di Tab Baru
                <ExternalLink
                  className="w-3.5 h-3.5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </a>
            </div>
          </div>

          {previewOptions.length > 1 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {previewOptions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    setSelectedPreviewUrl(option.url);
                    setIframeKey((k) => k + 1);
                  }}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-xs font-medium border transition-colors",
                    activePreviewUrl === option.url
                      ? "bg-[#0071E3]/10 border-[#0071E3]/30 text-[#0071E3]"
                      : "bg-black/[0.025] border-black/5 text-zinc-700"
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}

          <div className="flex justify-center rounded-xl bg-black/[0.03] border border-black/10 p-2 sm:p-3 overflow-x-auto">
            <div
              className={cn(
                "w-full rounded-lg overflow-hidden border border-black/10 bg-white shadow-sm transition-all duration-200",
                viewport === "tablet" && "max-w-[768px]",
                viewport === "mobile" && "max-w-[390px]"
              )}
            >
              <div className="flex items-center justify-between gap-2 px-3 py-2 bg-zinc-100/90 border-b border-black/5">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="w-2.5 h-2.5 rounded-full bg-zinc-300" />
                  <span className="w-2.5 h-2.5 rounded-full bg-zinc-300" />
                  <span className="w-2.5 h-2.5 rounded-full bg-zinc-300" />
                </div>
                <span className="text-[11px] text-zinc-500 truncate max-w-[75%]">
                  {activePreviewUrl}
                </span>
                <span className="w-8" aria-hidden="true" />
              </div>
              <iframe
                key={`${activePreviewUrl}-${iframeKey}`}
                src={activePreviewUrl}
                title={`Pratinjau Website ${data.project.name}`}
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                referrerPolicy="no-referrer"
                loading="lazy"
                className="w-full h-[460px] sm:h-[540px] bg-white"
              />
            </div>
          </div>

          <p className="text-[11px] text-zinc-500">
            Catatan: Jika situs tujuan membatasi tampilan embed (X-Frame-Options
            / CSP), klik tombol{" "}
            <strong className="font-semibold text-zinc-700">
              Buka di Tab Baru
            </strong>{" "}
            di atas untuk meninjau website secara langsung.
          </p>
        </SurfaceCard>
      )}

      {/* 3. Invoice & Ringkasan Pembayaran (Tampil jika diizinkan oleh Admin) */}
      {data.project.show_payments_in_portal && (
        <SurfaceCard className="p-6 space-y-5 bg-white border-black/5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-zinc-950">
                Invoice & Ringkasan Pembayaran
              </h2>
              <p className="text-xs text-zinc-600">
                Rincian total biaya, pembayaran yang sudah diterima, dan sisa
                kekurangan termin.
              </p>
            </div>
            {data.payments.length > 0 && (
              <SpringButton
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setFocusedPaymentId(null);
                  setInvoiceSheetOpen(true);
                }}
              >
                <FileText
                  className="w-3.5 h-3.5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                Lihat Ringkasan Invoice
              </SpringButton>
            )}
          </div>

          {data.payments.length === 0 ? (
            <p className="text-sm text-zinc-600">
              Belum ada rincian termin atau invoice yang diterbitkan untuk
              proyek ini.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-lg bg-black/[0.025] border border-black/5 space-y-1">
                  <p className="text-xs font-medium text-zinc-600">
                    Total Nilai Proyek
                  </p>
                  <p className="text-lg font-bold tabular-nums text-zinc-950">
                    {formatCurrency(totalContract, primaryCurrency)}
                  </p>
                </div>

                <div className="p-4 rounded-lg bg-emerald-50/70 border border-emerald-200/70 space-y-1">
                  <p className="text-xs font-medium text-emerald-700">
                    Sudah Dibayar
                  </p>
                  <p className="text-lg font-bold tabular-nums text-emerald-800">
                    {formatCurrency(totalPaid, primaryCurrency)}
                  </p>
                </div>

                <div
                  className={cn(
                    "p-4 rounded-lg border space-y-1",
                    totalRemaining > 0
                      ? "bg-amber-50/80 border-amber-200/80"
                      : "bg-emerald-50/70 border-emerald-200/70"
                  )}
                >
                  <p
                    className={cn(
                      "text-xs font-medium",
                      totalRemaining > 0
                        ? "text-amber-800"
                        : "text-emerald-700"
                    )}
                  >
                    Sisa / Kekurangan Pembayaran
                  </p>
                  <p
                    className={cn(
                      "text-lg font-bold tabular-nums",
                      totalRemaining > 0
                        ? "text-amber-900"
                        : "text-emerald-800"
                    )}
                  >
                    {totalRemaining > 0
                      ? formatCurrency(totalRemaining, primaryCurrency)
                      : "Lunas"}
                  </p>
                  {totalRemaining > 0 && (
                    <p className="text-[11px] text-amber-800/80 tabular-nums">
                      Menunggu transfer:{" "}
                      {formatCurrency(totalInvoiced, primaryCurrency)} · Belum
                      ditagih: {formatCurrency(totalUnpaid, primaryCurrency)}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs tabular-nums text-zinc-600">
                  <span>Progres pelunasan pembayaran</span>
                  <span className="font-semibold text-zinc-950">
                    {paidPct}% terbayar
                  </span>
                </div>
                <SpringProgressBar
                  value={paidPct}
                  tone={paidPct === 100 ? "emerald" : "amber"}
                  label="Progres pelunasan pembayaran"
                />
              </div>

              <ul className="divide-y divide-black/5">
                {data.payments.map((pay) => {
                  const hasBreakdown =
                    Array.isArray(pay.line_items) && pay.line_items.length > 0;
                  const payTotals = calculateInvoiceTotals(pay);

                  return (
                    <li
                      key={pay.id}
                      className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                    >
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {pay.invoice_number && (
                            <span className="px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold bg-black/[0.05] text-zinc-700">
                              {pay.invoice_number}
                            </span>
                          )}
                          <p className="text-sm font-semibold text-zinc-950">
                            {pay.label}
                          </p>
                          <span
                            className={cn(
                              "inline-block px-2.5 py-0.5 rounded-md text-[11px] font-medium",
                              PAYMENT_STATUS_MAP[pay.status].badgeClass
                            )}
                          >
                            {PAYMENT_STATUS_MAP[pay.status].label}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-500">
                          Jatuh tempo: {formatShortDate(pay.due_date)}
                          {pay.status === "paid" && pay.paid_at
                            ? ` · Lunas: ${formatShortDate(pay.paid_at)}`
                            : ""}
                        </p>

                        {hasBreakdown && (
                          <ul className="mt-1.5 p-2.5 rounded-lg bg-black/[0.025] border border-black/5 space-y-1 text-xs">
                            {payTotals.items.map((item) => (
                              <li
                                key={item.id}
                                className="flex items-center justify-between gap-3 text-zinc-700"
                              >
                                <span className="truncate">
                                  {item.description}{" "}
                                  <span className="text-zinc-500 tabular-nums">
                                    ({item.quantity}x{" "}
                                    {formatCurrency(
                                      item.unit_price,
                                      pay.currency
                                    )}
                                    )
                                  </span>
                                </span>
                                <span className="font-semibold tabular-nums text-zinc-900 shrink-0">
                                  {formatCurrency(
                                    item.quantity * item.unit_price,
                                    pay.currency
                                  )}
                                </span>
                              </li>
                            ))}
                            {(payTotals.discount > 0 ||
                              payTotals.taxPercent > 0) && (
                              <li className="pt-1 border-t border-black/5 flex items-center justify-end gap-3 text-[11px] text-zinc-500 tabular-nums">
                                {payTotals.discount > 0 && (
                                  <span className="text-emerald-700">
                                    Diskon:{" "}
                                    -
                                    {formatCurrency(
                                      payTotals.discount,
                                      pay.currency
                                    )}
                                  </span>
                                )}
                                {payTotals.taxPercent > 0 && (
                                  <span>
                                    PPN {payTotals.taxPercent}%:{" "}
                                    {formatCurrency(
                                      payTotals.taxAmount,
                                      pay.currency
                                    )}
                                  </span>
                                )}
                              </li>
                            )}
                          </ul>
                        )}

                        {pay.notes && (
                          <p className="text-xs text-zinc-600">{pay.notes}</p>
                        )}
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <p className="text-base font-bold tabular-nums text-zinc-950">
                          {formatCurrency(pay.amount, pay.currency)}
                        </p>
                        <div className="flex items-center gap-2 flex-wrap">
                          {pay.invoice_url &&
                            sanitizeHttpUrl(pay.invoice_url) && (
                              <a
                                href={pay.invoice_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#0071E3]/10 text-[#0071E3] hover:bg-[#0071E3]/15 inline-flex items-center gap-1"
                              >
                                Buka Invoice
                                <ExternalLink
                                  className="w-3 h-3"
                                  strokeWidth={1.75}
                                />
                              </a>
                            )}
                          <button
                            type="button"
                            onClick={() => {
                              setFocusedPaymentId(pay.id);
                              setInvoiceSheetOpen(true);
                            }}
                            className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-black/[0.04] hover:bg-black/[0.08] text-zinc-700 inline-flex items-center gap-1"
                          >
                            <FileText className="w-3 h-3" strokeWidth={1.75} />
                            Detail Invoice
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </SurfaceCard>
      )}

      {/* 4. Tahapan & Milestone */}
      <SurfaceCard className="p-6 space-y-4 bg-white border-black/5">
        <h2 className="text-base font-semibold text-zinc-950">
          Tahapan & Milestone
        </h2>

        {data.milestones.length === 0 ? (
          <p className="text-sm text-zinc-600">
            Milestone sedang disusun oleh tim Zevora.
          </p>
        ) : (
          <ul className="space-y-3">
            {data.milestones.map((ms) => {
              const label =
                ms.status === "completed"
                  ? "Selesai"
                  : ms.status === "active"
                    ? "Sedang Berjalan"
                    : "Akan Datang";

              const linkedTasks = data.tasks.filter(
                (t) => t.milestone_id === ms.id
              );
              const linkedDone = linkedTasks.filter(
                (t) => t.status === "done"
              ).length;
              const linkedPct =
                linkedTasks.length > 0
                  ? Math.round((linkedDone / linkedTasks.length) * 100)
                  : null;

              return (
                <li
                  key={ms.id}
                  className="p-4 rounded-lg bg-black/[0.025] border border-black/5 space-y-2.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="flex items-start gap-3">
                      {ms.status === "completed" ? (
                        <CheckCircle2
                          className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      ) : (
                        <Clock
                          className="w-5 h-5 text-zinc-500 shrink-0 mt-0.5"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      )}
                      <div className="space-y-1">
                        <h3 className="text-sm font-semibold text-zinc-950">
                          {ms.title}
                        </h3>
                        {ms.description && (
                          <p className="text-xs text-zinc-600">
                            {ms.description}
                          </p>
                        )}
                        <p className="text-xs text-zinc-500">
                          Target: {formatShortDate(ms.due_date)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "px-2.5 py-0.5 rounded-md text-xs font-medium self-start shrink-0",
                        ms.status === "completed"
                          ? "bg-emerald-50 text-emerald-800"
                          : ms.status === "active"
                            ? "bg-blue-50 text-blue-700"
                            : "bg-zinc-100 text-zinc-700"
                      )}
                    >
                      {label}
                    </span>
                  </div>

                  {linkedPct !== null && (
                    <div className="pl-8 space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-zinc-500 tabular-nums">
                        <span>
                          {linkedDone} dari {linkedTasks.length} deliverable
                          selesai
                        </span>
                        <span className="font-semibold text-zinc-700">
                          {linkedPct}%
                        </span>
                      </div>
                      <SpringProgressBar
                        value={linkedPct}
                        tone={linkedPct === 100 ? "emerald" : "blue"}
                        label={`Progres milestone ${ms.title}`}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </SurfaceCard>

      {/* 5. Daftar Deliverable */}
      <SurfaceCard className="p-6 space-y-4 bg-white border-black/5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-zinc-950">
            Status Pengerjaan Website
          </h2>
          {data.tasks.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                [
                  { id: "all", label: `Semua (${data.tasks.length})` },
                  {
                    id: "client_review",
                    label: `Review Client (${reviewTasks})`,
                  },
                  { id: "active", label: `Dikerjakan (${activeTasks})` },
                  { id: "done", label: `Selesai (${doneTasks})` },
                ] as { id: TaskFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTaskFilter(tab.id)}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-xs font-medium transition-colors",
                    taskFilter === tab.id
                      ? "bg-zinc-950 text-white"
                      : "bg-black/[0.04] text-zinc-600 hover:bg-black/[0.08]"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {data.tasks.length === 0 ? (
          <p className="text-sm text-zinc-600">
            Belum ada item pengerjaan yang ditampilkan di portal ini.
          </p>
        ) : filteredTasks.length === 0 ? (
          <p className="text-sm text-zinc-600">
            Tidak ada deliverable pada filter ini.
          </p>
        ) : (
          <ul className="divide-y divide-black/5">
            {filteredTasks.map((task) => {
              const statusMeta = TASK_STATUS_LIST.find(
                (s) => s.value === task.status
              );
              return (
                <li
                  key={task.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-950">
                      {task.title}
                    </p>
                    {task.due_date && (
                      <p className="text-xs text-zinc-500">
                        Target: {formatShortDate(task.due_date)}
                      </p>
                    )}
                  </div>
                  <span
                    className={cn(
                      "px-2.5 py-0.5 rounded-md text-xs font-medium shrink-0",
                      statusMeta?.badgeClass
                    )}
                  >
                    {statusMeta?.label}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </SurfaceCard>

      {/* Modal Detail & Cetak Invoice Putih */}
      <AdaptiveSheet
        open={invoiceSheetOpen}
        onOpenChange={setInvoiceSheetOpen}
        title={
          focusedPayment
            ? `Invoice: ${focusedPayment.label}`
            : `Ringkasan Invoice: ${data.project.name}`
        }
        description={`Dokumen tagihan untuk ${data.project.client_name}`}
        maxWidthClass="max-w-3xl"
      >
        <InvoiceDocument
          projectName={data.project.name}
          clientName={data.project.client_name}
          payments={data.payments}
          focusedPayment={focusedPayment}
          onClose={() => setInvoiceSheetOpen(false)}
        />
      </AdaptiveSheet>
    </div>
  );
}
