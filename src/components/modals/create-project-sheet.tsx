"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { AdaptiveSheet } from "@/components/ui/adaptive-sheet";
import { SpringButton } from "@/components/ui/motion-primitives";
import { useWorkspace } from "@/context/workspace-context";
import { SPRING_SNAPPY, TAP_TACTILE } from "@/lib/motion";
import {
  ACCENT_DOT_MAP,
  PHASE_MAP,
  type AccentColor,
  type ProjectPhase,
} from "@/types/zevora";
import { cn } from "@/lib/utils";

const ACCENT_OPTIONS: AccentColor[] = [
  "blue",
  "indigo",
  "purple",
  "emerald",
  "teal",
  "amber",
  "orange",
  "red",
  "pink",
  "zinc",
];

const PHASE_OPTIONS = Object.keys(PHASE_MAP) as ProjectPhase[];

export function CreateProjectSheet() {
  const {
    createProjectState,
    closeCreateProject,
    createProject,
    updateProject,
  } = useWorkspace();

  const editing = createProjectState.editProject;

  const [clientName, setClientName] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [phase, setPhase] = useState<ProjectPhase>("discovery");
  const [accentColor, setAccentColor] = useState<AccentColor>("blue");
  const [startDate, setStartDate] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!createProjectState.open) return;
    setFormError(null);
    if (editing) {
      setClientName(editing.client_name);
      setName(editing.name);
      setDescription(editing.description || "");
      setPhase(editing.phase);
      setAccentColor(editing.accent_color);
      setStartDate(editing.start_date || "");
      setTargetDate(editing.target_date || "");
    } else {
      setClientName("");
      setName("");
      setDescription("");
      setPhase("discovery");
      setAccentColor("blue");
      setStartDate(new Date().toISOString().slice(0, 10));
      setTargetDate("");
    }
  }, [createProjectState.open, editing]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!clientName.trim() || !name.trim()) {
      setFormError("Nama client dan nama proyek wajib diisi.");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      if (editing) {
        await updateProject(editing.id, {
          client_name: clientName.trim(),
          name: name.trim(),
          description: description.trim() || null,
          phase,
          accent_color: accentColor,
          start_date: startDate || null,
          target_date: targetDate || null,
        });
      } else {
        await createProject({
          client_name: clientName.trim(),
          name: name.trim(),
          description: description.trim() || undefined,
          phase,
          accent_color: accentColor,
          start_date: startDate || null,
          target_date: targetDate || null,
        });
      }
      closeCreateProject();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal menyimpan proyek."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdaptiveSheet
      open={createProjectState.open}
      onOpenChange={(open) => {
        if (!open) closeCreateProject();
      }}
      title={editing ? "Sunting Proyek Client" : "Proyek Client Baru"}
      description={
        editing
          ? "Perbarui informasi ruang kerja client dan jadwal target."
          : "Tambahkan ruang kerja baru untuk memantau tugas, tautan, dan termin client."
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <p
            role="alert"
            className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900/60 px-3.5 py-2.5 rounded-2xl"
          >
            {formError}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="proj-client-name"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Nama Client
            </label>
            <input
              id="proj-client-name"
              type="text"
              required
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Contoh: PT Nama Client"
              className="w-full min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="proj-name"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Nama Proyek
            </label>
            <input
              id="proj-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Aplikasi Web Fullstack"
              className="w-full min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="proj-desc"
            className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Ringkasan Brief
          </label>
          <textarea
            id="proj-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Catat tujuan utama, ruang lingkup, atau kebutuhan penting dari client..."
            className="w-full px-3.5 py-2.5 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="proj-phase"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Fase Saat Ini
            </label>
            <select
              id="proj-phase"
              value={phase}
              onChange={(e) => setPhase(e.target.value as ProjectPhase)}
              className="w-full min-h-[44px] px-3 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
            >
              {PHASE_OPTIONS.map((key) => (
                <option key={key} value={key}>
                  {PHASE_MAP[key].label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="proj-start-date"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Tanggal Mulai
            </label>
            <input
              id="proj-start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="proj-target-date"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Target Selesai
            </label>
            <input
              id="proj-target-date"
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
            />
          </div>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Warna Penanda Client
          </legend>
          <div className="flex flex-wrap gap-2">
            {ACCENT_OPTIONS.map((color) => {
              const selected = accentColor === color;
              return (
                <motion.button
                  key={color}
                  type="button"
                  aria-label={`Pilih warna ${color}`}
                  aria-pressed={selected}
                  whileTap={TAP_TACTILE}
                  transition={SPRING_SNAPPY}
                  onClick={() => setAccentColor(color)}
                  className={cn(
                    "w-9 h-9 rounded-full flex items-center justify-center border",
                    selected
                      ? "border-zinc-950 dark:border-white scale-105"
                      : "border-black/10 dark:border-white/15"
                  )}
                >
                  <span
                    className={cn(
                      "w-5 h-5 rounded-full",
                      ACCENT_DOT_MAP[color]
                    )}
                  />
                </motion.button>
              );
            })}
          </div>
        </fieldset>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-black/5 dark:border-white/10">
          <SpringButton variant="ghost" onClick={closeCreateProject}>
            Batal
          </SpringButton>
          <SpringButton type="submit" variant="primary" disabled={submitting}>
            {submitting
              ? "Menyimpan..."
              : editing
                ? "Simpan Perubahan"
                : "Buat Proyek"}
          </SpringButton>
        </div>
      </form>
    </AdaptiveSheet>
  );
}
