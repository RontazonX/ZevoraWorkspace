"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Check,
  Compass,
  Copy,
  ExternalLink,
  Globe,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "@/context/workspace-context";
import { CustomDatePicker } from "@/components/ui/custom-date-picker";
import { CustomSelect } from "@/components/ui/custom-select";
import { useToast } from "@/components/ui/toast";
import {
  SegmentedControl,
  SpringButton,
  SpringProgressBar,
  SurfaceCard,
} from "@/components/ui/motion-primitives";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/ui/state-views";
import { TaskBoard } from "@/components/tasks/task-board";
import { ProjectPaymentsTab } from "@/components/finance/project-payments-tab";
import { ClientHubTab } from "@/components/projects/client-hub-tab";
import { ProjectDiscoveryTab } from "@/components/projects/project-discovery-tab";
import {
  DISCOVERY_STATUS_MAP,
  isDiscoveryBriefFilled,
} from "@/lib/discovery-presets";
import { SPRING_SNAPPY, TAP_TACTILE } from "@/lib/motion";
import {
  ACCENT_DOT_MAP,
  LINK_CATEGORY_MAP,
  PHASE_MAP,
  type LinkCategory,
  type MilestoneStatus,
  type ProjectPhase,
} from "@/types/zevora";
import {
  calculateProjectProgress,
  cn,
  formatCurrency,
  formatShortDate,
} from "@/lib/utils";

type HubTab =
  | "overview"
  | "discovery"
  | "board"
  | "links"
  | "payments"
  | "client_hub"
  | "portal";

