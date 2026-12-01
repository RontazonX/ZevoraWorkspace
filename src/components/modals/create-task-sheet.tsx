"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { AdaptiveSheet } from "@/components/ui/adaptive-sheet";
import { SpringButton } from "@/components/ui/motion-primitives";
import { useWorkspace } from "@/context/workspace-context";
import { SPRING_SNAPPY, TAP_TACTILE } from "@/lib/motion";
import {
  COMMON_TAGS,
  PRIORITY_MAP,
  TASK_STATUS_LIST,
  type TaskPriority,
  type TaskStatus,
} from "@/types/zevora";
import { cn } from "@/lib/utils";

const EFFORT_OPTIONS = [1, 2, 3, 5, 8, 13];

export function CreateTaskSheet() {
  const {
    createTaskState,
    closeCreateTask,
    projects,
    milestones,
    profiles,
    activeProfile,
    createTask,
    openCreateProject,
  } = useWorkspace();

  const [projectId, setProjectId] = useState("");
  const [milestoneId, setMilestoneId] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>("todo");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [effortPoints, setEffortPoints] = useState<number>(2);
  const [dueDate, setDueDate] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [isClientVisible, setIsClientVisible] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!createTaskState.open) return;
    setFormError(null);
    const initialProj =
      createTaskState.defaultProjectId || projects[0]?.id || "";
    setProjectId(initialProj);
    setMilestoneId("");
    setAssigneeId(activeProfile.id);
    setTitle("");
    setDescription("");
    setStatus(createTaskState.defaultStatus || "todo");
    setPriority("medium");
    setEffortPoints(2);
    setDueDate("");
    setSelectedTags([]);
    setIsClientVisible(true);
  }, [createTaskState, projects, activeProfile.id]);

  const projectMilestones = useMemo(
    () => milestones.filter((m) => m.project_id === projectId),
    [milestones, projectId]
  );

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!projectId) {
      setFormError("Pilih proyek client terlebih dahulu.");
      return;
    }
    if (!title.trim()) {
      setFormError("Judul task tidak boleh kosong.");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await createTask({
        project_id: projectId,
        milestone_id: milestoneId || null,
        assignee_id: assigneeId || null,
        title: title.trim(),
        description: description.trim() || undefined,
        status,
        priority,
        tags: selectedTags,
        effort_points: effortPoints,
        due_date: dueDate || null,
        is_client_visible: isClientVisible,
      });
      closeCreateTask();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal membuat task.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdaptiveSheet
      open={createTaskState.open}
      onOpenChange={(open) => {
        if (!open) closeCreateTask();
      }}
      title="Task Baru"
      description="Bagikan pekerjaan ke anggota tim Zevora dan hubungkan ke milestone proyek."
    >
      {projects.length === 0 ? (
        <div className="py-6 text-center space-y-3">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Belum ada proyek client yang terdaftar. Buat proyek terlebih dahulu
            sebelum menambahkan task.
          </p>
          <SpringButton
            variant="primary"
            onClick={() => {
              closeCreateTask();
              openCreateProject(null);
            }}
          >
            Buat Proyek Pertama
          </SpringButton>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <p
              role="alert"
              className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900/60 px-3.5 py-2.5 rounded-2xl"
            >
              {formError}
            </p>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="task-title"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Judul Task
            </label>
            <input
              id="task-title"
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Integrasi endpoint autentikasi dan halaman profil"
              className="w-full min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="task-desc"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Catatan / Kriteria Selesai
            </label>
            <textarea
              id="task-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detail singkat agar anggota tim lain langsung paham konteksnya..."
              className="w-full px-3.5 py-2.5 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="task-project"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Proyek Client
              </label>
              <select
                id="task-project"
                value={projectId}
                onChange={(e) => {
                  setProjectId(e.target.value);
                  setMilestoneId("");
                }}
                className="w-full min-h-[44px] px-3 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.client_name} ({p.name})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="task-assignee"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Penanggung Jawab
              </label>
              <select
                id="task-assignee"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
              >
                <option value="">Belum ditugaskan</option>
                {profiles.map((founder) => (
                  <option key={founder.id} value={founder.id}>
                    {founder.full_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="task-status"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Status
              </label>
              <select
                id="task-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full min-h-[44px] px-3 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
              >
                {TASK_STATUS_LIST.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="task-priority"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Prioritas
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full min-h-[44px] px-3 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
              >
                {(Object.keys(PRIORITY_MAP) as TaskPriority[]).map((key) => (
                  <option key={key} value={key}>
                    {PRIORITY_MAP[key].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="task-due"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Tenggat Waktu
              </label>
              <input
                id="task-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="task-milestone"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Milestone (Opsional)
              </label>
              <select
                id="task-milestone"
                value={milestoneId}
                onChange={(e) => setMilestoneId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
              >
                <option value="">Tanpa milestone</option>
                {projectMilestones.map((ms) => (
                  <option key={ms.id} value={ms.id}>
                    {ms.title}
                  </option>
                ))}
              </select>
            </div>

            <fieldset className="space-y-1.5">
              <legend className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Bobot Beban (Effort Points)
              </legend>
              <div className="flex items-center gap-1.5">
                {EFFORT_OPTIONS.map((pts) => (
                  <motion.button
                    key={pts}
                    type="button"
                    whileTap={TAP_TACTILE}
                    transition={SPRING_SNAPPY}
                    aria-pressed={effortPoints === pts}
                    onClick={() => setEffortPoints(pts)}
                    className={cn(
                      "min-h-[40px] min-w-[40px] px-2.5 rounded-full text-xs font-semibold tabular-nums border",
                      effortPoints === pts
                        ? "bg-[#0071E3] text-white border-[#0071E3] dark:bg-[#0A84FF] dark:border-[#0A84FF]"
                        : "bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-black/10 dark:border-white/15"
                    )}
                  >
                    {pts}
                  </motion.button>
                ))}
              </div>
            </fieldset>
          </div>

          <fieldset className="space-y-1.5">
            <legend className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Label Bidang
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {COMMON_TAGS.map((tag) => {
                const active = selectedTags.includes(tag);
                return (
                  <motion.button
                    key={tag}
                    type="button"
                    whileTap={TAP_TACTILE}
                    transition={SPRING_SNAPPY}
                    aria-pressed={active}
                    onClick={() => toggleTag(tag)}
                    className={cn(
                      "min-h-[36px] px-3 rounded-full text-xs font-medium border",
                      active
                        ? "bg-zinc-950 text-white border-zinc-950 dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100"
                        : "bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-black/10 dark:border-white/15"
                    )}
                  >
                    {tag}
                  </motion.button>
                );
              })}
            </div>
          </fieldset>

          <label className="flex items-center gap-3 p-3 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/5 dark:border-white/10">
            <input
              type="checkbox"
              checked={isClientVisible}
              onChange={(e) => setIsClientVisible(e.target.checked)}
              className="w-4 h-4 rounded accent-[#0071E3]"
            />
            <span className="text-xs text-zinc-700 dark:text-zinc-300">
              Tampilkan progres task ini di Client Progress Portal (hanya judul
              dan status)
            </span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-black/5 dark:border-white/10">
            <SpringButton variant="ghost" onClick={closeCreateTask}>
              Batal
            </SpringButton>
            <SpringButton type="submit" variant="primary" disabled={submitting}>
              {submitting ? "Menyimpan..." : "Simpan Task"}
            </SpringButton>
          </div>
        </form>
      )}
    </AdaptiveSheet>
  );
}
