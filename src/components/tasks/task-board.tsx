"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Plus,
} from "lucide-react";
import { useWorkspace } from "@/context/workspace-context";
import {
  AvatarInitials,
  SegmentedControl,
  SpringButton,
  SurfaceCard,
} from "@/components/ui/motion-primitives";
import { EmptyState } from "@/components/ui/state-views";
import { SPRING_SNAPPY, TAP_TACTILE } from "@/lib/motion";
import {
  ACCENT_DOT_MAP,
  PRIORITY_MAP,
  TASK_STATUS_LIST,
  type Task,
  type TaskStatus,
} from "@/types/zevora";
import { cn, formatShortDate, getFirstName } from "@/lib/utils";

interface TaskBoardProps {
  tasks: Task[];
  projectId?: string;
  showProjectBadge?: boolean;
  onResetFilters?: () => void;
  hasActiveFilters?: boolean;
}

export function TaskBoard({
  tasks,
  projectId,
  showProjectBadge = false,
  onResetFilters,
  hasActiveFilters = false,
}: TaskBoardProps) {
  const {
    projects,
    profiles,
    subtasks,
    openTaskDetail,
    openCreateTask,
    moveTaskStatus,
  } = useWorkspace();

  const [viewMode, setViewMode] = useState<"kanban" | "list">("kanban");
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dropTargetStatus, setDropTargetStatus] = useState<TaskStatus | null>(
    null
  );

  const grouped = useMemo(() => {
    const map: Record<TaskStatus, Task[]> = {
      backlog: [],
      todo: [],
      in_progress: [],
      client_review: [],
      done: [],
    };
    for (const task of tasks) {
      map[task.status].push(task);
    }
    return map;
  }, [tasks]);

  const handleDropOnColumn = async (targetStatus: TaskStatus) => {
    if (!draggedTaskId) return;
    await moveTaskStatus(draggedTaskId, targetStatus);
    setDraggedTaskId(null);
    setDropTargetStatus(null);
  };

  if (tasks.length === 0) {
    return (
      <EmptyState
        title={
          hasActiveFilters
            ? "Tidak ada task yang cocok dengan filter"
            : "Belum ada task di papan ini"
        }
        description={
          hasActiveFilters
            ? "Coba ubah atau reset filter agar seluruh daftar pekerjaan kembali tampil."
            : "Tambahkan task pertama lalu tugaskan ke Akmal, Mikail, atau Hanif agar progres tim langsung terpantau."
        }
        actionLabel={hasActiveFilters ? "Reset Filter" : "Buat Task Pertama"}
        onAction={
          hasActiveFilters && onResetFilters
            ? onResetFilters
            : () => openCreateTask(projectId, "todo")
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          layoutId={`task-view-switch-${projectId || "global"}`}
          ariaLabel="Pilih tampilan papan tugas"
          value={viewMode}
          onChange={setViewMode}
          options={[
            { value: "kanban", label: "Kanban 5 Kolom" },
            { value: "list", label: "Daftar Ringkas", count: tasks.length },
          ]}
        />

        <SpringButton
          variant="secondary"
          size="sm"
          onClick={() => openCreateTask(projectId, "todo")}
        >
          <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          Tambah Task
        </SpringButton>
      </div>

      {viewMode === "kanban" ? (
        <div className="overflow-x-auto pb-2 -mx-1 px-1">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3.5 min-w-0">
            {TASK_STATUS_LIST.map((col, colIndex) => {
              const colTasks = grouped[col.value];
              const isDropTarget = dropTargetStatus === col.value;

              return (
                <section
                  key={col.value}
                  aria-label={`Kolom ${col.label}`}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDropTargetStatus(col.value);
                  }}
                  onDragLeave={() => {
                    if (dropTargetStatus === col.value) {
                      setDropTargetStatus(null);
                    }
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    void handleDropOnColumn(col.value);
                  }}
                  className={cn(
                    "flex flex-col rounded-3xl p-3 min-h-[240px] border",
                    isDropTarget
                      ? "bg-[#0071E3]/[0.06] dark:bg-[#0A84FF]/[0.1] border-[#0071E3]/40 dark:border-[#0A84FF]/40"
                      : "bg-black/[0.025] dark:bg-white/[0.03] border-black/5 dark:border-white/10"
                  )}
                >
                  <div className="flex items-center justify-between gap-2 px-1.5 pb-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={cn("w-2.5 h-2.5 rounded-full shrink-0", col.dotClass)}
                        aria-hidden="true"
                      />
                      <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {col.label}
                      </h3>
                      <span className="text-[11px] font-medium tabular-nums px-2 py-0.5 rounded-full bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border border-black/5 dark:border-white/10">
                        {colTasks.length}
                      </span>
                    </div>

                    <motion.button
                      type="button"
                      aria-label={`Tambah task di kolom ${col.label}`}
                      whileTap={TAP_TACTILE}
                      transition={SPRING_SNAPPY}
                      onClick={() => openCreateTask(projectId, col.value)}
                      className="w-8 h-8 inline-flex items-center justify-center rounded-full text-zinc-600 hover:bg-white dark:text-zinc-400 dark:hover:bg-zinc-800"
                    >
                      <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    </motion.button>
                  </div>

                  <div className="space-y-2.5 flex-1">
                    {colTasks.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-black/10 dark:border-white/10 p-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
                        Kosong
                      </div>
                    ) : (
                      colTasks.map((task) => {
                        const proj = projects.find(
                          (p) => p.id === task.project_id
                        );
                        const assigneeIdx = profiles.findIndex(
                          (p) => p.id === task.assignee_id
                        );
                        const assignee =
                          assigneeIdx >= 0 ? profiles[assigneeIdx] : null;
                        const taskSubs = subtasks.filter(
                          (s) => s.task_id === task.id
                        );
                        const doneSubs = taskSubs.filter(
                          (s) => s.is_done
                        ).length;

                        const prevStatus =
                          colIndex > 0
                            ? TASK_STATUS_LIST[colIndex - 1].value
                            : null;
                        const nextStatus =
                          colIndex < TASK_STATUS_LIST.length - 1
                            ? TASK_STATUS_LIST[colIndex + 1].value
                            : null;

                        return (
                          <motion.div
                            key={task.id}
                            layout
                            transition={SPRING_SNAPPY}
                          >
                            <div
                              draggable
                              onDragStart={() => setDraggedTaskId(task.id)}
                              onDragEnd={() => {
                                setDraggedTaskId(null);
                                setDropTargetStatus(null);
                              }}
                              className="rounded-2xl bg-white dark:bg-zinc-900 border border-black/5 dark:border-white/10 p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-2.5"
                            >
                            {showProjectBadge && proj && (
                              <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                                <span
                                  className={cn(
                                    "w-2 h-2 rounded-full shrink-0",
                                    ACCENT_DOT_MAP[proj.accent_color]
                                  )}
                                  aria-hidden="true"
                                />
                                <span className="truncate">
                                  {proj.client_name}
                                </span>
                              </div>
                            )}

                            <motion.button
                              type="button"
                              whileTap={TAP_TACTILE}
                              transition={SPRING_SNAPPY}
                              onClick={() => openTaskDetail(task.id)}
                              className="w-full text-left text-sm font-medium text-zinc-950 dark:text-zinc-50 hover:text-[#0071E3] dark:hover:text-[#0A84FF] leading-snug"
                            >
                              {task.title}
                            </motion.button>

                            {task.tags.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {task.tags.slice(0, 3).map((tag) => (
                                  <span
                                    key={tag}
                                    className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-black/[0.04] dark:bg-white/[0.07] text-zinc-700 dark:text-zinc-300"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}

                            <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-zinc-600 dark:text-zinc-400">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className={cn(
                                    "px-2 py-0.5 rounded-full font-medium",
                                    PRIORITY_MAP[task.priority].badgeClass
                                  )}
                                >
                                  {PRIORITY_MAP[task.priority].label}
                                </span>
                                <span className="tabular-nums font-medium">
                                  {task.effort_points}pt
                                </span>
                                {taskSubs.length > 0 && (
                                  <span className="inline-flex items-center gap-0.5 tabular-nums">
                                    <CheckCircle2
                                      className="w-3 h-3"
                                      strokeWidth={1.75}
                                      aria-hidden="true"
                                    />
                                    {doneSubs}/{taskSubs.length}
                                  </span>
                                )}
                              </div>

                              {assignee && (
                                <span title={assignee.full_name}>
                                  <AvatarInitials
                                    name={assignee.full_name}
                                    index={assigneeIdx}
                                    size="xs"
                                  />
                                </span>
                              )}
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/5 dark:border-white/10">
                              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1 truncate">
                                <Calendar
                                  className="w-3 h-3 shrink-0"
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                                {task.due_date
                                  ? formatShortDate(task.due_date)
                                  : "Tanpa tenggat"}
                              </span>

                              {/* Kontrol pindah kolom yang ramah keyboard & touch */}
                              <div className="flex items-center gap-1 shrink-0">
                                {prevStatus && (
                                  <motion.button
                                    type="button"
                                    aria-label={`Pindahkan ke ${TASK_STATUS_LIST[colIndex - 1].label}`}
                                    whileTap={TAP_TACTILE}
                                    transition={SPRING_SNAPPY}
                                    onClick={() =>
                                      void moveTaskStatus(task.id, prevStatus)
                                    }
                                    className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 hover:bg-black/10 dark:hover:bg-white/15"
                                  >
                                    <ChevronLeft
                                      className="w-3.5 h-3.5"
                                      strokeWidth={1.75}
                                      aria-hidden="true"
                                    />
                                  </motion.button>
                                )}
                                {nextStatus && (
                                  <motion.button
                                    type="button"
                                    aria-label={`Pindahkan ke ${TASK_STATUS_LIST[colIndex + 1].label}`}
                                    whileTap={TAP_TACTILE}
                                    transition={SPRING_SNAPPY}
                                    onClick={() =>
                                      void moveTaskStatus(task.id, nextStatus)
                                    }
                                    className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 hover:bg-black/10 dark:hover:bg-white/15"
                                  >
                                    <ChevronRight
                                      className="w-3.5 h-3.5"
                                      strokeWidth={1.75}
                                      aria-hidden="true"
                                    />
                                  </motion.button>
                                )}
                              </div>
                            </div>
                            </div>
                          </motion.div>
                        );
                      })
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        <SurfaceCard className="overflow-hidden">
          <div className="divide-y divide-black/5 dark:divide-white/10">
            {tasks.map((task) => {
              const proj = projects.find((p) => p.id === task.project_id);
              const assigneeIdx = profiles.findIndex(
                (p) => p.id === task.assignee_id
              );
              const assignee = assigneeIdx >= 0 ? profiles[assigneeIdx] : null;
              const statusMeta = TASK_STATUS_LIST.find(
                (s) => s.value === task.status
              );

              return (
                <div
                  key={task.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-black/[0.015] dark:hover:bg-white/[0.02]"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      {showProjectBadge && proj && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">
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
                          "px-2.5 py-0.5 rounded-full text-[11px] font-medium",
                          PRIORITY_MAP[task.priority].badgeClass
                        )}
                      >
                        {PRIORITY_MAP[task.priority].label}
                      </span>
                      <span className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                        {task.effort_points} poin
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

                  <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap shrink-0">
                    {assignee && (
                      <div className="flex items-center gap-2">
                        <AvatarInitials
                          name={assignee.full_name}
                          index={assigneeIdx}
                          size="xs"
                        />
                        <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                          {getFirstName(assignee.full_name)}
                        </span>
                      </div>
                    )}

                    <label className="sr-only" htmlFor={`list-status-${task.id}`}>
                      Ubah status task {task.title}
                    </label>
                    <select
                      id={`list-status-${task.id}`}
                      value={task.status}
                      onChange={(e) =>
                        void moveTaskStatus(task.id, e.target.value as TaskStatus)
                      }
                      className={cn(
                        "min-h-[38px] px-3 rounded-full text-xs font-medium border border-black/10 dark:border-white/15",
                        statusMeta?.badgeClass
                      )}
                    >
                      {TASK_STATUS_LIST.map((opt) => (
                        <option
                          key={opt.value}
                          value={opt.value}
                          className="bg-white text-zinc-950 dark:bg-zinc-900 dark:text-zinc-50"
                        >
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        </SurfaceCard>
      )}
    </div>
  );
}
