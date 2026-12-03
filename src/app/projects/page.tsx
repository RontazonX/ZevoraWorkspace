"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Pencil, Plus, Search } from "lucide-react";
import { useWorkspace } from "@/context/workspace-context";
import {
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
  type ProjectPhase,
} from "@/types/zevora";
import { calculateProjectProgress, cn, formatShortDate } from "@/lib/utils";

const PHASE_FILTERS: { value: "all" | ProjectPhase; label: string }[] = [
  { value: "all", label: "Semua Fase" },
  { value: "discovery", label: "Discovery" },
  { value: "design", label: "UI/UX Design" },
  { value: "development", label: "Development" },
  { value: "qa", label: "QA & Testing" },
  { value: "handover", label: "Handover" },
  { value: "completed", label: "Selesai" },
  { value: "paused", label: "Dijeda" },
];

export default function ProjectsPage() {
  const {
    isLoading,
    error,
    retryLoad,
    projects,
    milestones,
    tasks,
    payments,
    revisions,
    assetRequests,
    openCreateProject,
  } = useWorkspace();

  const [query, setQuery] = useState("");
  const [phaseFilter, setPhaseFilter] = useState<"all" | ProjectPhase>("all");

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (phaseFilter !== "all" && p.phase !== phaseFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.client_name.toLowerCase().includes(q) ||
        (p.description || "").toLowerCase().includes(q)
      );
    });
  }, [projects, query, phaseFilter]);

  if (isLoading) {
    return <LoadingState label="Memuat daftar proyek client..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={retryLoad} />;
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-zinc-950 dark:text-white">
          Projects
        </h1>

        <SpringButton
          variant="primary"
          onClick={() => openCreateProject(null)}
        >
          <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          Proyek Baru
        </SpringButton>
      </section>

      {/* Filter bar */}
      <SurfaceCard className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search
            className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <label htmlFor="search-projects" className="sr-only">
            Cari nama client atau proyek
          </label>
          <input
            id="search-projects"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama client atau proyek..."
            className="w-full min-h-[42px] pl-10 pr-4 rounded-lg bg-black/[0.03] dark:bg-white/[0.05] border border-black/5 dark:border-white/10 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {PHASE_FILTERS.map((item) => {
            const active = phaseFilter === item.value;
            return (
              <motion.button
                key={item.value}
                type="button"
                whileTap={TAP_TACTILE}
                transition={SPRING_SNAPPY}
                aria-pressed={active}
                onClick={() => setPhaseFilter(item.value)}
                className={cn(
                  "min-h-[36px] px-3.5 rounded-lg text-xs font-medium border",
                  active
                    ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white"
                    : "bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-black/10 dark:border-white/15"
                )}
              >
                {item.label}
              </motion.button>
            );
          })}
        </div>
      </SurfaceCard>

      {filteredProjects.length === 0 ? (
        <EmptyState
          title={
            projects.length === 0
              ? "Belum ada proyek client"
              : "Tidak ada proyek yang cocok"
          }
          description={
            projects.length === 0
              ? "Mulai dengan membuat ruang kerja untuk 3 client Zevora."
              : "Ubah kata kunci pencarian atau pilih fase proyek lainnya."
          }
          actionLabel={
            projects.length === 0 ? "Buat Proyek Pertama" : "Reset Filter"
          }
          onAction={
            projects.length === 0
              ? () => openCreateProject(null)
              : () => {
                  setQuery("");
                  setPhaseFilter("all");
                }
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
          {filteredProjects.map((project) => {
            const projTasks = tasks.filter((t) => t.project_id === project.id);
            const projMilestones = milestones.filter(
              (m) => m.project_id === project.id
            );
            const doneCount = projTasks.filter(
              (t) => t.status === "done"
            ).length;
            const { pct } = calculateProjectProgress(
              project.phase,
              projTasks,
              projMilestones
            );

            return (
              <SurfaceCard
                key={project.id}
                className="h-full p-5 flex flex-col justify-between gap-5"
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={cn(
                          "w-2.5 h-2.5 rounded-full shrink-0",
                          ACCENT_DOT_MAP[project.accent_color]
                        )}
                        aria-hidden="true"
                      />
                      <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 truncate">
                        {project.client_name}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={cn(
                          "inline-flex items-center h-7 px-2.5 rounded-md text-[11px] font-medium whitespace-nowrap",
                          PHASE_MAP[project.phase].badgeClass
                        )}
                      >
                        {PHASE_MAP[project.phase].label}
                      </span>
                      <motion.button
                        type="button"
                        aria-label={`Sunting proyek ${project.name}`}
                        whileTap={TAP_TACTILE}
                        transition={SPRING_SNAPPY}
                        onClick={() => openCreateProject(project)}
                        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-zinc-600 hover:bg-black/5 dark:text-zinc-400 dark:hover:bg-white/10"
                      >
                        <Pencil
                          className="w-3.5 h-3.5"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </motion.button>
                    </div>
                  </div>

                  <Link
                    href={`/projects/${project.slug}`}
                    className="block text-base font-semibold tracking-[-0.02em] text-zinc-950 dark:text-white hover:text-[#0071E3] dark:hover:text-[#0A84FF] truncate"
                  >
                    {project.name}
                  </Link>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="text-zinc-600 dark:text-zinc-400">
                        {doneCount}/{projTasks.length} task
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
                  </div>

                  {(() => {
                    const pendingProofCount = payments.filter(
                      (p) =>
                        p.project_id === project.id &&
                        p.status === "invoiced" &&
                        Boolean(p.transfer_proof_url)
                    ).length;
                    const openRevCount = revisions.filter(
                      (r) => r.project_id === project.id && r.status === "open"
                    ).length;
                    const submittedAssetCount = assetRequests.filter(
                      (a) =>
                        a.project_id === project.id && a.status === "submitted"
                    ).length;
                    const hasSubmittedDiscovery =
                      project.discovery_brief?.status === "submitted";

                    if (
                      pendingProofCount === 0 &&
                      openRevCount === 0 &&
                      submittedAssetCount === 0 &&
                      !hasSubmittedDiscovery
                    ) {
                      return null;
                    }

                    return (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {pendingProofCount > 0 && (
                          <Link
                            href={`/projects/${project.slug}?tab=payments`}
                            className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60 transition-colors"
                          >
                            {pendingProofCount} Bukti Transfer
                          </Link>
                        )}
                        {openRevCount > 0 && (
                          <Link
                            href={`/projects/${project.slug}?tab=client_hub`}
                            className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60 transition-colors"
                          >
                            {openRevCount} Revisi Baru
                          </Link>
                        )}
                        {submittedAssetCount > 0 && (
                          <Link
                            href={`/projects/${project.slug}?tab=client_hub`}
                            className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-sky-50 text-sky-700 hover:bg-sky-100 dark:bg-sky-950/60 dark:text-sky-300 dark:hover:bg-sky-900/60 transition-colors"
                          >
                            {submittedAssetCount} Materi Dikirim
                          </Link>
                        )}
                        {hasSubmittedDiscovery && (
                          <Link
                            href={`/projects/${project.slug}?tab=discovery`}
                            className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-purple-50 text-purple-700 hover:bg-purple-100 dark:bg-purple-950/60 dark:text-purple-300 dark:hover:bg-purple-900/60 transition-colors"
                          >
                            Konsep Dikirim
                          </Link>
                        )}
                      </div>
                    );
                  })()}
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-black/5 dark:border-white/10">
                  <span className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    {formatShortDate(project.target_date)}
                  </span>
                  <Link
                    href={`/projects/${project.slug}`}
                    className="min-h-[36px] px-4 rounded-lg bg-black/[0.05] hover:bg-black/10 dark:bg-white/[0.08] dark:hover:bg-white/15 text-xs font-semibold text-zinc-950 dark:text-white inline-flex items-center justify-center shrink-0"
                  >
                    Buka
                  </Link>
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
