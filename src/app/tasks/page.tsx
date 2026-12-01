"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Plus, Search } from "lucide-react";
import { useWorkspace } from "@/context/workspace-context";
import {
  SpringButton,
  SurfaceCard,
} from "@/components/ui/motion-primitives";
import { ErrorState, LoadingState } from "@/components/ui/state-views";
import { TaskBoard } from "@/components/tasks/task-board";
import { SPRING_SNAPPY, TAP_TACTILE } from "@/lib/motion";
import {
  COMMON_TAGS,
  PRIORITY_MAP,
  type TaskPriority,
} from "@/types/zevora";
import { cn, getFirstName } from "@/lib/utils";

export default function GlobalTasksPage() {
  const {
    isLoading,
    error,
    retryLoad,
    tasks,
    projects,
    profiles,
    openCreateTask,
  } = useWorkspace();

  const [query, setQuery] = useState("");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<"all" | TaskPriority>(
    "all"
  );
  const [tagFilter, setTagFilter] = useState<string>("all");

  const filteredTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks.filter((task) => {
      if (assigneeFilter === "unassigned" && task.assignee_id !== null) {
        return false;
      }
      if (
        assigneeFilter !== "all" &&
        assigneeFilter !== "unassigned" &&
        task.assignee_id !== assigneeFilter
      ) {
        return false;
      }
      if (projectFilter !== "all" && task.project_id !== projectFilter) {
        return false;
      }
      if (priorityFilter !== "all" && task.priority !== priorityFilter) {
        return false;
      }
      if (tagFilter !== "all" && !task.tags.includes(tagFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        task.title.toLowerCase().includes(q) ||
        (task.description || "").toLowerCase().includes(q)
      );
    });
  }, [tasks, query, assigneeFilter, projectFilter, priorityFilter, tagFilter]);

  const hasActiveFilters =
    Boolean(query.trim()) ||
    assigneeFilter !== "all" ||
    projectFilter !== "all" ||
    priorityFilter !== "all" ||
    tagFilter !== "all";

  const resetFilters = () => {
    setQuery("");
    setAssigneeFilter("all");
    setProjectFilter("all");
    setPriorityFilter("all");
    setTagFilter("all");
  };

  if (isLoading) {
    return <LoadingState label="Memuat papan tugas seluruh proyek..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={retryLoad} />;
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-zinc-950 dark:text-white">
          Task Board
        </h1>

        <SpringButton variant="primary" onClick={() => openCreateTask()}>
          <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          Task Baru
        </SpringButton>
      </section>

      {/* Filter Bar */}
      <SurfaceCard className="p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <label htmlFor="global-task-search" className="sr-only">
              Cari judul task
            </label>
            <input
              id="global-task-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari judul atau deskripsi task..."
              className="w-full min-h-[42px] pl-10 pr-4 rounded-full bg-black/[0.03] dark:bg-white/[0.05] border border-black/5 dark:border-white/10 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 lg:w-auto">
            <div>
              <label htmlFor="filter-project" className="sr-only">
                Filter proyek client
              </label>
              <select
                id="filter-project"
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                className="w-full min-h-[42px] px-3.5 rounded-full bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-xs font-medium text-zinc-900 dark:text-zinc-100"
              >
                <option value="all">Semua Client</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.client_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-priority" className="sr-only">
                Filter prioritas
              </label>
              <select
                id="filter-priority"
                value={priorityFilter}
                onChange={(e) =>
                  setPriorityFilter(e.target.value as "all" | TaskPriority)
                }
                className="w-full min-h-[42px] px-3.5 rounded-full bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-xs font-medium text-zinc-900 dark:text-zinc-100"
              >
                <option value="all">Semua Prioritas</option>
                {(Object.keys(PRIORITY_MAP) as TaskPriority[]).map((key) => (
                  <option key={key} value={key}>
                    Prioritas: {PRIORITY_MAP[key].label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Founder pills & Tag pills */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { id: "all", label: "Semua Tim" },
              ...profiles.map((f) => ({
                id: f.id,
                label: getFirstName(f.full_name),
              })),
              { id: "unassigned", label: "Belum Ditugaskan" },
            ].map((item) => {
              const active = assigneeFilter === item.id;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  whileTap={TAP_TACTILE}
                  transition={SPRING_SNAPPY}
                  aria-pressed={active}
                  onClick={() => setAssigneeFilter(item.id)}
                  className={cn(
                    "min-h-[36px] px-3.5 rounded-full text-xs font-medium border",
                    active
                      ? "bg-[#0071E3] text-white border-[#0071E3] dark:bg-[#0A84FF] dark:border-[#0A84FF]"
                      : "bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-black/10 dark:border-white/15"
                  )}
                >
                  {item.label}
                </motion.button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <select
              aria-label="Filter label bidang"
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="min-h-[36px] px-3 rounded-full text-xs font-medium bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-zinc-700 dark:text-zinc-300"
            >
              <option value="all">Semua Bidang</option>
              {COMMON_TAGS.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <SpringButton size="sm" variant="ghost" onClick={resetFilters}>
                Reset
              </SpringButton>
            )}
          </div>
        </div>
      </SurfaceCard>

      <TaskBoard
        tasks={filteredTasks}
        showProjectBadge
        hasActiveFilters={hasActiveFilters}
        onResetFilters={resetFilters}
      />
    </div>
  );
}
