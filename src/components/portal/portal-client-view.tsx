"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Compass,
  ExternalLink,
  FileText,
  Globe,
  ImagePlus,
  Layers,
  Lock,
  MessageSquarePlus,
  Monitor,
  Palette,
  Pencil,
  RotateCw,
  Send,
  ShieldCheck,
  Smartphone,
  Tablet,
  ThumbsUp,
  UploadCloud,
  X,
} from "lucide-react";
import { useWorkspace } from "@/context/workspace-context";
import { AdaptiveSheet } from "@/components/ui/adaptive-sheet";
import { DiscoveryBriefForm } from "@/components/projects/discovery-brief-form";
import {
  calculateInvoiceTotals,
  InvoiceDocument,
} from "@/components/invoice/invoice-document";
import {
  SpringButton,
  SpringProgressBar,
  SurfaceCard,
} from "@/components/ui/motion-primitives";
import {
  DISCOVERY_COLOR_ROLE_MAP,
  DISCOVERY_STATUS_MAP,
  isDiscoveryBriefFilled,
  sanitizeDiscoveryBrief,
} from "@/lib/discovery-presets";
import type {
  PortalAssetRequestItem,
  PortalPayload,
  PortalRevisionItem,
} from "@/lib/portal-data";
import {
  ACCENT_DOT_MAP,
  CLIENT_ASSET_STATUS_MAP,
  CLIENT_REVISION_STATUS_MAP,
  LINK_CATEGORY_MAP,
  PAYMENT_STATUS_MAP,
  PHASE_MAP,
  TASK_STATUS_LIST,
  type InvoiceLineItem,
  type LinkCategory,
  type ProjectDiscoveryBrief,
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
const LOCAL_PROJECT_DISCOVERY_FALLBACK_KEY = "zevora-project-discovery-v1";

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

function sanitizeProofUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (
    trimmed.startsWith("data:image/") &&
    trimmed.includes(";base64,") &&
    trimmed.length <= 450_000
  ) {
    return trimmed;
  }
  return null;
}

async function compressTransferProofFile(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("File harus berupa gambar (PNG, JPG, WEBP).");
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error("Ukuran gambar terlalu besar (maksimal 12 MB).");
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("Gagal membaca file gambar."));
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error("Format gambar tidak didukung untuk kompresi otomatis."));
    image.src = dataUrl;
  });

  const maxDim = 1000;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Browser gagal memproses gambar bukti transfer.");
  }
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let compressed = canvas.toDataURL("image/jpeg", 0.78);
  if (compressed.length > 420_000) {
    compressed = canvas.toDataURL("image/jpeg", 0.55);
  }
  if (compressed.length > 445_000) {
    throw new Error(
      "Resolusi gambar masih terlalu besar. Gunakan screenshot yang lebih ringkas atau tempel link gambar."
    );
  }
  return compressed;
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
    transfer_proof_url?: string | null;
    transfer_sender_name?: string | null;
    transfer_note?: string | null;
    transfer_submitted_at?: string | null;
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

function readLocalDiscoveryFallbackForProject(
  projectId: string
): ProjectDiscoveryBrief | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(
      LOCAL_PROJECT_DISCOVERY_FALLBACK_KEY
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return sanitizeDiscoveryBrief(parsed?.[projectId], {
      includeTeamNotes: false,
    });
  } catch {
    return null;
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
  const {
    mode,
    projects,
    milestones,
    tasks,
    links,
    payments,
    revisions,
    assetRequests,
  } = useWorkspace();

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  // Gabungkan fallback localStorage khusus perangkat admin setelah mount
  // (tanpa memicu SSR hydration mismatch ataupun layar loading ulang)
  const serverMergedData = useMemo<PortalPayload | null>(() => {
    if (!initialData) return null;
    const normalizedInitial: PortalPayload = {
      ...initialData,
      project: {
        ...initialData.project,
        allow_client_revisions:
          initialData.project.allow_client_revisions !== false,
        revision_limit:
          typeof initialData.project.revision_limit === "number"
            ? initialData.project.revision_limit
            : 3,
        discovery_brief: initialData.project.discovery_brief ?? null,
      },
      revisions: initialData.revisions ?? [],
      asset_requests: initialData.asset_requests ?? [],
    };
    if (!mounted) return normalizedInitial;

    const fallbackPreview = !normalizedInitial.project.show_preview_in_portal
      ? readLocalPreviewFallbackForProject(normalizedInitial.project.id)
      : null;
    const fallbackDiscovery = !normalizedInitial.project.discovery_brief
      ? readLocalDiscoveryFallbackForProject(normalizedInitial.project.id)
      : null;
    const invoiceFallbackMap = readLocalInvoiceFallbackMap();

    const mergedPayments = (normalizedInitial.payments ?? []).map((pay) => {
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
        transfer_proof_url:
          pay.transfer_proof_url ?? fb?.transfer_proof_url ?? null,
        transfer_sender_name:
          pay.transfer_sender_name ?? fb?.transfer_sender_name ?? null,
        transfer_note: pay.transfer_note ?? fb?.transfer_note ?? null,
        transfer_submitted_at:
          pay.transfer_submitted_at ?? fb?.transfer_submitted_at ?? null,
      };
    });

    return {
      ...normalizedInitial,
      payments: mergedPayments,
      project: {
        ...normalizedInitial.project,
        show_preview_in_portal:
          fallbackPreview && fallbackPreview.show_preview_in_portal
            ? true
            : normalizedInitial.project.show_preview_in_portal,
        portal_preview_url:
          fallbackPreview && fallbackPreview.show_preview_in_portal
            ? (normalizedInitial.project.portal_preview_url ??
              fallbackPreview.portal_preview_url)
            : normalizedInitial.project.portal_preview_url,
        discovery_brief:
          normalizedInitial.project.discovery_brief ?? fallbackDiscovery,
      },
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
        allow_client_revisions: proj.allow_client_revisions !== false,
        revision_limit:
          typeof proj.revision_limit === "number" ? proj.revision_limit : 3,
        discovery_brief: sanitizeDiscoveryBrief(proj.discovery_brief, {
          includeTeamNotes: false,
        }),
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
              transfer_proof_url: pay.transfer_proof_url ?? null,
              transfer_sender_name: pay.transfer_sender_name ?? null,
              transfer_note: pay.transfer_note ?? null,
              transfer_submitted_at: pay.transfer_submitted_at ?? null,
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
      revisions: revisions
        .filter((r) => r.project_id === proj.id)
        .map((r) => ({
          id: r.id,
          title: r.title,
          description: r.description,
          page_section: r.page_section,
          reference_url: sanitizeHttpUrl(r.reference_url),
          status: r.status,
          submitted_by_name: r.submitted_by_name,
          admin_note: r.admin_note,
          created_at: r.created_at,
        })),
      asset_requests: assetRequests
        .filter((a) => a.project_id === proj.id)
        .map((a) => ({
          id: a.id,
          title: a.title,
          description: a.description,
          status: a.status,
          client_link: sanitizeHttpUrl(a.client_link),
          client_notes: a.client_notes,
          submitted_at: a.submitted_at,
          created_at: a.created_at,
        })),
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
    revisions,
    assetRequests,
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
            Portal Resmi Client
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
            <PortalContent
              token={token}
              serverConfigured={serverConfigured}
              initialPayload={data}
            />
          )}
        </main>

        <footer className="print:hidden text-center text-xs text-zinc-500 pt-4">
          Halaman progres & kolaborasi resmi dikelola oleh tim Zevora.
        </footer>
      </div>
    </div>
  );
}

