"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BellRing,
  Calendar,
  CheckCircle2,
  Clock,
  FolderKanban,
  Plus,
} from "lucide-react";
import { useWorkspace } from "@/context/workspace-context";
import {
  AvatarInitials,
  SpringButton,
  SpringProgressBar,
  SurfaceCard,
} from "@/components/ui/motion-primitives";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/ui/state-views";
import { SPRING_SNAPPY, TAP_TACTILE } from "@/lib/motion";
import {
  ACCENT_DOT_MAP,
  PHASE_MAP,
  PRIORITY_MAP,
  TASK_STATUS_LIST,
} from "@/types/zevora";
import {
  calculateProjectProgress,
  cn,
  formatRelativeTime,
  formatShortDate,
  getFirstName,
} from "@/lib/utils";

export default function TodayDashboardPage() {
  const {
    isLoading,
    error,
    retryLoad,
    profiles,
    activeProfile,
    projects,
    milestones,
    tasks,
    payments,
    revisions,
    assetRequests,
    activities,
    openTaskDetail,
    openCreateTask,
    openCreateProject,
    moveTaskStatus,
  } = useWorkspace();

  const todayFormatted = useMemo(() => {
    return new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date());
  }, []);

  const myActiveTasks = useMemo(
    () =>
      tasks.filter(
        (t) => t.assignee_id === activeProfile.id && t.status !== "done"
      ),
    [tasks, activeProfile.id]
  );

  const clientReviewTasks = useMemo(
    () => tasks.filter((t) => t.status === "client_review"),
    [tasks]
  );

  if (isLoading) {
    return <LoadingState label="Menyiapkan ringkasan hari ini..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={retryLoad} />;
  }

  return (
    <div className="space-y-6">
      {/* Header salam harian */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
            {todayFormatted}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-zinc-950 dark:text-white">
            Halo, {getFirstName(activeProfile.full_name)}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {myActiveTasks.length > 0
              ? `${myActiveTasks.length} task aktif`
              : "Tidak ada task aktif"}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <SpringButton
            variant="secondary"
            onClick={() => openCreateProject(null)}
          >
            <FolderKanban className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            Proyek Baru
          </SpringButton>
          <SpringButton variant="primary" onClick={() => openCreateTask()}>
            <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            Task Baru
          </SpringButton>
        </div>
      </section>

      {/* Area keputusan utama: Fokus Saya & Antrean Client Review */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <SurfaceCard className="lg:col-span-7 h-full p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              Fokus Hari Ini
            </h2>
            <Link
              href="/tasks"
              className="text-xs font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline inline-flex items-center gap-1"
            >
              Semua task
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>

          {myActiveTasks.length === 0 ? (
            <div className="rounded-lg bg-black/[0.025] dark:bg-white/[0.03] border border-dashed border-black/10 dark:border-white/10 p-6 text-center space-y-2">
              <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                Daftar fokus kamu sedang bersih
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Ambil task dari papan proyek atau buat task baru untuk hari ini.
              </p>
              <div className="pt-1">
                <SpringButton
                  size="sm"
                  variant="secondary"
                  onClick={() => openCreateTask()}
                >
                  Tambah Task
                </SpringButton>
              </div>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {myActiveTasks.map((task) => {
                const proj = projects.find((p) => p.id === task.project_id);
                const statusIdx = TASK_STATUS_LIST.findIndex(
                  (s) => s.value === task.status
                );
                const statusMeta = TASK_STATUS_LIST[statusIdx];
                const nextStatus =
                  statusIdx < TASK_STATUS_LIST.length - 1
                    ? TASK_STATUS_LIST[statusIdx + 1]
                    : null;

                return (
                  <li
                    key={task.id}
                    className="p-3.5 rounded-lg bg-black/[0.025] dark:bg-white/[0.035] border border-black/5 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {proj && (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                            <span
                              className={cn(
                                "w-2 h-2 rounded-full",
                                ACCENT_DOT_MAP[proj.accent_color]
                              )}
                              aria-hidden="true"
                            />
                            {proj.client_name}
                          </span>
                        )}
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-md text-[11px] font-medium",
                            statusMeta?.badgeClass
                          )}
                        >
                          {statusMeta?.label}
                        </span>
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-md text-[11px] font-medium",
                            PRIORITY_MAP[task.priority].badgeClass
                          )}
                        >
                          {PRIORITY_MAP[task.priority].label}
                        </span>
                      </div>

                      <motion.button
                        type="button"
                        whileTap={TAP_TACTILE}
                        transition={SPRING_SNAPPY}
                        onClick={() => openTaskDetail(task.id)}
                        className="text-left text-sm font-semibold text-zinc-950 dark:text-zinc-50 hover:text-[#0071E3] dark:hover:text-[#0A84FF]"
                      >
                        {task.title}
                      </motion.button>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {task.due_date && (
                        <span className="text-xs text-zinc-600 dark:text-zinc-400 inline-flex items-center gap-1">
                          <Calendar
                            className="w-3.5 h-3.5"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          {formatShortDate(task.due_date)}
                        </span>
                      )}
                      {nextStatus && (
                        <SpringButton
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            void moveTaskStatus(task.id, nextStatus.value)
                          }
                        >
                          Ke {nextStatus.shortLabel}
                        </SpringButton>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </SurfaceCard>

        {/* Antrean Client Review */}
        <SurfaceCard className="lg:col-span-5 h-full p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              Client Review
            </h2>
            <span className="inline-flex items-center h-6 px-2.5 rounded-md text-xs font-semibold tabular-nums bg-purple-50 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300">
              {clientReviewTasks.length}
            </span>
          </div>

          {clientReviewTasks.length === 0 ? (
            <div className="rounded-lg bg-black/[0.025] dark:bg-white/[0.03] border border-dashed border-black/10 dark:border-white/10 p-6 text-center space-y-1.5">
              <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                Tidak ada task di tahap Client Review
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Geser task yang sudah masuk staging ke kolom Client Review agar
                mudah dipantau bersama.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {clientReviewTasks.map((task) => {
                const proj = projects.find((p) => p.id === task.project_id);
                const assigneeIdx = profiles.findIndex(
                  (p) => p.id === task.assignee_id
                );
                const assignee = assigneeIdx >= 0 ? profiles[assigneeIdx] : null;
                return (
                  <li
                    key={task.id}
                    className="p-3.5 rounded-lg bg-black/[0.025] dark:bg-white/[0.035] border border-black/5 dark:border-white/10 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400 truncate">
                        {proj?.client_name || "Proyek"}
                      </span>
                      {assignee && (
                        <AvatarInitials
                          name={assignee.full_name}
                          index={assigneeIdx}
                          size="xs"
                        />
                      )}
                    </div>
                    <motion.button
                      type="button"
                      whileTap={TAP_TACTILE}
                      transition={SPRING_SNAPPY}
                      onClick={() => openTaskDetail(task.id)}
                      className="text-left text-sm font-semibold text-zinc-950 dark:text-zinc-50 hover:text-[#0071E3] dark:hover:text-[#0A84FF]"
                    >
                      {task.title}
                    </motion.button>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-zinc-600 dark:text-zinc-400">
                        {task.due_date
                          ? `Target ${formatShortDate(task.due_date)}`
                          : "Tanpa tenggat"}
                      </span>
                      <SpringButton
                        size="sm"
                        variant="secondary"
                        onClick={() => void moveTaskStatus(task.id, "done")}
                      >
                        <CheckCircle2
                          className="w-3.5 h-3.5"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        Tandai Done
                      </SpringButton>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </SurfaceCard>
      </section>

      {/* Inbox Perlu Tindak Lanjut Client */}
      {(() => {
        const projectById = new Map(projects.map((p) => [p.id, p]));
        const followUps: Array<{
          id: string;
          slug: string;
          tab: "payments" | "client_hub" | "discovery";
          clientName: string;
          projectName: string;
          badge: string;
          badgeClass: string;
          title: string;
          meta: string;
        }> = [];

        for (const pay of payments) {
          if (pay.status === "invoiced" && pay.transfer_proof_url) {
            const proj = projectById.get(pay.project_id);
            if (!proj) continue;
            followUps.push({
              id: `pay-${pay.id}`,
              slug: proj.slug,
              tab: "payments",
              clientName: proj.client_name,
              projectName: proj.name,
              badge: "Verifikasi Transfer",
              badgeClass:
                "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
              title: pay.label,
              meta: pay.transfer_sender_name
                ? `Pengirim: ${pay.transfer_sender_name}`
                : "Client mengunggah bukti transfer",
            });
          }
        }

        for (const rev of revisions) {
          if (rev.status === "open") {
            const proj = projectById.get(rev.project_id);
            if (!proj) continue;
            followUps.push({
              id: `rev-${rev.id}`,
              slug: proj.slug,
              tab: "client_hub",
              clientName: proj.client_name,
              projectName: proj.name,
              badge: "Revisi Client",
              badgeClass:
                "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
              title: rev.title,
              meta: rev.page_section || "Catatan revisi dari Client Portal",
            });
          }
        }

        for (const asset of assetRequests) {
          if (asset.status === "submitted") {
            const proj = projectById.get(asset.project_id);
            if (!proj) continue;
            followUps.push({
              id: `asset-${asset.id}`,
              slug: proj.slug,
              tab: "client_hub",
              clientName: proj.client_name,
              projectName: proj.name,
              badge: "Materi Dikirim",
              badgeClass:
                "bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
              title: asset.title,
              meta: "Perlu ditinjau dan disetujui",
            });
          }
        }

        for (const proj of projects) {
          if (proj.discovery_brief?.status === "submitted") {
            followUps.push({
              id: `disc-${proj.id}`,
              slug: proj.slug,
              tab: "discovery",
              clientName: proj.client_name,
              projectName: proj.name,
              badge: "Konsep Dikirim",
              badgeClass:
                "bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300",
              title: "Konsep & Discovery Website",
              meta: "Client menunggu review & konfirmasi arahan",
            });
          }
        }

        return (
          <SurfaceCard className="p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BellRing
                  className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
                  Perlu Tindak Lanjut Client
                </h2>
              </div>
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
                {followUps.length} item aktif
              </span>
            </div>

            {followUps.length === 0 ? (
              <p className="text-xs text-zinc-600 dark:text-zinc-400 py-2">
                Semua bukti transfer, revisi, materi, dan konsep client sudah ditindaklanjuti.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {followUps.slice(0, 6).map((item) => (
                  <Link
                    key={item.id}
                    href={`/projects/${item.slug}?tab=${item.tab}`}
                    className="group p-3.5 rounded-lg bg-black/[0.025] dark:bg-white/[0.035] border border-black/5 dark:border-white/10 hover:border-[#0071E3]/40 dark:hover:border-[#0A84FF]/40 transition-colors flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400 truncate">
                          {item.clientName}
                        </span>
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-md text-[10px] font-semibold shrink-0",
                            item.badgeClass
                          )}
                        >
                          {item.badge}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50 group-hover:text-[#0071E3] dark:group-hover:text-[#0A84FF] truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                        {item.meta}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0071E3] dark:text-[#0A84FF]">
                      Tindak lanjuti
                      <ArrowRight
                        className="w-3 h-3"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </SurfaceCard>
        );
      })()}

      {/* Pulse Tim Zevora (3 Founder) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
            Tim Zevora
          </h2>
          <Link
            href="/team"
            className="text-xs font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline inline-flex items-center gap-1"
          >
            Detail tim
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
          {profiles.map((founder, idx) => {
            const activeTasks = tasks.filter(
              (t) => t.assignee_id === founder.id && t.status !== "done"
            );
            const activePoints = activeTasks.reduce(
              (sum, t) => sum + t.effort_points,
              0
            );
            const loadPct = Math.round(
              (activePoints / Math.max(1, founder.weekly_capacity_points)) * 100
            );
            const loadTone =
              loadPct >= 90 ? "red" : loadPct >= 65 ? "amber" : "emerald";
            const loadLabel =
              loadPct >= 90 ? "Padat" : loadPct >= 65 ? "Seimbang" : "Tersedia";

            return (
              <SurfaceCard
                key={founder.id}
                className="h-full p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <AvatarInitials
                      name={founder.full_name}
                      index={idx}
                      size="md"
                    />
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50 truncate">
                        {founder.full_name}
                      </h3>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 truncate">
                        {founder.specialties.join(" · ") || "Fullstack"}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "inline-flex items-center h-6 px-2.5 rounded-md text-[11px] font-medium shrink-0",
                      loadPct >= 90
                        ? "bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300"
                        : loadPct >= 65
                          ? "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                          : "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                    )}
                  >
                    {loadLabel}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs tabular-nums text-zinc-700 dark:text-zinc-300">
                    <span>{activeTasks.length} task aktif</span>
                    <span>
                      {activePoints}/{founder.weekly_capacity_points} poin
                    </span>
                  </div>
                  <SpringProgressBar
                    value={loadPct}
                    tone={loadTone}
                    label={`Beban kerja ${founder.full_name}`}
                  />
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      </section>

      {/* Proyek Client Aktif */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
            Proyek Aktif ({projects.length})
          </h2>
          <Link
            href="/projects"
            className="text-xs font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline inline-flex items-center gap-1"
          >
            Semua proyek
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>

        {projects.length === 0 ? (
          <EmptyState
            title="Belum ada proyek client"
            description="Tambahkan proyek client pertama Zevora untuk mulai memecah milestone, membagi tugas, dan menyiapkan link portal."
            actionLabel="Buat Proyek Pertama"
            onAction={() => openCreateProject(null)}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
            {projects.map((project) => {
              const projTasks = tasks.filter(
                (t) => t.project_id === project.id
              );
              const projMilestones = milestones.filter(
                (m) => m.project_id === project.id
              );
              const doneTasks = projTasks.filter(
                (t) => t.status === "done"
              ).length;
              const { pct } = calculateProjectProgress(
                project.phase,
                projTasks,
                projMilestones
              );

              return (
                <Link
                  key={project.id}
                  href={`/projects/${project.slug}`}
                  className="block h-full group focus-visible:rounded-xl"
                >
                  <motion.div
                    whileTap={TAP_TACTILE}
                    transition={SPRING_SNAPPY}
                    className="h-full rounded-xl bg-white dark:bg-zinc-900 border border-black/5 dark:border-white/10 hover:border-black/15 dark:hover:border-white/20 p-5 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 min-w-0">
                          <span
                            className={cn(
                              "w-2.5 h-2.5 rounded-full shrink-0",
                              ACCENT_DOT_MAP[project.accent_color]
                            )}
                            aria-hidden="true"
                          />
                          <span className="truncate">{project.client_name}</span>
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center h-6 px-2.5 rounded-md text-[11px] font-medium shrink-0",
                            PHASE_MAP[project.phase].badgeClass
                          )}
                        >
                          {PHASE_MAP[project.phase].label}
                        </span>
                      </div>

                      <h3 className="text-base font-semibold text-zinc-950 dark:text-zinc-50 group-hover:text-[#0071E3] dark:group-hover:text-[#0A84FF] truncate">
                        {project.name}
                      </h3>
                    </div>

                    <div className="space-y-2 pt-3 border-t border-black/5 dark:border-white/10">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="text-zinc-600 dark:text-zinc-400">
                          {doneTasks}/{projTasks.length} task
                        </span>
                        <span className="font-semibold text-zinc-950 dark:text-zinc-50">
                          {pct}%
                        </span>
                      </div>
                      <SpringProgressBar
                        value={pct}
                        tone={pct === 100 ? "emerald" : "blue"}
                        label={`Progres ${project.name}`}
                      />
                      <div className="flex items-center justify-between text-[11px] text-zinc-600 dark:text-zinc-400 pt-1">
                        <span>{formatShortDate(project.target_date)}</span>
                        <span>
                          Portal {project.portal_enabled ? "Aktif" : "Mati"}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Aktivitas */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
          Aktivitas
        </h2>
        <SurfaceCard className="p-4 sm:p-5">
          {activities.length === 0 ? (
            <p className="text-sm text-zinc-600 dark:text-zinc-400 text-center py-4">
              Belum ada histori aktivitas. Setiap perubahan status task, tautan,
              dan termin akan tercatat di sini.
            </p>
          ) : (
            <ul className="divide-y divide-black/5 dark:divide-white/10">
              {activities.slice(0, 6).map((item) => {
                const actorIdx = profiles.findIndex(
                  (p) => p.id === item.actor_id
                );
                const actor = actorIdx >= 0 ? profiles[actorIdx] : null;
                return (
                  <li
                    key={item.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarInitials
                        name={actor?.full_name || "Zevora"}
                        index={actorIdx >= 0 ? actorIdx : 0}
                        size="xs"
                      />
                      <p className="text-sm text-zinc-800 dark:text-zinc-200 truncate">
                        <span className="font-semibold text-zinc-950 dark:text-white">
                          {actor ? getFirstName(actor.full_name) : "Tim"}
                        </span>{" "}
                        {item.action}
                      </p>
                    </div>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 shrink-0 inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                      {formatRelativeTime(item.created_at)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </SurfaceCard>
      </section>
    </div>
  );
}