export default function ProjectHubPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { showToast } = useToast();
  const {
    isLoading,
    error,
    retryLoad,
    projects,
    milestones,
    tasks,
    links,
    payments,
    revisions,
    assetRequests,
    openCreateProject,
    openCreateTask,
    openTaskDetail,
    createTask,
    updateProject,
    deleteProject,
    regeneratePortalToken,
    createMilestone,
    updateMilestone,
    deleteMilestone,
    createLink,
    deleteLink,
    createPayment,
    updatePayment,
    deletePayment,
    updateRevision,
    deleteRevision,
    convertRevisionToTask,
    createAssetRequest,
    updateAssetRequest,
    deleteAssetRequest,
  } = useWorkspace();

  const [activeTab, setActiveTab] = useState<HubTab>("overview");
  const [confirmDeleteProject, setConfirmDeleteProject] = useState(false);

  useEffect(() => {
    const tabParam = new URLSearchParams(window.location.search).get("tab");
    const validTabs: HubTab[] = [
      "overview",
      "discovery",
      "board",
      "links",
      "payments",
      "client_hub",
      "portal",
    ];
    if (tabParam && validTabs.includes(tabParam as HubTab)) {
      setActiveTab(tabParam as HubTab);
    }
  }, []);
  const [copiedOverviewHex, setCopiedOverviewHex] = useState<string | null>(
    null
  );

  // Milestone form
  const [msTitle, setMsTitle] = useState("");
  const [msDue, setMsDue] = useState("");

  // Link vault form
  const [linkCategory, setLinkCategory] = useState<LinkCategory>("github");
  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkNotes, setLinkNotes] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Portal website preview draft
  const [previewUrlDraft, setPreviewUrlDraft] = useState("");
  const [previewSaved, setPreviewSaved] = useState(false);

  const project = useMemo(
    () => projects.find((p) => p.slug === params?.slug) || null,
    [projects, params?.slug]
  );

  useEffect(() => {
    setPreviewUrlDraft(project?.portal_preview_url ?? "");
  }, [project?.id, project?.portal_preview_url]);

  const projectMilestones = useMemo(
    () =>
      project ? milestones.filter((m) => m.project_id === project.id) : [],
    [milestones, project]
  );

  const projectTasks = useMemo(
    () => (project ? tasks.filter((t) => t.project_id === project.id) : []),
    [tasks, project]
  );

  const projectLinks = useMemo(
    () => (project ? links.filter((l) => l.project_id === project.id) : []),
    [links, project]
  );

  const projectPayments = useMemo(
    () => (project ? payments.filter((p) => p.project_id === project.id) : []),
    [payments, project]
  );

  const projectRevisions = useMemo(
    () => (project ? revisions.filter((r) => r.project_id === project.id) : []),
    [revisions, project]
  );

  const projectAssets = useMemo(
    () =>
      project ? assetRequests.filter((a) => a.project_id === project.id) : [],
    [assetRequests, project]
  );

  const pendingClientHubCount = useMemo(
    () =>
      projectRevisions.filter(
        (r) => r.status === "open" || r.status === "in_progress"
      ).length +
      projectAssets.filter((a) => a.status === "submitted").length,
    [projectRevisions, projectAssets]
  );

  if (isLoading) {
    return <LoadingState label="Membuka ruang kerja proyek..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={retryLoad} />;
  }

  if (!project) {
    return (
      <EmptyState
        title="Proyek tidak ditemukan"
        description="Tautan proyek mungkin sudah dihapus atau diubah namanya."
        actionLabel="Kembali ke Daftar Proyek"
        onAction={() => router.push("/projects")}
      />
    );
  }

  const doneCount = projectTasks.filter((t) => t.status === "done").length;
  const { pct: progressPct } = calculateProjectProgress(
    project.phase,
    projectTasks,
    projectMilestones
  );

  const totalContract = projectPayments.reduce((s, p) => s + p.amount, 0);
  const totalPaid = projectPayments
    .filter((p) => p.status === "paid")
    .reduce((s, p) => s + p.amount, 0);

  const portalRelativeUrl = `/portal/${project.portal_token}`;

  const copyToClipboard = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      showToast("Tautan berhasil disalin ke clipboard");
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      showToast("Gagal menyalin tautan ke clipboard", "error");
    }
  };

  const handleAddMilestone = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!msTitle.trim()) return;
    await createMilestone({
      project_id: project.id,
      title: msTitle.trim(),
      status: "upcoming",
      due_date: msDue || null,
    });
    setMsTitle("");
    setMsDue("");
    showToast("Milestone baru ditambahkan");
  };

  const handleAddLink = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!linkLabel.trim() || !linkUrl.trim()) return;
    const normalizedUrl = /^https?:\/\//i.test(linkUrl.trim())
      ? linkUrl.trim()
      : `https://${linkUrl.trim()}`;
    await createLink({
      project_id: project.id,
      category: linkCategory,
      label: linkLabel.trim(),
      url: normalizedUrl,
      notes: linkNotes.trim() || undefined,
    });
    setLinkLabel("");
    setLinkUrl("");
    setLinkNotes("");
    showToast("Tautan disimpan ke vault");
  };

  const handleSavePortalPreviewUrl = async (rawUrl?: string) => {
    const candidate = (rawUrl ?? previewUrlDraft).trim();
    const normalized = candidate
      ? /^https?:\/\//i.test(candidate)
        ? candidate
        : `https://${candidate}`
      : null;
    setPreviewUrlDraft(normalized ?? "");
    await updateProject(project.id, {
      portal_preview_url: normalized,
    });
    setPreviewSaved(true);
    showToast("URL preview portal diperbarui");
    setTimeout(() => setPreviewSaved(false), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Header Proyek */}
      <div className="space-y-4">
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          Semua Proyek
        </Link>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={cn(
                  "w-2.5 h-2.5 rounded-full shrink-0",
                  ACCENT_DOT_MAP[project.accent_color]
                )}
                aria-hidden="true"
              />
              <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                {project.client_name}
              </span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                · {formatShortDate(project.target_date)}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-zinc-950 dark:text-white">
              {project.name}
            </h1>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <label htmlFor="hub-phase-select" className="sr-only">
              Ubah fase proyek
            </label>
            <CustomSelect
              id="hub-phase-select"
              ariaLabel="Ubah fase proyek"
              value={project.phase}
              onChange={(val) =>
                void updateProject(project.id, {
                  phase: val as ProjectPhase,
                })
              }
              options={(Object.keys(PHASE_MAP) as ProjectPhase[]).map(
                (key) => ({
                  value: key,
                  label: `Fase: ${PHASE_MAP[key].label}`,
                })
              )}
              className="h-[42px] min-w-[168px] font-semibold bg-white dark:bg-zinc-900"
            />

            <SpringButton
              size="sm"
              variant="secondary"
              onClick={() => openCreateProject(project)}
              className="min-h-[42px]"
            >
              <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              Sunting
            </SpringButton>

            <SpringButton
              size="sm"
              variant="primary"
              onClick={() => openCreateTask(project.id, "todo")}
              className="min-h-[42px]"
            >
              <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              Task Baru
            </SpringButton>
          </div>
        </div>

        {/* Segmented Tabs ala macOS */}
        <SegmentedControl
          layoutId={`project-hub-tabs-${project.id}`}
          ariaLabel="Navigasi bagian proyek"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            {
              value: "overview",
              label: "Overview & Milestone",
              count: projectMilestones.length,
            },
            { value: "discovery", label: "Konsep & Discovery" },
            { value: "board", label: "Task Board", count: projectTasks.length },
            { value: "links", label: "Links Vault", count: projectLinks.length },
            {
              value: "payments",
              label: "Termin & Pembayaran",
              count: projectPayments.length,
            },
            {
              value: "client_hub",
              label: "Revisi & Materi",
              count: pendingClientHubCount,
            },
            { value: "portal", label: "Client Portal" },
          ]}
        />
      </div>

      {/* TAB 1: OVERVIEW & MILESTONES */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-5">
            <SurfaceCard className="p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
                    Progres Proyek
                  </h2>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    {doneCount}/{projectTasks.length} task selesai
                  </p>
                </div>
                <span className="text-2xl font-bold tabular-nums tracking-[-0.02em] text-zinc-950 dark:text-white">
                  {progressPct}%
                </span>
              </div>
              <SpringProgressBar
                value={progressPct}
                tone={progressPct === 100 ? "emerald" : "blue"}
                label={`Progres ${project.name}`}
              />
              {project.description && (
                <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed pt-1">
                  {project.description}
                </p>
              )}
            </SurfaceCard>

            {/* Konsep & Arahan Visual Ringkas */}
            {(() => {
              const brief = project.discovery_brief ?? null;
              const hasBrief = isDiscoveryBriefFilled(brief);
              const statusMeta = brief
                ? DISCOVERY_STATUS_MAP[brief.status]
                : DISCOVERY_STATUS_MAP.draft;

              return (
                <SurfaceCard className="p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                        <Compass
                          className="w-4 h-4 text-[#0071E3]"
                          strokeWidth={1.75}
                        />
                        Konsep & Arahan Visual
                      </h2>
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-md text-[11px] font-medium",
                          statusMeta.badgeClass
                        )}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                    <SpringButton
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => setActiveTab("discovery")}
                    >
                      {hasBrief ? "Buka Konsep Lengkap" : "Isi / Lihat Discovery"}
                    </SpringButton>
                  </div>

                  {!hasBrief || !brief ? (
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      Client belum mengisi brief konsep di Client Portal. Bagikan
                      tautan portal agar client bisa mengisi arahan bisnis, gaya
                      desain, color palette, sitemap, dan referensi website.
                    </p>
                  ) : (
                    <div className="space-y-3.5">
                      {brief.business_overview && (
                        <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 line-clamp-3 leading-relaxed">
                          {brief.business_overview}
                        </p>
                      )}

                      {brief.color_palette.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                            Color Palette (klik untuk copy HEX)
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {brief.color_palette.map((sw) => (
                              <button
                                key={sw.id}
                                type="button"
                                onClick={() => {
                                  if (
                                    typeof navigator !== "undefined" &&
                                    navigator.clipboard
                                  ) {
                                    void navigator.clipboard.writeText(sw.hex);
                                    setCopiedOverviewHex(sw.hex);
                                    setTimeout(
                                      () => setCopiedOverviewHex(null),
                                      1300
                                    );
                                  }
                                }}
                                className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 hover:border-[#0071E3]/40 transition-colors"
                              >
                                <span
                                  className="w-4 h-4 rounded-md border border-black/10 shrink-0"
                                  style={{ backgroundColor: sw.hex }}
                                />
                                <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                                  {sw.name}
                                </span>
                                <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                                  {copiedOverviewHex === sw.hex
                                    ? "Tersalin"
                                    : sw.hex}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5">
                        {brief.design_styles.slice(0, 4).map((style) => (
                          <span
                            key={style}
                            className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#0071E3]/10 text-[#0071E3] dark:text-blue-300"
                          >
                            {style}
                          </span>
                        ))}
                        {brief.website_goals.slice(0, 3).map((goal) => (
                          <span
                            key={goal}
                            className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300"
                          >
                            {goal}
                          </span>
                        ))}
                        {brief.pages_sitemap.length > 0 && (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-black/[0.04] dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-300">
                            {brief.pages_sitemap.length} Halaman
                          </span>
                        )}
                        {brief.reference_sites.length > 0 && (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-black/[0.04] dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-300">
                            {brief.reference_sites.length} Referensi
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </SurfaceCard>
              );
            })()}

            {/* Milestones CRUD */}
            <SurfaceCard className="p-5 sm:p-6 space-y-4">
              <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
                Milestones
              </h2>

              {projectMilestones.length === 0 ? (
                <p className="text-sm text-zinc-600 dark:text-zinc-400 py-3">
                  Belum ada milestone. Tambahkan milestone pertama di bawah ini.
                </p>
              ) : (
                <ul className="space-y-3">
                  {projectMilestones.map((ms) => {
                    const msTasks = projectTasks.filter(
                      (t) => t.milestone_id === ms.id
                    );
                    const msDone = msTasks.filter(
                      (t) => t.status === "done"
                    ).length;
                    const msPct =
                      msTasks.length > 0
                        ? Math.round((msDone / msTasks.length) * 100)
                        : ms.status === "completed"
                          ? 100
                          : 0;

                    return (
                      <li
                        key={ms.id}
                        className="p-4 rounded-lg bg-black/[0.025] dark:bg-white/[0.035] border border-black/5 dark:border-white/10 space-y-2.5"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                              {ms.title}
                            </h3>
                            <p className="text-xs text-zinc-600 dark:text-zinc-400">
                              Target: {formatShortDate(ms.due_date)} · {msDone}/
                              {msTasks.length} task selesai
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <label
                              htmlFor={`ms-status-${ms.id}`}
                              className="sr-only"
                            >
                              Status milestone {ms.title}
                            </label>
                            <CustomSelect
                              id={`ms-status-${ms.id}`}
                              ariaLabel={`Status milestone ${ms.title}`}
                              value={ms.status}
                              onChange={(val) =>
                                void updateMilestone(ms.id, {
                                  status: val as MilestoneStatus,
                                })
                              }
                              align="right"
                              options={[
                                { value: "upcoming", label: "Akan Datang" },
                                { value: "active", label: "Sedang Berjalan" },
                                { value: "completed", label: "Selesai" },
                              ]}
                              className="h-[36px] min-w-[140px] bg-white dark:bg-zinc-900"
                            />

                            <motion.button
                              type="button"
                              aria-label={`Hapus milestone ${ms.title}`}
                              whileTap={TAP_TACTILE}
                              transition={SPRING_SNAPPY}
                              onClick={() => void deleteMilestone(ms.id)}
                              className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-zinc-500 hover:text-red-600 dark:hover:text-red-400"
                            >
                              <Trash2
                                className="w-4 h-4"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            </motion.button>
                          </div>
                        </div>

                        <SpringProgressBar
                          value={msPct}
                          tone={ms.status === "completed" ? "emerald" : "blue"}
                          label={`Progres ${ms.title}`}
                        />
                      </li>
                    );
                  })}
                </ul>
              )}

              <form
                onSubmit={handleAddMilestone}
                className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-black/5 dark:border-white/10"
              >
                <label htmlFor="ms-title-input" className="sr-only">
                  Judul milestone baru
                </label>
                <input
                  id="ms-title-input"
                  type="text"
                  value={msTitle}
                  onChange={(e) => setMsTitle(e.target.value)}
                  placeholder="Tambah milestone baru (contoh: Tahap Integrasi Payment)..."
                  className="flex-1 min-h-[44px] px-3.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
                />
                <label htmlFor="ms-due-input" className="sr-only">
                  Target tanggal milestone
                </label>
                <div className="sm:w-44 shrink-0">
                  <CustomDatePicker
                    id="ms-due-input"
                    value={msDue}
                    onChange={setMsDue}
                    placeholder="Target tanggal"
                  />
                </div>
                <SpringButton type="submit" variant="primary">
                  Tambah
                </SpringButton>
              </form>
            </SurfaceCard>
          </div>

          {/* Sidebar ringkasan proyek */}
          <div className="lg:col-span-4 space-y-5">
            <SurfaceCard className="p-5 space-y-3">
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                Ringkasan Cepat
              </h2>
              <dl className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-zinc-600 dark:text-zinc-400">Mulai</dt>
                  <dd className="font-medium text-zinc-950 dark:text-zinc-50">
                    {formatShortDate(project.start_date)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-zinc-600 dark:text-zinc-400">
                    Target Selesai
                  </dt>
                  <dd className="font-medium text-zinc-950 dark:text-zinc-50">
                    {formatShortDate(project.target_date)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-zinc-600 dark:text-zinc-400">
                    Total Termin
                  </dt>
                  <dd className="font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                    {formatCurrency(totalContract)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-zinc-600 dark:text-zinc-400">
                    Sudah Lunas
                  </dt>
                  <dd className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {formatCurrency(totalPaid)}
                  </dd>
                </div>
              </dl>
            </SurfaceCard>

            <SurfaceCard className="p-5 space-y-3 border-red-200/70 dark:border-red-900/40">
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                Kelola Proyek
              </h2>
              {confirmDeleteProject ? (
                <div className="space-y-2.5">
                  <p className="text-xs text-red-700 dark:text-red-300">
                    Menghapus proyek juga akan menghapus seluruh milestone, task,
                    tautan, dan termin di dalamnya.
                  </p>
                  <div className="flex items-center gap-2">
                    <SpringButton
                      size="sm"
                      variant="ghost"
                      onClick={() => setConfirmDeleteProject(false)}
                    >
                      Batal
                    </SpringButton>
                    <SpringButton
                      size="sm"
                      variant="danger"
                      onClick={async () => {
                        await deleteProject(project.id);
                        router.push("/projects");
                      }}
                    >
                      Hapus Permanen
                    </SpringButton>
                  </div>
                </div>
              ) : (
                <SpringButton
                  size="sm"
                  variant="ghost"
                  onClick={() => setConfirmDeleteProject(true)}
                  className="text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
                >
                  <Trash2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  Hapus Proyek Ini
                </SpringButton>
              )}
            </SurfaceCard>
          </div>
        </div>
      )}

      {/* TAB: KONSEP & DISCOVERY */}
      {activeTab === "discovery" && (
        <ProjectDiscoveryTab
          project={project}
          projectTasks={projectTasks}
          updateProject={updateProject}
          createTask={createTask}
          onGoToPortalTab={() => setActiveTab("portal")}
        />
      )}

      {/* TAB 2: TASK BOARD */}
      {activeTab === "board" && (
        <TaskBoard tasks={projectTasks} projectId={project.id} />
      )}

      {/* TAB 3: QUICK LINKS VAULT */}
      {activeTab === "links" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-3">
            {projectLinks.length === 0 ? (
              <EmptyState
                title="Vault tautan masih kosong"
                description="Simpan URL GitHub, Figma, Staging, dan Production di sini agar ketiga founder tidak perlu mencari link di chat."
              />
            ) : (
              projectLinks.map((item) => (
                <SurfaceCard
                  key={item.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-black/[0.05] dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-300">
                        {LINK_CATEGORY_MAP[item.category]}
                      </span>
                      <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50 truncate">
                        {item.label}
                      </h3>
                    </div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 truncate">
                      {item.url}
                    </p>
                    {item.notes && (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {item.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <SpringButton
                      size="sm"
                      variant="secondary"
                      onClick={() => void copyToClipboard(item.id, item.url)}
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Disalin
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Salin
                        </>
                      )}
                    </SpringButton>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Buka ${item.label} di tab baru`}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg bg-black/[0.05] hover:bg-black/10 dark:bg-white/[0.08] dark:hover:bg-white/15 text-zinc-800 dark:text-zinc-200"
                    >
                      <ExternalLink
                        className="w-4 h-4"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </a>
                    <motion.button
                      type="button"
                      aria-label={`Hapus tautan ${item.label}`}
                      whileTap={TAP_TACTILE}
                      transition={SPRING_SNAPPY}
                      onClick={() => void deleteLink(item.id)}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-zinc-500 hover:text-red-600 dark:hover:text-red-400"
                    >
                      <Trash2
                        className="w-4 h-4"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </motion.button>
                  </div>
                </SurfaceCard>
              ))
            )}
          </div>

          <SurfaceCard className="lg:col-span-5 p-5 sm:p-6 h-fit space-y-4">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              Simpan Tautan Baru
            </h2>
            <form onSubmit={handleAddLink} className="space-y-3.5">
              <div className="space-y-1.5">
                <label
                  htmlFor="link-cat"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Kategori
                </label>
                <CustomSelect
                  id="link-cat"
                  ariaLabel="Kategori tautan"
                  value={linkCategory}
                  onChange={(val) => setLinkCategory(val as LinkCategory)}
                  options={(Object.keys(LINK_CATEGORY_MAP) as LinkCategory[]).map(
                    (cat) => ({
                      value: cat,
                      label: LINK_CATEGORY_MAP[cat],
                    })
                  )}
                  className="w-full h-[44px] text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="link-label"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Nama Tautan
                </label>
                <input
                  id="link-label"
                  type="text"
                  required
                  value={linkLabel}
                  onChange={(e) => setLinkLabel(e.target.value)}
                  placeholder="Contoh: Staging Vercel Preview"
                  className="w-full min-h-[44px] px-3.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="link-url"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  URL
                </label>
                <input
                  id="link-url"
                  type="url"
                  required
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full min-h-[44px] px-3.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="link-notes"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Catatan (Opsional)
                </label>
                <input
                  id="link-notes"
                  type="text"
                  value={linkNotes}
                  onChange={(e) => setLinkNotes(e.target.value)}
                  placeholder="Branch aktif atau keterangan akses..."
                  className="w-full min-h-[44px] px-3.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
                />
              </div>

              <SpringButton type="submit" variant="primary" className="w-full">
                Simpan ke Vault
              </SpringButton>
            </form>
          </SurfaceCard>
        </div>
      )}

      {/* TAB 4: TERMIN & PEMBAYARAN */}
      {activeTab === "payments" && (
        <ProjectPaymentsTab
          project={project}
          projectPayments={projectPayments}
          createPayment={createPayment}
          updatePayment={updatePayment}
          deletePayment={deletePayment}
        />
      )}

      {/* TAB 5: REVISI & KEBUTUHAN MATERI CLIENT */}
      {activeTab === "client_hub" && (
        <ClientHubTab
          project={project}
          projectRevisions={projectRevisions}
          projectAssets={projectAssets}
          updateProject={updateProject}
          updateRevision={updateRevision}
          deleteRevision={deleteRevision}
          convertRevisionToTask={convertRevisionToTask}
          createAssetRequest={createAssetRequest}
          updateAssetRequest={updateAssetRequest}
          deleteAssetRequest={deleteAssetRequest}
          openTaskDetail={openTaskDetail}
        />
      )}

      {/* TAB 6: CLIENT PROGRESS PORTAL */}
      {activeTab === "portal" && (
        <SurfaceCard className="p-6 max-w-2xl space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#0071E3]/10 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF] flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
                Client Progress Portal (Read-Only)
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Bagikan tautan publik yang aman agar client dapat memantau
                milestone dan progres task tanpa perlu login. Komentar internal
                dan vault tautan tetap tersembunyi.
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-black/5 dark:border-white/10">
            <label className="flex items-center justify-between gap-4 p-4 rounded-lg bg-black/[0.025] dark:bg-white/[0.035]">
              <div>
                <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  Aktifkan Portal Client
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  Jika dimatikan, tautan portal akan menampilkan halaman tidak
                  aktif.
                </p>
              </div>
              <input
                type="checkbox"
                role="switch"
                checked={project.portal_enabled}
                onChange={(e) =>
                  void updateProject(project.id, {
                    portal_enabled: e.target.checked,
                  })
                }
                className="w-5 h-5 accent-[#0071E3]"
              />
            </label>

            <label className="flex items-center justify-between gap-4 p-4 rounded-lg bg-black/[0.025] dark:bg-white/[0.035]">
              <div>
                <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  Tampilkan Status Termin di Portal
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  Menampilkan daftar termin, invoice, dan sisa kekurangan pembayaran kepada client.
                </p>
              </div>
              <input
                type="checkbox"
                role="switch"
                checked={project.show_payments_in_portal}
                onChange={(e) =>
                  void updateProject(project.id, {
                    show_payments_in_portal: e.target.checked,
                  })
                }
                className="w-5 h-5 accent-[#0071E3]"
              />
            </label>

            <label className="flex items-center justify-between gap-4 p-4 rounded-lg bg-black/[0.025] dark:bg-white/[0.035]">
              <div>
                <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  Izinkan Preview Website di Portal
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  Jika diaktifkan, client dapat melihat pratinjau langsung website (staging/production) di halaman portal.
                </p>
              </div>
              <input
                type="checkbox"
                role="switch"
                checked={Boolean(project.show_preview_in_portal)}
                onChange={(e) =>
                  void updateProject(project.id, {
                    show_preview_in_portal: e.target.checked,
                  })
                }
                className="w-5 h-5 accent-[#0071E3]"
              />
            </label>

            {project.show_preview_in_portal && (
              <div className="rounded-lg bg-black/[0.025] dark:bg-white/[0.035] border border-black/5 dark:border-white/10 p-4 space-y-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="portal-preview-url"
                    className="block text-xs font-semibold text-zinc-800 dark:text-zinc-200"
                  >
                    URL Preview Website untuk Client
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      id="portal-preview-url"
                      type="url"
                      value={previewUrlDraft}
                      onChange={(e) => setPreviewUrlDraft(e.target.value)}
                      placeholder="https://staging-client.vercel.app"
                      className="flex-1 min-h-[42px] px-3.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
                    />
                    <SpringButton
                      type="button"
                      variant="secondary"
                      onClick={() => void handleSavePortalPreviewUrl()}
                      className="min-h-[42px] shrink-0"
                    >
                      {previewSaved ? (
                        <>
                          <Check
                            className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          Tersimpan
                        </>
                      ) : (
                        "Simpan URL"
                      )}
                    </SpringButton>
                  </div>
                </div>

                {projectLinks.some(
                  (l) => l.category === "staging" || l.category === "production"
                ) && (
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                      Pilih cepat dari Vault Tautan:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {projectLinks
                        .filter(
                          (l) =>
                            l.category === "staging" ||
                            l.category === "production"
                        )
                        .map((link) => (
                          <button
                            key={link.id}
                            type="button"
                            onClick={() =>
                              void handleSavePortalPreviewUrl(link.url)
                            }
                            className={cn(
                              "px-2.5 py-1 rounded-md text-xs font-medium border transition-colors",
                              previewUrlDraft.trim() === link.url.trim()
                                ? "bg-[#0071E3]/10 border-[#0071E3]/30 text-[#0071E3] dark:text-[#0A84FF]"
                                : "bg-white/80 dark:bg-zinc-950/80 border-black/10 dark:border-white/15 text-zinc-700 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10"
                            )}
                          >
                            {LINK_CATEGORY_MAP[link.category]}: {link.label}
                          </button>
                        ))}
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Jika dikosongkan, portal otomatis memakai tautan Staging atau Production pertama dari Vault Tautan proyek ini (jika ada).
                </p>
              </div>
            )}

            <div className="p-4 rounded-lg bg-black/[0.025] dark:bg-white/[0.035] space-y-3">
              <label className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                    Izinkan Pengajuan Revisi Client
                  </p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    Client dapat mengirim permintaan revisi dan menyetujui deliverable di portal.
                  </p>
                </div>
                <input
                  type="checkbox"
                  role="switch"
                  checked={project.allow_client_revisions !== false}
                  onChange={(e) =>
                    void updateProject(project.id, {
                      allow_client_revisions: e.target.checked,
                    })
                  }
                  className="w-5 h-5 accent-[#0071E3]"
                />
              </label>

              {project.allow_client_revisions !== false && (
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-black/5 dark:border-white/10">
                  <label
                    htmlFor="portal-revision-limit"
                    className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    Kuota Revisi Client (0 = Tanpa Batas)
                  </label>
                  <input
                    id="portal-revision-limit"
                    type="number"
                    min={0}
                    max={99}
                    value={
                      typeof project.revision_limit === "number"
                        ? project.revision_limit
                        : 3
                    }
                    onChange={(e) =>
                      void updateProject(project.id, {
                        revision_limit: Math.max(
                          0,
                          Number(e.target.value) || 0
                        ),
                      })
                    }
                    className="w-24 min-h-[38px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-xs tabular-nums text-zinc-950 dark:text-zinc-50"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Tautan Portal Khusus Client
            </span>
            <div className="flex flex-col sm:flex-row gap-2">
              <code className="flex-1 min-h-[44px] px-4 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] border border-black/5 dark:border-white/10 text-xs flex items-center text-zinc-800 dark:text-zinc-200 overflow-x-auto">
                {portalRelativeUrl}
              </code>
              <SpringButton
                variant="secondary"
                onClick={() => {
                  const full =
                    typeof window !== "undefined"
                      ? `${window.location.origin}${portalRelativeUrl}`
                      : portalRelativeUrl;
                  void copyToClipboard("portal-url", full);
                }}
              >
                {copiedId === "portal-url" ? (
                  <>
                    <Check className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    Salin Link
                  </>
                )}
              </SpringButton>
              <Link
                href={portalRelativeUrl}
                target="_blank"
                className="min-h-[44px] px-4 rounded-lg bg-[#0071E3] hover:bg-[#0062C4] text-white text-sm font-medium inline-flex items-center justify-center gap-1.5"
              >
                Pratinjau
                <ExternalLink className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="pt-2 border-t border-black/5 dark:border-white/10">
            <SpringButton
              size="sm"
              variant="ghost"
              onClick={() => void regeneratePortalToken(project.id)}
            >
              <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              Buat Ulang Token Tautan
            </SpringButton>
          </div>
        </SurfaceCard>
      )}
    </div>
  );
}