function PortalContent({
  token,
  serverConfigured,
  initialPayload,
}: {
  token: string;
  serverConfigured: boolean;
  initialPayload: PortalPayload;
}) {
  const {
    updateProject,
    updateTask,
    createRevision,
    updateAssetRequest,
    updatePayment,
  } = useWorkspace();

  const [data, setData] = useState<PortalPayload>(initialPayload);
  useEffect(() => {
    setData(initialPayload);
  }, [initialPayload]);

  const [taskFilter, setTaskFilter] = useState<TaskFilter>("all");
  const [viewport, setViewport] = useState<PreviewViewport>("desktop");
  const [iframeKey, setIframeKey] = useState(0);
  const [invoiceSheetOpen, setInvoiceSheetOpen] = useState(false);
  const [focusedPaymentId, setFocusedPaymentId] = useState<string | null>(null);

  // Konsep & Discovery brief
  const [discoverySheetOpen, setDiscoverySheetOpen] = useState(false);
  const [discoverySuccessBanner, setDiscoverySuccessBanner] = useState<
    string | null
  >(null);

  async function handleSaveDiscoveryBrief(nextBrief: ProjectDiscoveryBrief) {
    if (serverConfigured) {
      const res = await fetch(
        `/api/portal/${encodeURIComponent(token)}/discovery`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(nextBrief),
        }
      );
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        discovery_brief?: ProjectDiscoveryBrief;
      };
      if (!res.ok || !json.discovery_brief) {
        throw new Error(
          json.error || "Gagal mengirim konsep discovery ke tim Zevora."
        );
      }
      const savedBrief = json.discovery_brief;
      setData((prev) => ({
        ...prev,
        project: {
          ...prev.project,
          discovery_brief: savedBrief,
        },
      }));
    } else {
      await updateProject(data.project.id, { discovery_brief: nextBrief });
      setData((prev) => ({
        ...prev,
        project: {
          ...prev.project,
          discovery_brief: nextBrief,
        },
      }));
    }
    setDiscoverySheetOpen(false);
    setDiscoverySuccessBanner(
      "Konsep & Discovery berhasil dikirim ke tim Zevora!"
    );
  }

  // Approval task & revisi
  const [approvingTaskId, setApprovingTaskId] = useState<string | null>(null);
  const [taskActionFeedback, setTaskActionFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [revisionFormOpen, setRevisionFormOpen] = useState(false);
  const [revTitle, setRevTitle] = useState("");
  const [revPageSection, setRevPageSection] = useState("");
  const [revSubmittedBy, setRevSubmittedBy] = useState(
    initialPayload.project.client_name || ""
  );
  const [revReferenceUrl, setRevReferenceUrl] = useState("");
  const [revDescription, setRevDescription] = useState("");
  const [revLinkedTaskId, setRevLinkedTaskId] = useState<string | null>(null);
  const [revSubmitting, setRevSubmitting] = useState(false);
  const [revFeedback, setRevFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Asset / materi intake
  const [activeAssetId, setActiveAssetId] = useState<string | null>(null);
  const [assetLink, setAssetLink] = useState("");
  const [assetNotes, setAssetNotes] = useState("");
  const [assetSubmitting, setAssetSubmitting] = useState(false);
  const [assetFeedback, setAssetFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Transfer proof confirmation
  const [transferPaymentId, setTransferPaymentId] = useState<string | null>(
    null
  );
  const [transferSenderName, setTransferSenderName] = useState("");
  const [transferProofUrl, setTransferProofUrl] = useState("");
  const [transferNote, setTransferNote] = useState("");
  const [transferCompressing, setTransferCompressing] = useState(false);
  const [transferSubmitting, setTransferSubmitting] = useState(false);
  const [transferError, setTransferError] = useState<string | null>(null);
  const [previewProofUrl, setPreviewProofUrl] = useState<string | null>(null);

  const allowClientRevisions = data.project.allow_client_revisions !== false;
  const revisionLimit =
    typeof data.project.revision_limit === "number"
      ? data.project.revision_limit
      : 3;
  const usedRevisions = data.revisions.filter(
    (r) => r.status !== "declined"
  ).length;
  const revisionQuotaReached =
    revisionLimit > 0 && usedRevisions >= revisionLimit;

  const transferPayment = useMemo(
    () => data.payments.find((p) => p.id === transferPaymentId) ?? null,
    [data.payments, transferPaymentId]
  );

  async function handleApproveTask(taskId: string) {
    setApprovingTaskId(taskId);
    setTaskActionFeedback(null);
    try {
      if (serverConfigured) {
        const res = await fetch(
          `/api/portal/${encodeURIComponent(token)}/revisions`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "approve_task", task_id: taskId }),
          }
        );
        const json = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(json.error || "Gagal menyetujui deliverable.");
        }
      } else {
        await updateTask(taskId, { status: "done" });
      }

      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? { ...t, status: "done" } : t
        ),
      }));
      setTaskActionFeedback({
        type: "success",
        text: "Deliverable disetujui dan ditandai Selesai.",
      });
    } catch (err) {
      setTaskActionFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat menyetujui deliverable.",
      });
    } finally {
      setApprovingTaskId(null);
    }
  }

  function handleOpenRevisionForTask(taskId: string, taskTitle: string) {
    setRevLinkedTaskId(taskId);
    setRevTitle(`Revisi: ${taskTitle}`);
    setRevPageSection(taskTitle);
    setRevisionFormOpen(true);
    setRevFeedback(null);
    if (typeof document !== "undefined") {
      const el = document.getElementById("revisi-section");
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  async function handleSubmitRevision(e: React.FormEvent) {
    e.preventDefault();
    if (!revTitle.trim()) {
      setRevFeedback({ type: "error", text: "Judul revisi wajib diisi." });
      return;
    }
    if (!revSubmittedBy.trim()) {
      setRevFeedback({
        type: "error",
        text: "Nama pengirim wajib diisi agar tim tahu siapa yang mengajukan.",
      });
      return;
    }
    if (revisionQuotaReached) {
      setRevFeedback({
        type: "error",
        text: "Kuota revisi proyek sudah terpenuhi. Hubungi tim Zevora untuk tambahan revisi.",
      });
      return;
    }

    setRevSubmitting(true);
    setRevFeedback(null);
    try {
      if (serverConfigured) {
        const res = await fetch(
          `/api/portal/${encodeURIComponent(token)}/revisions`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              task_id: revLinkedTaskId,
              title: revTitle.trim(),
              page_section: revPageSection.trim(),
              submitted_by_name: revSubmittedBy.trim(),
              reference_url: revReferenceUrl.trim() || null,
              description: revDescription.trim(),
            }),
          }
        );
        const json = (await res.json().catch(() => ({}))) as {
          error?: string;
          revision?: PortalRevisionItem;
        };
        if (!res.ok || !json.revision) {
          throw new Error(json.error || "Gagal mengirim permintaan revisi.");
        }
        const created = json.revision;
        setData((prev) => ({
          ...prev,
          revisions: [created, ...prev.revisions],
        }));
      } else {
        const created = await createRevision({
          project_id: data.project.id,
          title: revTitle.trim(),
          page_section: revPageSection.trim(),
          submitted_by_name: revSubmittedBy.trim(),
          reference_url: sanitizeHttpUrl(revReferenceUrl),
          description: revDescription.trim(),
          status: "open",
        });
        const mapped: PortalRevisionItem = {
          id: created.id,
          title: created.title,
          description: created.description,
          page_section: created.page_section,
          reference_url: created.reference_url,
          status: created.status,
          submitted_by_name: created.submitted_by_name,
          admin_note: created.admin_note,
          created_at: created.created_at,
        };
        setData((prev) => ({
          ...prev,
          revisions: [mapped, ...prev.revisions],
        }));
      }

      setRevTitle("");
      setRevPageSection("");
      setRevReferenceUrl("");
      setRevDescription("");
      setRevLinkedTaskId(null);
      setRevisionFormOpen(false);
      setRevFeedback({
        type: "success",
        text: "Permintaan revisi berhasil dikirim ke tim Zevora.",
      });
    } catch (err) {
      setRevFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Gagal mengirim permintaan revisi.",
      });
    } finally {
      setRevSubmitting(false);
    }
  }

  function handleOpenAssetForm(asset: PortalAssetRequestItem) {
    setActiveAssetId(asset.id);
    setAssetLink(asset.client_link || "");
    setAssetNotes(asset.client_notes || "");
    setAssetFeedback(null);
  }

  async function handleSubmitAsset(e: React.FormEvent, assetId: string) {
    e.preventDefault();
    if (!assetLink.trim() && !assetNotes.trim()) {
      setAssetFeedback({
        type: "error",
        text: "Isi tautan materi atau catatan keterangan terlebih dahulu.",
      });
      return;
    }

    setAssetSubmitting(true);
    setAssetFeedback(null);
    try {
      if (serverConfigured) {
        const res = await fetch(
          `/api/portal/${encodeURIComponent(token)}/assets`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              asset_id: assetId,
              client_link: assetLink.trim() || null,
              client_notes: assetNotes.trim(),
            }),
          }
        );
        const json = (await res.json().catch(() => ({}))) as {
          error?: string;
          asset?: PortalAssetRequestItem;
        };
        if (!res.ok || !json.asset) {
          throw new Error(json.error || "Gagal mengirim materi ke tim.");
        }
        const updatedAsset = json.asset;
        setData((prev) => ({
          ...prev,
          asset_requests: prev.asset_requests.map((a) =>
            a.id === assetId ? updatedAsset : a
          ),
        }));
      } else {
        const nowIso = new Date().toISOString();
        const cleanLink = sanitizeHttpUrl(assetLink);
        const cleanNotes = assetNotes.trim();
        await updateAssetRequest(assetId, {
          status: "submitted",
          client_link: cleanLink,
          client_notes: cleanNotes,
          submitted_at: nowIso,
        });
        setData((prev) => ({
          ...prev,
          asset_requests: prev.asset_requests.map((a) =>
            a.id === assetId
              ? {
                  ...a,
                  status: "submitted",
                  client_link: cleanLink,
                  client_notes: cleanNotes,
                  submitted_at: nowIso,
                }
              : a
          ),
        }));
      }

      setActiveAssetId(null);
      setAssetLink("");
      setAssetNotes("");
      setAssetFeedback({
        type: "success",
        text: "Materi berhasil dikirim. Tim Zevora akan segera memeriksanya.",
      });
    } catch (err) {
      setAssetFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal mengirim materi.",
      });
    } finally {
      setAssetSubmitting(false);
    }
  }

  function handleOpenTransferModal(pay: PortalPayload["payments"][number]) {
    setTransferPaymentId(pay.id);
    setTransferSenderName(
      pay.transfer_sender_name || data.project.client_name || ""
    );
    setTransferProofUrl(pay.transfer_proof_url || "");
    setTransferNote(pay.transfer_note || "");
    setTransferError(null);
  }

  async function handleProofFileChange(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setTransferCompressing(true);
    setTransferError(null);
    try {
      const compressed = await compressTransferProofFile(file);
      setTransferProofUrl(compressed);
    } catch (err) {
      setTransferError(
        err instanceof Error
          ? err.message
          : "Gagal memproses gambar bukti transfer."
      );
    } finally {
      setTransferCompressing(false);
      e.target.value = "";
    }
  }

  async function handleConfirmTransfer(e: React.FormEvent) {
    e.preventDefault();
    if (!transferPayment) return;
    if (!transferSenderName.trim()) {
      setTransferError("Nama pemilik rekening pengirim wajib diisi.");
      return;
    }
    const cleanProof = sanitizeProofUrl(transferProofUrl);
    if (transferProofUrl.trim() && !cleanProof) {
      setTransferError(
        "Format tautan bukti transfer tidak valid (gunakan http/https atau unggah file gambar)."
      );
      return;
    }

    setTransferSubmitting(true);
    setTransferError(null);
    try {
      if (serverConfigured) {
        const res = await fetch(
          `/api/portal/${encodeURIComponent(token)}/payments/confirm`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              payment_id: transferPayment.id,
              transfer_sender_name: transferSenderName.trim(),
              transfer_proof_url: cleanProof,
              transfer_note: transferNote.trim(),
            }),
          }
        );
        const json = (await res.json().catch(() => ({}))) as {
          error?: string;
          payment?: {
            id: string;
            status: PortalPayload["payments"][number]["status"];
            transfer_sender_name: string | null;
            transfer_note: string;
            transfer_proof_url: string | null;
            transfer_submitted_at: string | null;
          };
        };
        if (!res.ok || !json.payment) {
          throw new Error(
            json.error || "Gagal mengirim konfirmasi pembayaran."
          );
        }
        const confirmed = json.payment;
        setData((prev) => ({
          ...prev,
          payments: prev.payments.map((p) =>
            p.id === confirmed.id
              ? {
                  ...p,
                  status: confirmed.status,
                  transfer_sender_name: confirmed.transfer_sender_name,
                  transfer_note: confirmed.transfer_note,
                  transfer_proof_url: confirmed.transfer_proof_url,
                  transfer_submitted_at: confirmed.transfer_submitted_at,
                }
              : p
          ),
        }));
      } else {
        const nowIso = new Date().toISOString();
        const nextStatus =
          transferPayment.status === "unpaid"
            ? "invoiced"
            : transferPayment.status;
        await updatePayment(transferPayment.id, {
          status: nextStatus,
          transfer_sender_name: transferSenderName.trim(),
          transfer_proof_url: cleanProof,
          transfer_note: transferNote.trim(),
          transfer_submitted_at: nowIso,
        });
        setData((prev) => ({
          ...prev,
          payments: prev.payments.map((p) =>
            p.id === transferPayment.id
              ? {
                  ...p,
                  status: nextStatus,
                  transfer_sender_name: transferSenderName.trim(),
                  transfer_proof_url: cleanProof,
                  transfer_note: transferNote.trim(),
                  transfer_submitted_at: nowIso,
                }
              : p
          ),
        }));
      }

      setTransferPaymentId(null);
    } catch (err) {
      setTransferError(
        err instanceof Error
          ? err.message
          : "Gagal mengirim konfirmasi transfer."
      );
    } finally {
      setTransferSubmitting(false);
    }
  }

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

      {/* Navigasi Cepat Portal (Light Mode Sticky Bar) */}
      <nav
        aria-label="Navigasi cepat seksi portal"
        className="print:hidden sticky top-3 z-20 rounded-xl bg-white/95 backdrop-blur-md border border-black/10 shadow-sm px-2.5 py-2 overflow-x-auto"
      >
        <div className="flex items-center gap-1.5 min-w-max">
          {[
            { href: "#portal-progres", label: "Progres", show: true },
            { href: "#portal-konsep", label: "Konsep", show: true },
            {
              href: "#portal-preview",
              label: "Preview",
              show: Boolean(
                data.project.show_preview_in_portal && activePreviewUrl
              ),
            },
            {
              href: "#portal-invoice",
              label: "Invoice",
              show: Boolean(data.project.show_payments_in_portal),
            },
            { href: "#portal-milestone", label: "Milestone", show: true },
            { href: "#portal-pengerjaan", label: "Pengerjaan", show: true },
            {
              href: "#materi-section",
              label: "Materi",
              show: data.asset_requests.length > 0,
            },
            {
              href: "#revisi-section",
              label: "Revisi",
              show: Boolean(allowClientRevisions || data.revisions.length > 0),
            },
          ]
            .filter((item) => item.show)
            .map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  document
                    .querySelector(item.href)
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-700 hover:text-zinc-950 hover:bg-black/[0.05] transition-colors whitespace-nowrap"
              >
                {item.label}
              </a>
            ))}
        </div>
      </nav>

      {/* 1. Ringkasan & Tahap Pembangunan Website */}
      <div id="portal-progres" className="scroll-mt-20">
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

          <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/60 grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80">
            <div className="px-4 py-3 space-y-0.5">
              <p className="text-[11px] font-medium text-zinc-600 inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
                Selesai
              </p>
              <p className="text-lg font-bold tracking-tight tabular-nums text-zinc-950">
                {doneTasks}
              </p>
            </div>
            <div className="px-4 py-3 space-y-0.5">
              <p className="text-[11px] font-medium text-zinc-600 inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500" aria-hidden="true" />
                Review Client
              </p>
              <p className="text-lg font-bold tracking-tight tabular-nums text-zinc-950">
                {reviewTasks}
              </p>
            </div>
            <div className="px-4 py-3 space-y-0.5">
              <p className="text-[11px] font-medium text-zinc-600 inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#0071E3]" aria-hidden="true" />
                Dikerjakan
              </p>
              <p className="text-lg font-bold tracking-tight tabular-nums text-zinc-950">
                {activeTasks}
              </p>
            </div>
            <div className="px-4 py-3 space-y-0.5">
              <p className="text-[11px] font-medium text-zinc-600 inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-zinc-400" aria-hidden="true" />
                Antrean
              </p>
              <p className="text-lg font-bold tracking-tight tabular-nums text-zinc-950">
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
      </div>

      {/* 1B. Konsep & Discovery Brief Website */}
      <div id="portal-konsep" className="scroll-mt-20">
      {(() => {
        const brief = data.project.discovery_brief ?? null;
        const hasBrief = isDiscoveryBriefFilled(brief);
        const briefStatus = brief
          ? DISCOVERY_STATUS_MAP[brief.status]
          : DISCOVERY_STATUS_MAP.draft;
        const isLocked = brief?.status === "approved";

        return (
          <SurfaceCard className="p-6 space-y-4 bg-white border-black/5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <Compass
                    className="w-4 h-4 text-[#0071E3] shrink-0"
                    strokeWidth={1.75}
                  />
                  <h2 className="text-base font-semibold text-zinc-950">
                    Konsep & Discovery Website
                  </h2>
                  <span
                    className={cn(
                      "px-2 py-0.5 rounded-md text-[11px] font-medium",
                      briefStatus.portalBadgeClass
                    )}
                  >
                    {briefStatus.label}
                  </span>
                </div>
                <p className="text-xs text-zinc-600">
                  Bagikan arahan konsep bisnis, gaya desain, color palette,
                  struktur halaman, dan referensi website agar tim kami tepat
                  sasaran.
                </p>
              </div>

              {!isLocked && (
                <SpringButton
                  type="button"
                  size="sm"
                  variant={hasBrief ? "secondary" : "primary"}
                  onClick={() => {
                    setDiscoverySuccessBanner(null);
                    setDiscoverySheetOpen(true);
                  }}
                >
                  <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                  {hasBrief
                    ? "Edit Konsep & Discovery"
                    : "Isi Konsep & Discovery"}
                </SpringButton>
              )}
            </div>

            {discoverySuccessBanner && (
              <div className="px-3.5 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800">
                {discoverySuccessBanner}
              </div>
            )}

            {isLocked && (
              <div className="px-3.5 py-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200/70 text-xs text-emerald-800 flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                <span>
                  Konsep & Discovery telah disetujui dan dikunci oleh tim Zevora
                  sebagai acuan produksi.
                </span>
              </div>
            )}

            {!hasBrief || !brief ? (
              <div className="p-4 rounded-xl bg-black/[0.025] border border-black/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-zinc-900">
                    Bantu kami memahami arah website impian Anda
                  </p>
                  <p className="text-xs text-zinc-600">
                    Isi tujuan website, pilihan warna brand, gaya visual, daftar
                    halaman, dan link website yang Anda sukai.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDiscoverySuccessBanner(null);
                    setDiscoverySheetOpen(true);
                  }}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0071E3] hover:bg-[#0062C4] text-white shrink-0 self-start sm:self-auto transition-colors"
                >
                  Mulai Isi Brief Konsep
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {brief.business_overview && (
                  <div className="p-3.5 rounded-xl bg-black/[0.02] border border-black/5 space-y-1">
                    <p className="text-[11px] font-medium text-zinc-500">
                      Gambaran Bisnis & Konsep Website
                    </p>
                    <p className="text-xs sm:text-sm text-zinc-800 leading-relaxed whitespace-pre-line">
                      {brief.business_overview}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Palet Warna & Gaya */}
                  <div className="p-4 rounded-xl bg-black/[0.02] border border-black/5 space-y-3">
                    <p className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                      <Palette
                        className="w-3.5 h-3.5 text-[#0071E3]"
                        strokeWidth={1.75}
                      />
                      Color Palette & Gaya Visual
                    </p>

                    {brief.color_palette.length > 0 && (
                      <div className="grid grid-cols-2 gap-2">
                        {brief.color_palette.map((sw) => (
                          <div
                            key={sw.id}
                            className="flex items-center gap-2 p-2 rounded-lg bg-white border border-black/5"
                          >
                            <span
                              className="w-7 h-7 rounded-md border border-black/10 shrink-0"
                              style={{ backgroundColor: sw.hex }}
                            />
                            <div className="min-w-0">
                              <p className="text-[11px] font-semibold text-zinc-900 truncate">
                                {sw.name}
                              </p>
                              <p className="text-[10px] font-mono text-zinc-500 truncate">
                                {sw.hex} ·{" "}
                                {DISCOVERY_COLOR_ROLE_MAP[sw.role]?.label ??
                                  sw.role}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {brief.design_styles.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {brief.design_styles.map((style) => (
                          <span
                            key={style}
                            className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#0071E3]/10 text-[#0071E3]"
                          >
                            {style}
                          </span>
                        ))}
                      </div>
                    )}

                    {(brief.brand_tone || brief.typography_preference) && (
                      <p className="text-[11px] text-zinc-600">
                        {brief.brand_tone ? `Tone: ${brief.brand_tone}` : ""}
                        {brief.brand_tone && brief.typography_preference
                          ? " · "
                          : ""}
                        {brief.typography_preference
                          ? `Font: ${brief.typography_preference}`
                          : ""}
                      </p>
                    )}
                  </div>

                  {/* Sitemap, Fitur & Referensi */}
                  <div className="p-4 rounded-xl bg-black/[0.02] border border-black/5 space-y-3">
                    <p className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                      <Layers
                        className="w-3.5 h-3.5 text-[#0071E3]"
                        strokeWidth={1.75}
                      />
                      Struktur Halaman, Tujuan & Referensi
                    </p>

                    {brief.pages_sitemap.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[11px] text-zinc-500">
                          Halaman ({brief.pages_sitemap.length})
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {brief.pages_sitemap.map((page) => (
                            <span
                              key={page}
                              className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-white border border-black/10 text-zinc-800"
                            >
                              {page}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {brief.must_have_features.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[11px] text-zinc-500">Fitur Wajib</p>
                        <div className="flex flex-wrap gap-1">
                          {brief.must_have_features.map((feat) => (
                            <span
                              key={feat}
                              className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700"
                            >
                              {feat}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {(brief.reference_sites.length > 0 ||
                      brief.moodboard_url) && (
                      <div className="space-y-1">
                        <p className="text-[11px] text-zinc-500">
                          Referensi & Moodboard
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {brief.reference_sites.map((ref) => (
                            <a
                              key={ref.id}
                              href={ref.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0071E3] hover:underline"
                            >
                              {ref.url.replace(/^https?:\/\//i, "")}
                              <ExternalLink
                                className="w-3 h-3"
                                strokeWidth={1.75}
                              />
                            </a>
                          ))}
                          {brief.moodboard_url && (
                            <a
                              href={brief.moodboard_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0071E3] hover:underline"
                            >
                              Moodboard
                              <ExternalLink
                                className="w-3 h-3"
                                strokeWidth={1.75}
                              />
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </SurfaceCard>
        );
      })()}
      </div>

      {/* 2. Pratinjau Website (Hanya tampil dengan persetujuan Admin) */}
      {data.project.show_preview_in_portal && activePreviewUrl && (
        <div id="portal-preview" className="scroll-mt-20">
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
        </div>
      )}

      {/* 3. Invoice & Pembayaran (Tampil jika diizinkan oleh Admin) */}
      {data.project.show_payments_in_portal && (
        <div id="portal-invoice" className="scroll-mt-20">
          <SurfaceCard className="p-6 space-y-5 bg-white border-black/5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-zinc-950">
                Invoice & Pembayaran
              </h2>
              <p className="text-xs text-zinc-600">
                Ringkasan total kontrak, rincian item tagihan, dan status
                pelunasan.
              </p>
            </div>
            {data.payments.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setFocusedPaymentId(null);
                  setInvoiceSheetOpen(true);
                }}
                className="min-h-[36px] px-3.5 rounded-lg text-xs font-medium bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-800 inline-flex items-center gap-1.5 self-start sm:self-auto transition-colors"
              >
                <FileText
                  className="w-3.5 h-3.5 text-zinc-600"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                Ringkasan Invoice
              </button>
            )}
          </div>

          {data.payments.length === 0 ? (
            <p className="text-sm text-zinc-600">
              Belum ada rincian termin atau invoice yang diterbitkan untuk
              proyek ini.
            </p>
          ) : (
            <>
              {/* Ringkasan Finansial Terpadu */}
              <div className="rounded-xl border border-zinc-200/85 bg-white overflow-hidden">
                <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 bg-zinc-50/50">
                  <div className="px-4 py-3.5 space-y-0.5">
                    <p className="text-[11px] font-medium text-zinc-500">
                      Total Nilai Proyek
                    </p>
                    <p className="text-xl font-bold tracking-tight tabular-nums text-zinc-950">
                      {formatCurrency(totalContract, primaryCurrency)}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      {data.payments.length} termin tagihan
                    </p>
                  </div>

                  <div className="px-4 py-3.5 space-y-0.5">
                    <p className="text-[11px] font-medium text-zinc-500">
                      Sudah Dibayar
                    </p>
                    <p
                      className={cn(
                        "text-xl font-bold tracking-tight tabular-nums",
                        totalPaid > 0 ? "text-emerald-700" : "text-zinc-950"
                      )}
                    >
                      {formatCurrency(totalPaid, primaryCurrency)}
                    </p>
                    <p className="text-[11px] text-zinc-500 tabular-nums">
                      {paidPct}% dari total proyek
                    </p>
                  </div>

                  <div className="px-4 py-3.5 space-y-0.5">
                    <p className="text-[11px] font-medium text-zinc-500">
                      Sisa Pembayaran
                    </p>
                    <p
                      className={cn(
                        "text-xl font-bold tracking-tight tabular-nums",
                        totalRemaining > 0
                          ? "text-zinc-950"
                          : "text-emerald-700"
                      )}
                    >
                      {totalRemaining > 0
                        ? formatCurrency(totalRemaining, primaryCurrency)
                        : "Lunas"}
                    </p>
                    {totalRemaining > 0 &&
                      (totalInvoiced > 0 || totalUnpaid > 0) && (
                        <p className="text-[11px] text-zinc-500 tabular-nums">
                          {[
                            totalInvoiced > 0
                              ? `Menunggu transfer: ${formatCurrency(
                                  totalInvoiced,
                                  primaryCurrency
                                )}`
                              : null,
                            totalUnpaid > 0
                              ? `Belum ditagih: ${formatCurrency(
                                  totalUnpaid,
                                  primaryCurrency
                                )}`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      )}
                  </div>
                </div>

                <div className="px-4 py-3 bg-white border-t border-zinc-200/80 space-y-2">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-zinc-600">
                      Progres pelunasan pembayaran
                    </span>
                    <span className="font-semibold text-zinc-950">
                      {paidPct}% terbayar
                    </span>
                  </div>
                  <SpringProgressBar
                    value={paidPct}
                    tone={paidPct === 100 ? "emerald" : "blue"}
                    label="Progres pelunasan pembayaran"
                  />
                </div>
              </div>

              {/* Kartu Termin / Invoice Full-Width */}
              <ul className="space-y-4">
                {data.payments.map((pay) => {
                  const hasBreakdown =
                    Array.isArray(pay.line_items) && pay.line_items.length > 0;
                  const payTotals = calculateInvoiceTotals(pay);

                  const footerHelper =
                    pay.status === "paid"
                      ? "Pembayaran termin ini telah diverifikasi dan lunas."
                      : pay.transfer_submitted_at
                        ? "Bukti transfer sudah diterima dan sedang diverifikasi tim."
                        : "Sudah melakukan transfer? Kirim bukti agar tim segera memverifikasi.";

                  return (
                    <li
                      key={pay.id}
                      className="rounded-xl border border-zinc-200/85 bg-white overflow-hidden"
                    >
                      {/* A. Header Kartu Termin */}
                      <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-100">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            {pay.invoice_number && (
                              <span className="font-mono text-[11px] font-semibold text-zinc-500">
                                {pay.invoice_number}
                              </span>
                            )}
                            <span
                              className={cn(
                                "inline-block px-2 py-0.5 rounded-md text-[11px] font-medium",
                                PAYMENT_STATUS_MAP[pay.status].badgeClass
                              )}
                            >
                              {PAYMENT_STATUS_MAP[pay.status].label}
                            </span>
                          </div>
                          <p className="text-base font-semibold tracking-tight text-zinc-950">
                            {pay.label}
                          </p>
                          <p className="text-xs text-zinc-500">
                            Jatuh tempo {formatShortDate(pay.due_date)}
                            {pay.status === "paid" && pay.paid_at
                              ? ` · Lunas ${formatShortDate(pay.paid_at)}`
                              : ""}
                          </p>
                        </div>

                        <div className="sm:text-right shrink-0">
                          <p className="text-[11px] text-zinc-500">
                            Total Tagihan
                          </p>
                          <p className="text-xl font-bold tracking-tight tabular-nums text-zinc-950">
                            {formatCurrency(pay.amount, pay.currency)}
                          </p>
                        </div>
                      </div>

                      {/* B. Tabel Rincian Item Pekerjaan Full-Width */}
                      {hasBreakdown && (
                        <div>
                          <div className="px-5 py-2.5 bg-zinc-50/80 border-b border-zinc-100 flex items-center justify-between gap-4 text-[11px] font-medium text-zinc-500">
                            <span>Rincian Item Pekerjaan</span>
                            <span>Nominal</span>
                          </div>
                          <ul className="divide-y divide-zinc-100">
                            {payTotals.items.map((item) => (
                              <li
                                key={item.id}
                                className="px-5 py-3 flex items-center justify-between gap-4"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs sm:text-sm font-medium text-zinc-800">
                                    {item.description}
                                  </p>
                                  {item.quantity > 1 && (
                                    <p className="text-[11px] text-zinc-500 tabular-nums">
                                      {item.quantity} ×{" "}
                                      {formatCurrency(
                                        item.unit_price,
                                        pay.currency
                                      )}
                                    </p>
                                  )}
                                </div>
                                <span className="text-xs sm:text-sm font-semibold tabular-nums text-zinc-950 shrink-0 text-right">
                                  {formatCurrency(
                                    item.quantity * item.unit_price,
                                    pay.currency
                                  )}
                                </span>
                              </li>
                            ))}
                          </ul>
                          {(payTotals.discount > 0 ||
                            payTotals.taxPercent > 0) && (
                            <div className="px-5 py-3 bg-zinc-50/50 border-t border-zinc-100 space-y-1 text-xs tabular-nums">
                              <div className="flex items-center justify-between text-zinc-600">
                                <span>Subtotal</span>
                                <span className="font-medium text-zinc-900">
                                  {formatCurrency(
                                    payTotals.subtotal,
                                    pay.currency
                                  )}
                                </span>
                              </div>
                              {payTotals.discount > 0 && (
                                <div className="flex items-center justify-between text-emerald-700">
                                  <span>Diskon</span>
                                  <span className="font-medium">
                                    -
                                    {formatCurrency(
                                      payTotals.discount,
                                      pay.currency
                                    )}
                                  </span>
                                </div>
                              )}
                              {payTotals.taxPercent > 0 && (
                                <div className="flex items-center justify-between text-zinc-600">
                                  <span>PPN {payTotals.taxPercent}%</span>
                                  <span className="font-medium text-zinc-900">
                                    {formatCurrency(
                                      payTotals.taxAmount,
                                      pay.currency
                                    )}
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* C. Catatan & Status Bukti Transfer */}
                      {pay.notes && (
                        <div className="px-5 py-3 border-t border-zinc-100 text-xs text-zinc-600 bg-white">
                          {pay.notes}
                        </div>
                      )}

                      {pay.transfer_submitted_at && pay.status !== "paid" && (
                        <div className="mx-5 my-3 p-3.5 rounded-lg bg-blue-50/70 border border-blue-200/70 text-xs text-blue-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="space-y-0.5 min-w-0">
                            <p className="font-semibold inline-flex items-center gap-1.5">
                              <UploadCloud
                                className="w-3.5 h-3.5 text-[#0071E3] shrink-0"
                                strokeWidth={1.75}
                              />
                              Bukti Transfer Terkirim - Menunggu Verifikasi Tim
                            </p>
                            <p className="text-[11px] text-blue-800">
                              Pengirim: {pay.transfer_sender_name || "-"} ·{" "}
                              {formatShortDate(pay.transfer_submitted_at)}
                              {pay.transfer_note
                                ? ` · ${pay.transfer_note}`
                                : ""}
                            </p>
                          </div>
                          {pay.transfer_proof_url && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewProofUrl(
                                  pay.transfer_proof_url ?? null
                                )
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0071E3] hover:underline shrink-0 self-start sm:self-auto"
                            >
                              Lihat Bukti Transfer
                            </button>
                          )}
                        </div>
                      )}

                      {/* D. Footer Aksi Seimbang */}
                      <div className="px-5 py-3.5 bg-zinc-50/70 border-t border-zinc-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <p className="text-xs text-zinc-500">{footerHelper}</p>
                        <div className="flex items-center gap-2 flex-wrap shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setFocusedPaymentId(pay.id);
                              setInvoiceSheetOpen(true);
                            }}
                            className="min-h-[36px] px-3.5 rounded-lg text-xs font-medium bg-white border border-zinc-200/90 hover:bg-zinc-100/70 text-zinc-800 inline-flex items-center gap-1.5 transition-colors"
                          >
                            <FileText className="w-3.5 h-3.5" strokeWidth={1.75} />
                            Detail Invoice
                          </button>
                          {pay.invoice_url &&
                            sanitizeHttpUrl(pay.invoice_url) && (
                              <a
                                href={pay.invoice_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-h-[36px] px-3.5 rounded-lg text-xs font-medium bg-white border border-zinc-200/90 hover:bg-zinc-100/70 text-[#0071E3] inline-flex items-center gap-1.5 transition-colors"
                              >
                                Buka Invoice
                                <ExternalLink
                                  className="w-3.5 h-3.5"
                                  strokeWidth={1.75}
                                />
                              </a>
                            )}
                          {pay.status !== "paid" && (
                            <button
                              type="button"
                              onClick={() => handleOpenTransferModal(pay)}
                              className="min-h-[36px] px-3.5 rounded-lg text-xs font-medium bg-[#0071E3] hover:bg-[#0062C4] text-white shadow-sm inline-flex items-center gap-1.5 transition-colors"
                            >
                              <UploadCloud
                                className="w-3.5 h-3.5"
                                strokeWidth={1.75}
                              />
                              {pay.transfer_submitted_at
                                ? "Kirim Ulang Bukti"
                                : "Konfirmasi Transfer"}
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          </SurfaceCard>
        </div>
      )}

      {/* 4. Tahapan & Milestone */}
      <div id="portal-milestone" className="scroll-mt-20">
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
      </div>

      {/* 5. Daftar Deliverable */}
      <div id="portal-pengerjaan" className="scroll-mt-20">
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

        {taskActionFeedback && (
          <div
            className={cn(
              "px-3.5 py-2.5 rounded-lg text-xs font-medium border",
              taskActionFeedback.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-rose-50 border-rose-200 text-rose-700"
            )}
          >
            {taskActionFeedback.text}
          </div>
        )}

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
              const isClientReview = task.status === "client_review";
              const isApproving = approvingTaskId === task.id;
              return (
                <li
                  key={task.id}
                  className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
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
                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    {isClientReview && (
                      <>
                        <button
                          type="button"
                          disabled={isApproving}
                          onClick={() => handleApproveTask(task.id)}
                          className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white inline-flex items-center gap-1 transition-colors"
                        >
                          <ThumbsUp className="w-3 h-3" strokeWidth={1.75} />
                          {isApproving ? "Menyimpan..." : "Setujui Selesai"}
                        </button>
                        {allowClientRevisions && !revisionQuotaReached && (
                          <button
                            type="button"
                            onClick={() =>
                              handleOpenRevisionForTask(task.id, task.title)
                            }
                            className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-black/[0.05] hover:bg-black/[0.1] text-zinc-800 inline-flex items-center gap-1 transition-colors"
                          >
                            <MessageSquarePlus
                              className="w-3 h-3"
                              strokeWidth={1.75}
                            />
                            Minta Revisi
                          </button>
                        )}
                      </>
                    )}
                    <span
                      className={cn(
                        "px-2.5 py-0.5 rounded-md text-xs font-medium shrink-0",
                        statusMeta?.badgeClass
                      )}
                    >
                      {statusMeta?.label}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        </SurfaceCard>
      </div>

      {/* 6. Checklist Materi dari Client */}
      {data.asset_requests.length > 0 && (
        <div id="materi-section" className="scroll-mt-20">
          <SurfaceCard className="p-6 space-y-4 bg-white border-black/5">
          {(() => {
            const approvedAssets = data.asset_requests.filter(
              (a) => a.status === "approved"
            ).length;
            const totalAssets = data.asset_requests.length;
            const assetPct =
              totalAssets > 0
                ? Math.round((approvedAssets / totalAssets) * 100)
                : 0;
            return (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-zinc-950 flex items-center gap-2">
                      <ClipboardList
                        className="w-4 h-4 text-[#0071E3]"
                        strokeWidth={1.75}
                      />
                      Checklist Materi dari Anda
                    </h2>
                    <p className="text-xs text-zinc-600">
                      Kirim tautan file/materi (Google Drive, Figma, Dokumen) agar
                      tim dapat memproses pengerjaan website lebih cepat.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-md text-xs font-semibold tabular-nums bg-black/[0.04] text-zinc-700 self-start sm:self-auto shrink-0">
                    {approvedAssets} / {totalAssets} diterima
                  </span>
                </div>

                <SpringProgressBar
                  value={assetPct}
                  tone={assetPct === 100 ? "emerald" : "blue"}
                  label="Kelengkapan materi dari client"
                />
              </>
            );
          })()}

          {assetFeedback && (
            <div
              className={cn(
                "px-3.5 py-2.5 rounded-lg text-xs font-medium border",
                assetFeedback.type === "success"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-rose-50 border-rose-200 text-rose-700"
              )}
            >
              {assetFeedback.text}
            </div>
          )}

          <ul className="space-y-3">
            {data.asset_requests.map((asset) => {
              const statusMeta = CLIENT_ASSET_STATUS_MAP[asset.status];
              const isEditing = activeAssetId === asset.id;

              return (
                <li
                  key={asset.id}
                  className="p-4 rounded-xl bg-black/[0.02] border border-black/5 space-y-2.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-semibold text-zinc-950">
                          {asset.title}
                        </h3>
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-md text-[11px] font-medium",
                            statusMeta.badgeClass
                          )}
                        >
                          {statusMeta.label}
                        </span>
                      </div>
                      {asset.description && (
                        <p className="text-xs text-zinc-600">
                          {asset.description}
                        </p>
                      )}
                      {(asset.client_link || asset.client_notes) && (
                        <div className="pt-1 space-y-1 text-xs">
                          {asset.client_link && (
                            <a
                              href={asset.client_link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-[#0071E3] hover:underline break-all"
                            >
                              {asset.client_link}
                              <ExternalLink
                                className="w-3 h-3 shrink-0"
                                strokeWidth={1.75}
                              />
                            </a>
                          )}
                          {asset.client_notes && (
                            <p className="text-zinc-600">{asset.client_notes}</p>
                          )}
                        </div>
                      )}
                    </div>

                    {asset.status !== "approved" && !isEditing && (
                      <button
                        type="button"
                        onClick={() => handleOpenAssetForm(asset)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#0071E3] hover:bg-[#0062C4] text-white inline-flex items-center gap-1.5 self-start shrink-0 transition-colors"
                      >
                        <UploadCloud className="w-3.5 h-3.5" strokeWidth={1.75} />
                        {asset.status === "waiting_client"
                          ? "Kirim Materi"
                          : "Perbarui Materi"}
                      </button>
                    )}
                  </div>

                  {isEditing && (
                    <form
                      onSubmit={(e) => handleSubmitAsset(e, asset.id)}
                      className="pt-3 border-t border-black/5 space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="block space-y-1">
                          <span className="text-xs font-medium text-zinc-700">
                            Tautan Google Drive / File (https://...)
                          </span>
                          <input
                            type="url"
                            value={assetLink}
                            onChange={(e) => setAssetLink(e.target.value)}
                            placeholder="https://drive.google.com/..."
                            className="w-full px-3 py-2 rounded-lg bg-white border border-black/10 text-xs text-zinc-950 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/30"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-xs font-medium text-zinc-700">
                            Catatan / Keterangan Tambahan
                          </span>
                          <input
                            type="text"
                            value={assetNotes}
                            onChange={(e) => setAssetNotes(e.target.value)}
                            placeholder="Misal: Folder logo final format SVG & PNG"
                            className="w-full px-3 py-2 rounded-lg bg-white border border-black/10 text-xs text-zinc-950 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/30"
                          />
                        </label>
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveAssetId(null)}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-black/[0.04] hover:bg-black/[0.08] text-zinc-700"
                        >
                          Batal
                        </button>
                        <SpringButton
                          type="submit"
                          size="sm"
                          disabled={assetSubmitting}
                        >
                          <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
                          {assetSubmitting ? "Mengirim..." : "Kirim ke Tim"}
                        </SpringButton>
                      </div>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
          </SurfaceCard>
        </div>
      )}

      {/* 7. Revisi & Feedback */}
      {(allowClientRevisions || data.revisions.length > 0) && (
        <div id="revisi-section" className="scroll-mt-20">
          <SurfaceCard className="p-6 space-y-4 bg-white border-black/5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-zinc-950 flex items-center gap-2">
                <MessageSquarePlus
                  className="w-4 h-4 text-[#0071E3]"
                  strokeWidth={1.75}
                />
                Revisi & Feedback Website
              </h2>
              <p className="text-xs text-zinc-600">
                Catat poin penyesuaian tampilan atau konten agar tim dapat
                menindaklanjuti secara terstruktur.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-semibold tabular-nums",
                  revisionQuotaReached
                    ? "bg-amber-50 text-amber-800 border border-amber-200/80"
                    : "bg-black/[0.04] text-zinc-700"
                )}
              >
                {revisionLimit > 0
                  ? `Kuota: ${usedRevisions} / ${revisionLimit} terpakai`
                  : `Kuota: Tanpa Batas (${usedRevisions})`}
              </span>
              {allowClientRevisions && (
                <SpringButton
                  type="button"
                  size="sm"
                  disabled={revisionQuotaReached}
                  onClick={() => {
                    setRevLinkedTaskId(null);
                    setRevisionFormOpen((prev) => !prev);
                    setRevFeedback(null);
                  }}
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                  {revisionFormOpen ? "Tutup Form" : "Ajukan Revisi"}
                </SpringButton>
              )}
            </div>
          </div>

          {revisionQuotaReached && allowClientRevisions && (
            <div className="px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-200/80 text-xs text-amber-800">
              Kuota revisi untuk paket proyek ini sudah penuh ({usedRevisions}/
              {revisionLimit}). Hubungi tim Zevora apabila membutuhkan
              penambahan kuota revisi.
            </div>
          )}

          {revFeedback && (
            <div
              className={cn(
                "px-3.5 py-2.5 rounded-lg text-xs font-medium border",
                revFeedback.type === "success"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-rose-50 border-rose-200 text-rose-700"
              )}
            >
              {revFeedback.text}
            </div>
          )}

          {revisionFormOpen && allowClientRevisions && !revisionQuotaReached && (
            <form
              onSubmit={handleSubmitRevision}
              className="p-4 rounded-xl bg-black/[0.02] border border-black/10 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-zinc-700">
                    Nama Pengirim *
                  </span>
                  <input
                    type="text"
                    required
                    value={revSubmittedBy}
                    onChange={(e) => setRevSubmittedBy(e.target.value)}
                    placeholder="Nama Anda / PIC"
                    className="w-full px-3 py-2 rounded-lg bg-white border border-black/10 text-xs text-zinc-950 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/30"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-zinc-700">
                    Judul Revisi *
                  </span>
                  <input
                    type="text"
                    required
                    value={revTitle}
                    onChange={(e) => setRevTitle(e.target.value)}
                    placeholder="Misal: Ubah warna tombol CTA di Hero"
                    className="w-full px-3 py-2 rounded-lg bg-white border border-black/10 text-xs text-zinc-950 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/30"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-zinc-700">
                    Halaman / Bagian Website
                  </span>
                  <input
                    type="text"
                    value={revPageSection}
                    onChange={(e) => setRevPageSection(e.target.value)}
                    placeholder="Misal: Halaman Utama - Bagian Katalog"
                    className="w-full px-3 py-2 rounded-lg bg-white border border-black/10 text-xs text-zinc-950 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/30"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-zinc-700">
                    Tautan Referensi / Screenshot (opsional)
                  </span>
                  <input
                    type="url"
                    value={revReferenceUrl}
                    onChange={(e) => setRevReferenceUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-lg bg-white border border-black/10 text-xs text-zinc-950 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/30"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-zinc-700">
                  Detail Perubahan yang Diinginkan
                </span>
                <textarea
                  rows={3}
                  value={revDescription}
                  onChange={(e) => setRevDescription(e.target.value)}
                  placeholder="Jelaskan perubahan teks, gambar, tata letak, atau fungsionalitas yang diinginkan..."
                  className="w-full px-3 py-2 rounded-lg bg-white border border-black/10 text-xs text-zinc-950 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/30"
                />
              </label>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRevisionFormOpen(false);
                    setRevLinkedTaskId(null);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-black/[0.04] hover:bg-black/[0.08] text-zinc-700"
                >
                  Batal
                </button>
                <SpringButton type="submit" size="sm" disabled={revSubmitting}>
                  <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
                  {revSubmitting ? "Mengirim..." : "Kirim Permintaan Revisi"}
                </SpringButton>
              </div>
            </form>
          )}

          {data.revisions.length === 0 ? (
            <p className="text-sm text-zinc-600">
              Belum ada permintaan revisi yang diajukan.
            </p>
          ) : (
            <ul className="space-y-3">
              {data.revisions.map((rev) => {
                const statusMeta = CLIENT_REVISION_STATUS_MAP[rev.status];
                return (
                  <li
                    key={rev.id}
                    className="p-4 rounded-xl bg-black/[0.02] border border-black/5 space-y-2"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-semibold text-zinc-950">
                            {rev.title}
                          </h3>
                          <span
                            className={cn(
                              "px-2 py-0.5 rounded-md text-[11px] font-medium",
                              statusMeta.badgeClass
                            )}
                          >
                            {statusMeta.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-500">
                          {rev.page_section ? `${rev.page_section} · ` : ""}
                          Oleh {rev.submitted_by_name} ·{" "}
                          {formatShortDate(rev.created_at)}
                        </p>
                      </div>
                      {rev.reference_url && (
                        <a
                          href={rev.reference_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0071E3] hover:underline shrink-0"
                        >
                          Referensi
                          <ExternalLink className="w-3 h-3" strokeWidth={1.75} />
                        </a>
                      )}
                    </div>
                    {rev.description && (
                      <p className="text-xs text-zinc-700 whitespace-pre-line">
                        {rev.description}
                      </p>
                    )}
                    {rev.admin_note && (
                      <div className="px-3 py-2 rounded-lg bg-[#0071E3]/[0.06] border border-[#0071E3]/15 text-xs text-zinc-800">
                        <span className="font-semibold text-[#0071E3]">
                          Balasan Tim Zevora:{" "}
                        </span>
                        {rev.admin_note}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          </SurfaceCard>
        </div>
      )}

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

      {/* Modal Konfirmasi Transfer Pembayaran */}
      <AdaptiveSheet
        open={Boolean(transferPayment)}
        onOpenChange={(open) => {
          if (!open) setTransferPaymentId(null);
        }}
        title={
          transferPayment
            ? `Konfirmasi Transfer: ${transferPayment.label}`
            : "Konfirmasi Transfer"
        }
        description="Unggah bukti transfer agar tim Zevora dapat segera memverifikasi pembayaran Anda."
        maxWidthClass="max-w-lg"
      >
        {transferPayment && (
          <form onSubmit={handleConfirmTransfer} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-black/[0.03] border border-black/5 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-zinc-500">Total Tagihan Termin</p>
                <p className="text-base font-bold tabular-nums text-zinc-950">
                  {formatCurrency(
                    transferPayment.amount,
                    transferPayment.currency
                  )}
                </p>
              </div>
              {transferPayment.invoice_number && (
                <span className="px-2.5 py-1 rounded-md font-mono text-xs font-semibold bg-white border border-black/10 text-zinc-700">
                  {transferPayment.invoice_number}
                </span>
              )}
            </div>

            {transferError && (
              <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                {transferError}
              </div>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-zinc-700">
                Nama Pengirim / Pemilik Rekening *
              </span>
              <input
                type="text"
                required
                value={transferSenderName}
                onChange={(e) => setTransferSenderName(e.target.value)}
                placeholder="Nama sesuai rekening pengirim"
                className="w-full px-3 py-2 rounded-lg bg-white border border-black/10 text-sm text-zinc-950 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/30"
              />
            </label>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-zinc-700">
                Screenshot / Foto Bukti Transfer
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                <label className="cursor-pointer px-3 py-2 rounded-lg border border-black/10 bg-black/[0.025] hover:bg-black/[0.05] text-xs font-medium text-zinc-800 inline-flex items-center gap-1.5 transition-colors">
                  <ImagePlus className="w-4 h-4 text-[#0071E3]" strokeWidth={1.75} />
                  {transferCompressing
                    ? "Memproses gambar..."
                    : "Pilih File Gambar"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleProofFileChange}
                    className="sr-only"
                  />
                </label>
                {transferProofUrl && (
                  <button
                    type="button"
                    onClick={() => setTransferProofUrl("")}
                    className="px-2.5 py-2 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Hapus Gambar
                  </button>
                )}
              </div>

              {transferProofUrl && transferProofUrl.startsWith("data:image/") && (
                <div className="rounded-lg overflow-hidden border border-black/10 bg-black/[0.02] p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={transferProofUrl}
                    alt="Pratinjau bukti transfer"
                    className="max-h-52 mx-auto rounded-md object-contain"
                  />
                </div>
              )}

              <input
                type="url"
                value={
                  transferProofUrl.startsWith("data:image/")
                    ? ""
                    : transferProofUrl
                }
                onChange={(e) => setTransferProofUrl(e.target.value)}
                placeholder="Atau tempel link gambar bukti transfer (https://...)"
                className="w-full px-3 py-2 rounded-lg bg-white border border-black/10 text-xs text-zinc-950 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/30"
              />
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-zinc-700">
                Catatan Transfer / Bank Tujuan (opsional)
              </span>
              <textarea
                rows={2}
                value={transferNote}
                onChange={(e) => setTransferNote(e.target.value)}
                placeholder="Misal: Transfer via BCA tanggal 1 Des pukul 14:30"
                className="w-full px-3 py-2 rounded-lg bg-white border border-black/10 text-xs text-zinc-950 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/30"
              />
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTransferPaymentId(null)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium bg-black/[0.04] hover:bg-black/[0.08] text-zinc-700"
              >
                Batal
              </button>
              <SpringButton
                type="submit"
                disabled={transferSubmitting || transferCompressing}
              >
                <Check className="w-4 h-4" strokeWidth={1.75} />
                {transferSubmitting
                  ? "Mengirim..."
                  : "Kirim Bukti Pembayaran"}
              </SpringButton>
            </div>
          </form>
        )}
      </AdaptiveSheet>

      {/* Modal Pratinjau Bukti Transfer */}
      <AdaptiveSheet
        open={Boolean(previewProofUrl)}
        onOpenChange={(open) => {
          if (!open) setPreviewProofUrl(null);
        }}
        title="Bukti Transfer Pembayaran"
        description="Bukti pembayaran yang Anda kirimkan ke tim Zevora."
        maxWidthClass="max-w-lg"
      >
        {previewProofUrl && (
          <div className="space-y-4">
            {previewProofUrl.startsWith("data:image/") ? (
              <div className="rounded-lg overflow-hidden border border-black/10 bg-black/[0.02] p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewProofUrl}
                  alt="Bukti transfer pembayaran"
                  className="max-h-[440px] mx-auto rounded-md object-contain"
                />
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-black/[0.03] border border-black/10 text-xs space-y-2">
                <p className="text-zinc-600">Tautan bukti transfer:</p>
                <a
                  href={previewProofUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-[#0071E3] hover:underline break-all"
                >
                  {previewProofUrl}
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                </a>
              </div>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewProofUrl(null)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium bg-black/[0.05] hover:bg-black/[0.1] text-zinc-800"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </AdaptiveSheet>

      {/* Modal Form Konsep & Discovery Website */}
      <AdaptiveSheet
        open={discoverySheetOpen}
        onOpenChange={setDiscoverySheetOpen}
        title={`Konsep & Discovery: ${data.project.name}`}
        description="Ceritakan arahan bisnis, gaya desain, pilihan color palette, struktur halaman, dan website referensi Anda."
        maxWidthClass="max-w-3xl"
      >
        <DiscoveryBriefForm
          mode="client"
          initialBrief={data.project.discovery_brief ?? null}
          defaultSubmitterName={data.project.client_name}
          onSubmit={handleSaveDiscoveryBrief}
          onCancel={() => setDiscoverySheetOpen(false)}
        />
      </AdaptiveSheet>
    </div>
  );
}
