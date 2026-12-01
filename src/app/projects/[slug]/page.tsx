"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "@/context/workspace-context";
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
import { SPRING_SNAPPY, TAP_TACTILE } from "@/lib/motion";
import {
  ACCENT_DOT_MAP,
  LINK_CATEGORY_MAP,
  PAYMENT_STATUS_MAP,
  PHASE_MAP,
  type LinkCategory,
  type MilestoneStatus,
  type PaymentStatus,
  type ProjectPhase,
} from "@/types/zevora";
import { cn, formatCurrency, formatShortDate } from "@/lib/utils";

type HubTab = "overview" | "board" | "links" | "payments" | "portal";

export default function ProjectHubPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const {
    isLoading,
    error,
    retryLoad,
    projects,
    milestones,
    tasks,
    links,
    payments,
    openCreateProject,
    openCreateTask,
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
  } = useWorkspace();

  const [activeTab, setActiveTab] = useState<HubTab>("overview");
  const [confirmDeleteProject, setConfirmDeleteProject] = useState(false);

  // Milestone form
  const [msTitle, setMsTitle] = useState("");
  const [msDue, setMsDue] = useState("");

  // Link vault form
  const [linkCategory, setLinkCategory] = useState<LinkCategory>("github");
  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkNotes, setLinkNotes] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Payment termin form
  const [payLabel, setPayLabel] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payStatus, setPayStatus] = useState<PaymentStatus>("unpaid");
  const [payDue, setPayDue] = useState("");
  const [payNotes, setPayNotes] = useState("");

  const project = useMemo(
    () => projects.find((p) => p.slug === params?.slug) || null,
    [projects, params?.slug]
  );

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
  const progressPct =
    projectTasks.length > 0
      ? Math.round((doneCount / projectTasks.length) * 100)
      : 0;

  const totalContract = projectPayments.reduce((s, p) => s + p.amount, 0);
  const totalPaid = projectPayments
    .filter((p) => p.status === "paid")
    .reduce((s, p) => s + p.amount, 0);
  const totalRemaining = Math.max(0, totalContract - totalPaid);

  const portalRelativeUrl = `/portal/${project.portal_token}`;

  const copyToClipboard = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Abaikan jika browser menolak akses clipboard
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
  };

  const handleAddPayment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!payLabel.trim()) return;
    const numericAmount = Number(payAmount.replace(/[^0-9.]/g, "")) || 0;
    await createPayment({
      project_id: project.id,
      label: payLabel.trim(),
      amount: numericAmount,
      currency: "IDR",
      status: payStatus,
      due_date: payDue || null,
      notes: payNotes.trim() || undefined,
    });
    setPayLabel("");
    setPayAmount("");
    setPayStatus("unpaid");
    setPayDue("");
    setPayNotes("");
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
            <select
              id="hub-phase-select"
              value={project.phase}
              onChange={(e) =>
                void updateProject(project.id, {
                  phase: e.target.value as ProjectPhase,
                })
              }
              className="min-h-[42px] px-3.5 rounded-full bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/15 text-xs font-semibold text-zinc-900 dark:text-zinc-100"
            >
              {(Object.keys(PHASE_MAP) as ProjectPhase[]).map((key) => (
                <option key={key} value={key}>
                  Fase: {PHASE_MAP[key].label}
                </option>
              ))}
            </select>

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
            { value: "board", label: "Task Board", count: projectTasks.length },
            { value: "links", label: "Links Vault", count: projectLinks.length },
            {
              value: "payments",
              label: "Termin & Pembayaran",
              count: projectPayments.length,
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
                        className="p-4 rounded-2xl bg-black/[0.025] dark:bg-white/[0.035] border border-black/5 dark:border-white/10 space-y-2.5"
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
                            <select
                              id={`ms-status-${ms.id}`}
                              value={ms.status}
                              onChange={(e) =>
                                void updateMilestone(ms.id, {
                                  status: e.target.value as MilestoneStatus,
                                })
                              }
                              className="min-h-[36px] px-3 rounded-full text-xs font-medium bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/15 text-zinc-900 dark:text-zinc-100"
                            >
                              <option value="upcoming">Akan Datang</option>
                              <option value="active">Sedang Berjalan</option>
                              <option value="completed">Selesai</option>
                            </select>

                            <motion.button
                              type="button"
                              aria-label={`Hapus milestone ${ms.title}`}
                              whileTap={TAP_TACTILE}
                              transition={SPRING_SNAPPY}
                              onClick={() => void deleteMilestone(ms.id)}
                              className="w-9 h-9 inline-flex items-center justify-center rounded-full text-zinc-500 hover:text-red-600 dark:hover:text-red-400"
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
                  className="flex-1 min-h-[44px] px-3.5 rounded-full bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
                />
                <label htmlFor="ms-due-input" className="sr-only">
                  Target tanggal milestone
                </label>
                <input
                  id="ms-due-input"
                  type="date"
                  value={msDue}
                  onChange={(e) => setMsDue(e.target.value)}
                  className="min-h-[44px] px-3.5 rounded-full bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
                />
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
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-black/[0.05] dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-300">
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
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-full bg-black/[0.05] hover:bg-black/10 dark:bg-white/[0.08] dark:hover:bg-white/15 text-zinc-800 dark:text-zinc-200"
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
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-full text-zinc-500 hover:text-red-600 dark:hover:text-red-400"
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
                <select
                  id="link-cat"
                  value={linkCategory}
                  onChange={(e) =>
                    setLinkCategory(e.target.value as LinkCategory)
                  }
                  className="w-full min-h-[44px] px-3 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
                >
                  {(Object.keys(LINK_CATEGORY_MAP) as LinkCategory[]).map(
                    (cat) => (
                      <option key={cat} value={cat}>
                        {LINK_CATEGORY_MAP[cat]}
                      </option>
                    )
                  )}
                </select>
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
                  className="w-full min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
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
                  className="w-full min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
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
                  className="w-full min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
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
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <SurfaceCard className="p-5 space-y-1">
              <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Total Nilai Termin
              </p>
              <p className="text-xl font-bold tabular-nums tracking-[-0.02em] text-zinc-950 dark:text-white">
                {formatCurrency(totalContract)}
              </p>
            </SurfaceCard>
            <SurfaceCard className="p-5 space-y-1">
              <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Sudah Lunas
              </p>
              <p className="text-xl font-bold tabular-nums tracking-[-0.02em] text-emerald-700 dark:text-emerald-400">
                {formatCurrency(totalPaid)}
              </p>
            </SurfaceCard>
            <SurfaceCard className="p-5 space-y-1">
              <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Sisa Tagihan
              </p>
              <p className="text-xl font-bold tabular-nums tracking-[-0.02em] text-zinc-950 dark:text-white">
                {formatCurrency(totalRemaining)}
              </p>
            </SurfaceCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 space-y-3">
              {projectPayments.length === 0 ? (
                <EmptyState
                  title="Belum ada jadwal termin"
                  description="Tambahkan DP, Termin 1, hingga Pelunasan untuk memantau arus kas proyek ini."
                />
              ) : (
                projectPayments.map((pay) => (
                  <SurfaceCard
                    key={pay.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                          {pay.label}
                        </h3>
                        <span
                          className={cn(
                            "px-2.5 py-0.5 rounded-full text-[11px] font-medium",
                            PAYMENT_STATUS_MAP[pay.status].badgeClass
                          )}
                        >
                          {PAYMENT_STATUS_MAP[pay.status].label}
                        </span>
                      </div>
                      <p className="text-base font-bold tabular-nums text-zinc-950 dark:text-white">
                        {formatCurrency(pay.amount, pay.currency)}
                      </p>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400">
                        Jatuh tempo: {formatShortDate(pay.due_date)}
                        {pay.notes ? ` · ${pay.notes}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <label htmlFor={`pay-stat-${pay.id}`} className="sr-only">
                        Status pembayaran {pay.label}
                      </label>
                      <select
                        id={`pay-stat-${pay.id}`}
                        value={pay.status}
                        onChange={(e) =>
                          void updatePayment(pay.id, {
                            status: e.target.value as PaymentStatus,
                          })
                        }
                        className="min-h-[38px] px-3 rounded-full text-xs font-medium bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-zinc-900 dark:text-zinc-100"
                      >
                        <option value="unpaid">Belum Ditagih</option>
                        <option value="invoiced">Menunggu Transfer</option>
                        <option value="paid">Lunas</option>
                      </select>

                      <motion.button
                        type="button"
                        aria-label={`Hapus termin ${pay.label}`}
                        whileTap={TAP_TACTILE}
                        transition={SPRING_SNAPPY}
                        onClick={() => void deletePayment(pay.id)}
                        className="w-9 h-9 inline-flex items-center justify-center rounded-full text-zinc-500 hover:text-red-600 dark:hover:text-red-400"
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
                Tambah Termin Pembayaran
              </h2>
              <form onSubmit={handleAddPayment} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="pay-label"
                    className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    Nama Termin
                  </label>
                  <input
                    id="pay-label"
                    type="text"
                    required
                    value={payLabel}
                    onChange={(e) => setPayLabel(e.target.value)}
                    placeholder="Contoh: DP 30%, Termin 1, atau Pelunasan"
                    className="w-full min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="pay-amount"
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Nominal (IDR)
                    </label>
                    <input
                      id="pay-amount"
                      type="number"
                      min={0}
                      step={50000}
                      required
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      placeholder="5000000"
                      className="w-full min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm tabular-nums text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="pay-status"
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Status Awal
                    </label>
                    <select
                      id="pay-status"
                      value={payStatus}
                      onChange={(e) =>
                        setPayStatus(e.target.value as PaymentStatus)
                      }
                      className="w-full min-h-[44px] px-3 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
                    >
                      <option value="unpaid">Belum Ditagih</option>
                      <option value="invoiced">Menunggu Transfer</option>
                      <option value="paid">Lunas</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="pay-due"
                    className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    Jatuh Tempo
                  </label>
                  <input
                    id="pay-due"
                    type="date"
                    value={payDue}
                    onChange={(e) => setPayDue(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="pay-notes"
                    className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    Catatan (Opsional)
                  </label>
                  <input
                    id="pay-notes"
                    type="text"
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    placeholder="Nomor invoice atau syarat pencairan..."
                    className="w-full min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
                  />
                </div>

                <SpringButton type="submit" variant="primary" className="w-full">
                  Simpan Termin
                </SpringButton>
              </form>
            </SurfaceCard>
          </div>
        </div>
      )}

      {/* TAB 5: CLIENT PROGRESS PORTAL */}
      {activeTab === "portal" && (
        <SurfaceCard className="p-6 max-w-2xl space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#0071E3]/10 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF] flex items-center justify-center shrink-0">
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
            <label className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-black/[0.025] dark:bg-white/[0.035]">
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

            <label className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-black/[0.025] dark:bg-white/[0.035]">
              <div>
                <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  Tampilkan Status Termin di Portal
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  Menampilkan daftar termin dan status pembayaran kepada client.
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
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Tautan Portal Khusus Client
            </span>
            <div className="flex flex-col sm:flex-row gap-2">
              <code className="flex-1 min-h-[44px] px-4 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/5 dark:border-white/10 text-xs flex items-center text-zinc-800 dark:text-zinc-200 overflow-x-auto">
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
                className="min-h-[44px] px-4 rounded-full bg-[#0071E3] hover:bg-[#0062C4] text-white text-sm font-medium inline-flex items-center justify-center gap-1.5"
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
