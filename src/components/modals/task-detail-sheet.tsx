"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  Eye,
  EyeOff,
  MessageSquare,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { AdaptiveSheet } from "@/components/ui/adaptive-sheet";
import {
  AvatarInitials,
  SpringButton,
} from "@/components/ui/motion-primitives";
import { useWorkspace } from "@/context/workspace-context";
import { SPRING_SNAPPY, TAP_TACTILE } from "@/lib/motion";
import {
  COMMON_TAGS,
  PRIORITY_MAP,
  TASK_STATUS_LIST,
  type TaskPriority,
  type TaskStatus,
} from "@/types/zevora";
import { cn, formatRelativeTime } from "@/lib/utils";

export function TaskDetailSheet() {
  const {
    mode,
    activeTaskId,
    closeTaskDetail,
    tasks,
    projects,
    milestones,
    profiles,
    activeProfile,
    subtasks,
    comments,
    updateTask,
    moveTaskStatus,
    deleteTask,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
    addComment,
    deleteComment,
  } = useWorkspace();

  const [newSubtask, setNewSubtask] = useState("");
  const [newComment, setNewComment] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const task = useMemo(
    () => tasks.find((t) => t.id === activeTaskId) || null,
    [tasks, activeTaskId]
  );

  const project = useMemo(
    () => (task ? projects.find((p) => p.id === task.project_id) : null),
    [projects, task]
  );

  const projectMilestones = useMemo(
    () =>
      task ? milestones.filter((m) => m.project_id === task.project_id) : [],
    [milestones, task]
  );

  const taskSubtasks = useMemo(
    () => (task ? subtasks.filter((s) => s.task_id === task.id) : []),
    [subtasks, task]
  );

  const taskComments = useMemo(
    () => (task ? comments.filter((c) => c.task_id === task.id) : []),
    [comments, task]
  );

  const handleAddSubtask = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!task || !newSubtask.trim()) return;
    await addSubtask(task.id, newSubtask.trim());
    setNewSubtask("");
  };

  const handleAddComment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!task || !newComment.trim()) return;
    await addComment(task.id, newComment.trim());
    setNewComment("");
  };

  const toggleTag = async (tag: string) => {
    if (!task) return;
    const next = task.tags.includes(tag)
      ? task.tags.filter((item) => item !== tag)
      : [...task.tags, tag];
    await updateTask(task.id, { tags: next });
  };

  return (
    <AdaptiveSheet
      open={Boolean(task)}
      onOpenChange={(open) => {
        if (!open) {
          setConfirmDelete(false);
          closeTaskDetail();
        }
      }}
      title={task ? task.title : "Detail Task"}
      description={project ? `${project.client_name} · ${project.name}` : undefined}
      maxWidthClass="max-w-2xl"
    >
      {task && (
        <div className="space-y-6">
          {/* Status bar 5 langkah */}
          <div className="space-y-2">
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Alur Status
            </span>
            <div className="flex flex-wrap gap-1.5">
              {TASK_STATUS_LIST.map((item) => {
                const active = task.status === item.value;
                return (
                  <motion.button
                    key={item.value}
                    type="button"
                    whileTap={TAP_TACTILE}
                    transition={SPRING_SNAPPY}
                    aria-pressed={active}
                    onClick={() => void moveTaskStatus(task.id, item.value)}
                    className={cn(
                      "min-h-[38px] px-3.5 rounded-lg text-xs font-medium flex items-center gap-2 border",
                      active
                        ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white"
                        : "bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-black/10 dark:border-white/15"
                    )}
                  >
                    <span className={cn("w-2 h-2 rounded-full", item.dotClass)} />
                    {item.label}
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Metadata utama */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="detail-assignee"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Penanggung Jawab
              </label>
              <select
                id="detail-assignee"
                value={task.assignee_id || ""}
                onChange={(e) =>
                  void updateTask(task.id, {
                    assignee_id: e.target.value || null,
                  })
                }
                className="w-full min-h-[44px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
              >
                <option value="">Belum ditugaskan</option>
                {profiles.map((founder) => (
                  <option key={founder.id} value={founder.id}>
                    {founder.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="detail-priority"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Prioritas & Beban
              </label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  id="detail-priority"
                  value={task.priority}
                  onChange={(e) =>
                    void updateTask(task.id, {
                      priority: e.target.value as TaskPriority,
                    })
                  }
                  className="w-full min-h-[44px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
                >
                  {(Object.keys(PRIORITY_MAP) as TaskPriority[]).map((key) => (
                    <option key={key} value={key}>
                      {PRIORITY_MAP[key].label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Bobot effort points"
                  value={task.effort_points}
                  onChange={(e) =>
                    void updateTask(task.id, {
                      effort_points: Number(e.target.value),
                    })
                  }
                  className="w-full min-h-[44px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm tabular-nums text-zinc-950 dark:text-zinc-50"
                >
                  {[1, 2, 3, 5, 8, 13].map((pts) => (
                    <option key={pts} value={pts}>
                      {pts} poin
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="detail-milestone"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Milestone
              </label>
              <select
                id="detail-milestone"
                value={task.milestone_id || ""}
                onChange={(e) =>
                  void updateTask(task.id, {
                    milestone_id: e.target.value || null,
                  })
                }
                className="w-full min-h-[44px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
              >
                <option value="">Tanpa milestone</option>
                {projectMilestones.map((ms) => (
                  <option key={ms.id} value={ms.id}>
                    {ms.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="detail-due"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Tenggat Waktu
              </label>
              <input
                id="detail-due"
                type="date"
                value={task.due_date || ""}
                onChange={(e) =>
                  void updateTask(task.id, {
                    due_date: e.target.value || null,
                  })
                }
                className="w-full min-h-[44px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
              />
            </div>
          </div>

          {/* Deskripsi */}
          <div className="space-y-1.5">
            <label
              htmlFor="detail-desc"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Deskripsi
            </label>
            <textarea
              id="detail-desc"
              rows={3}
              value={task.description || ""}
              onChange={(e) =>
                void updateTask(task.id, { description: e.target.value })
              }
              placeholder="Tambahkan catatan teknis, acceptance criteria, atau referensi PR..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
            />
          </div>

          {/* Tags & Visibilitas Portal */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {COMMON_TAGS.map((tag) => {
                const active = task.tags.includes(tag);
                return (
                  <motion.button
                    key={tag}
                    type="button"
                    whileTap={TAP_TACTILE}
                    transition={SPRING_SNAPPY}
                    aria-pressed={active}
                    onClick={() => void toggleTag(tag)}
                    className={cn(
                      "min-h-[34px] px-3 rounded-md text-xs font-medium border",
                      active
                        ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white"
                        : "bg-white dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400 border-black/10 dark:border-white/15"
                    )}
                  >
                    {tag}
                  </motion.button>
                );
              })}
            </div>

            <SpringButton
              size="sm"
              variant="secondary"
              onClick={() =>
                void updateTask(task.id, {
                  is_client_visible: !task.is_client_visible,
                })
              }
            >
              {task.is_client_visible ? (
                <>
                  <Eye className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  Tampil di Portal
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  Internal Saja
                </>
              )}
            </SpringButton>
          </div>

          {/* Subtasks */}
          <div className="space-y-3 pt-4 border-t border-black/5 dark:border-white/10">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                Checklist Subtask
              </h3>
              <span className="text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
                {taskSubtasks.filter((s) => s.is_done).length}/
                {taskSubtasks.length} selesai
              </span>
            </div>

            {taskSubtasks.length > 0 && (
              <ul className="space-y-2">
                {taskSubtasks.map((sub) => (
                  <li
                    key={sub.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-black/[0.03] dark:bg-white/[0.04]"
                  >
                    <motion.button
                      type="button"
                      whileTap={TAP_TACTILE}
                      transition={SPRING_SNAPPY}
                      onClick={() => void toggleSubtask(sub.id)}
                      className="flex items-center gap-3 text-left flex-1 min-h-[36px]"
                    >
                      <span
                        className={cn(
                          "w-5 h-5 rounded-full flex items-center justify-center border shrink-0",
                          sub.is_done
                            ? "bg-emerald-600 border-emerald-600 text-white"
                            : "border-zinc-400 dark:border-zinc-600"
                        )}
                      >
                        {sub.is_done && (
                          <Check className="w-3 h-3" strokeWidth={2.2} aria-hidden="true" />
                        )}
                      </span>
                      <span
                        className={cn(
                          "text-sm",
                          sub.is_done
                            ? "line-through text-zinc-500 dark:text-zinc-500"
                            : "text-zinc-900 dark:text-zinc-100"
                        )}
                      >
                        {sub.title}
                      </span>
                    </motion.button>
                    <motion.button
                      type="button"
                      aria-label={`Hapus subtask ${sub.title}`}
                      whileTap={TAP_TACTILE}
                      transition={SPRING_SNAPPY}
                      onClick={() => void deleteSubtask(sub.id)}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-zinc-500 hover:text-red-600 dark:hover:text-red-400"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    </motion.button>
                  </li>
                ))}
              </ul>
            )}

            <form onSubmit={handleAddSubtask} className="flex gap-2">
              <label htmlFor="new-subtask-input" className="sr-only">
                Tambah subtask baru
              </label>
              <input
                id="new-subtask-input"
                type="text"
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                placeholder="Tambah item checklist baru..."
                className="flex-1 min-h-[44px] px-3.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
              />
              <SpringButton type="submit" variant="secondary" size="md">
                <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                Tambah
              </SpringButton>
            </form>
          </div>

          {/* Diskusi Internal */}
          <div className="space-y-3 pt-4 border-t border-black/5 dark:border-white/10">
            <div className="flex items-center gap-2">
              <MessageSquare
                className="w-4 h-4 text-zinc-600 dark:text-zinc-400"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                Diskusi Internal Tim ({taskComments.length})
              </h3>
            </div>

            {taskComments.length === 0 ? (
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Belum ada catatan diskusi. Komentar di sini bersifat internal dan
                tidak tampil di portal client.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {taskComments.map((comment) => {
                  const authorIdx = profiles.findIndex(
                    (p) => p.id === comment.author_id
                  );
                  const author = profiles[authorIdx];
                  return (
                    <li
                      key={comment.id}
                      className="p-3.5 rounded-lg bg-black/[0.03] dark:bg-white/[0.04] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <AvatarInitials
                            name={author?.full_name || "Zevora"}
                            index={authorIdx >= 0 ? authorIdx : 0}
                            size="xs"
                          />
                          <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                            {author?.full_name || "Anggota Zevora"}
                          </span>
                          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            {formatRelativeTime(comment.created_at)}
                          </span>
                        </div>
                        {(mode === "local" ||
                          comment.author_id === activeProfile.id) && (
                          <motion.button
                            type="button"
                            aria-label="Hapus komentar"
                            whileTap={TAP_TACTILE}
                            transition={SPRING_SNAPPY}
                            onClick={() => void deleteComment(comment.id)}
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-red-600 dark:hover:text-red-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                          </motion.button>
                        )}
                      </div>
                      <p className="text-sm text-zinc-800 dark:text-zinc-200 whitespace-pre-wrap">
                        {comment.body}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}

            <form onSubmit={handleAddComment} className="flex gap-2">
              <label htmlFor="new-comment-input" className="sr-only">
                Tulis komentar internal
              </label>
              <input
                id="new-comment-input"
                type="text"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Tulis pembaruan atau catatan untuk tim..."
                className="flex-1 min-h-[44px] px-3.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
              />
              <SpringButton type="submit" variant="primary" size="md">
                <Send className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                Kirim
              </SpringButton>
            </form>
          </div>

          {/* Zona Hapus */}
          <div className="pt-4 border-t border-black/5 dark:border-white/10 flex items-center justify-between gap-3">
            {confirmDelete ? (
              <div className="flex items-center gap-2 w-full justify-between">
                <span className="text-xs font-medium text-red-700 dark:text-red-300">
                  Hapus task ini secara permanen?
                </span>
                <div className="flex items-center gap-2">
                  <SpringButton
                    size="sm"
                    variant="ghost"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Batal
                  </SpringButton>
                  <SpringButton
                    size="sm"
                    variant="danger"
                    onClick={() => void deleteTask(task.id)}
                  >
                    Ya, Hapus
                  </SpringButton>
                </div>
              </div>
            ) : (
              <SpringButton
                size="sm"
                variant="ghost"
                onClick={() => setConfirmDelete(true)}
                className="text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
              >
                <Trash2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                Hapus Task
              </SpringButton>
            )}
          </div>
        </div>
      )}
    </AdaptiveSheet>
  );
}
