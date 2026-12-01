"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Trash2 } from "lucide-react";
import { AdaptiveSheet } from "@/components/ui/adaptive-sheet";
import { SpringButton } from "@/components/ui/motion-primitives";
import { useWorkspace } from "@/context/workspace-context";
import { SPRING_SNAPPY, TAP_TACTILE } from "@/lib/motion";
import {
  CALENDAR_LEVEL_MAP,
  type CalendarEvent,
  type CalendarEventLevel,
} from "@/types/zevora";
import { cn } from "@/lib/utils";
import { toDateKey } from "./calendar-utils";

const LEVEL_OPTIONS: CalendarEventLevel[] = [
  "primary",
  "danger",
  "success",
  "warning",
  "info",
];

interface CalendarEventModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedEvent: CalendarEvent | null;
  initialStartDate?: string;
  initialEndDate?: string;
  initialStartTime?: string;
  defaultProjectId?: string;
}

export function CalendarEventModal({
  open,
  onOpenChange,
  selectedEvent,
  initialStartDate,
  initialEndDate,
  initialStartTime,
  defaultProjectId,
}: CalendarEventModalProps) {
  const {
    projects,
    createCalendarEvent,
    updateCalendarEvent,
    deleteCalendarEvent,
  } = useWorkspace();

  const [title, setTitle] = useState("");
  const [projectId, setProjectId] = useState("");
  const [level, setLevel] = useState<CalendarEventLevel>("primary");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setConfirmDelete(false);

    const todayKey = toDateKey(new Date());
    if (selectedEvent) {
      setTitle(selectedEvent.title);
      setProjectId(selectedEvent.project_id || "");
      setLevel(selectedEvent.level);
      setStartDate(selectedEvent.start_date);
      setEndDate(selectedEvent.end_date || selectedEvent.start_date);
      setStartTime(selectedEvent.start_time || "");
      setEndTime(selectedEvent.end_time || "");
      setNotes(selectedEvent.notes || "");
    } else {
      const baseStart = initialStartDate || todayKey;
      setTitle("");
      setProjectId(defaultProjectId || "");
      setLevel("primary");
      setStartDate(baseStart);
      setEndDate(initialEndDate && initialEndDate >= baseStart ? initialEndDate : baseStart);
      setStartTime(initialStartTime || "");
      if (initialStartTime) {
        const hour = Number(initialStartTime.split(":")[0]);
        const nextHour = Number.isFinite(hour)
          ? `${String(Math.min(23, hour + 1)).padStart(2, "0")}:00`
          : "";
        setEndTime(nextHour);
      } else {
        setEndTime("");
      }
      setNotes("");
    }
  }, [
    open,
    selectedEvent,
    initialStartDate,
    initialEndDate,
    initialStartTime,
    defaultProjectId,
  ]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setFormError("Judul jadwal wajib diisi.");
      return;
    }
    if (!startDate) {
      setFormError("Tanggal mulai wajib diisi.");
      return;
    }

    const resolvedEnd = endDate || startDate;
    if (resolvedEnd < startDate) {
      setFormError("Tanggal selesai tidak boleh lebih awal dari tanggal mulai.");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      if (selectedEvent) {
        await updateCalendarEvent(selectedEvent.id, {
          project_id: projectId || null,
          title: title.trim(),
          level,
          start_date: startDate,
          end_date: resolvedEnd,
          start_time: startTime || null,
          end_time: endTime || null,
          notes: notes.trim() || null,
        });
      } else {
        await createCalendarEvent({
          project_id: projectId || null,
          title: title.trim(),
          level,
          start_date: startDate,
          end_date: resolvedEnd,
          start_time: startTime || null,
          end_time: endTime || null,
          notes: notes.trim() || undefined,
        });
      }
      onOpenChange(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal menyimpan jadwal."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedEvent) return;
    setSubmitting(true);
    try {
      await deleteCalendarEvent(selectedEvent.id);
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdaptiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={selectedEvent ? "Sunting Jadwal Proyek" : "Jadwal Baru"}
      description="Atur jadwal meeting client, demo staging, sprint workshop, atau pengingat tim."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <p
            role="alert"
            className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900/60 px-3.5 py-2.5 rounded-lg"
          >
            {formError}
          </p>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="cal-event-title"
            className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Judul Jadwal
          </label>
          <input
            id="cal-event-title"
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Demo Staging & Review Fitur Pembayaran"
            className="w-full min-h-[44px] px-3.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="cal-event-project"
            className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Proyek Terkait (Opsional)
          </label>
          <select
            id="cal-event-project"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
          >
            <option value="">Agenda Umum Studio Zevora</option>
            {projects.map((proj) => (
              <option key={proj.id} value={proj.id}>
                {proj.client_name} ({proj.name})
              </option>
            ))}
          </select>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Kategori & Warna
          </legend>
          <div className="flex flex-wrap gap-1.5">
            {LEVEL_OPTIONS.map((key) => {
              const meta = CALENDAR_LEVEL_MAP[key];
              const active = level === key;
              return (
                <motion.button
                  key={key}
                  type="button"
                  whileTap={TAP_TACTILE}
                  transition={SPRING_SNAPPY}
                  aria-pressed={active}
                  onClick={() => setLevel(key)}
                  className={cn(
                    "min-h-[36px] px-3 rounded-md text-xs font-medium border inline-flex items-center gap-2",
                    active
                      ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white"
                      : "bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-black/10 dark:border-white/15"
                  )}
                >
                  <span
                    className={cn("w-2 h-2 rounded-full shrink-0", meta.dotClass)}
                    aria-hidden="true"
                  />
                  {meta.label}
                </motion.button>
              );
            })}
          </div>
        </fieldset>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="cal-start-date"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Tanggal Mulai
            </label>
            <input
              id="cal-start-date"
              type="date"
              required
              value={startDate}
              onChange={(e) => {
                const next = e.target.value;
                setStartDate(next);
                if (!endDate || endDate < next) {
                  setEndDate(next);
                }
              }}
              className="w-full min-h-[44px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm tabular-nums text-zinc-950 dark:text-zinc-50"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="cal-end-date"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Tanggal Selesai
            </label>
            <input
              id="cal-end-date"
              type="date"
              required
              min={startDate}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm tabular-nums text-zinc-950 dark:text-zinc-50"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="cal-start-time"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Jam Mulai (Opsional)
            </label>
            <input
              id="cal-start-time"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm tabular-nums text-zinc-950 dark:text-zinc-50"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="cal-end-time"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Jam Selesai (Opsional)
            </label>
            <input
              id="cal-end-time"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm tabular-nums text-zinc-950 dark:text-zinc-50"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="cal-notes"
            className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Catatan / Tautan Meeting (Opsional)
          </label>
          <textarea
            id="cal-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Agenda singkat atau URL Google Meet / Zoom..."
            className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-black/5 dark:border-white/10">
          {selectedEvent ? (
            confirmDelete ? (
              <div className="flex items-center gap-2">
                <SpringButton
                  size="sm"
                  variant="danger"
                  disabled={submitting}
                  onClick={() => void handleDelete()}
                >
                  Ya, Hapus
                </SpringButton>
                <SpringButton
                  size="sm"
                  variant="ghost"
                  onClick={() => setConfirmDelete(false)}
                >
                  Batal
                </SpringButton>
              </div>
            ) : (
              <SpringButton
                size="sm"
                variant="ghost"
                onClick={() => setConfirmDelete(true)}
                className="text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
              >
                <Trash2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                Hapus
              </SpringButton>
            )
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2 ml-auto">
            <SpringButton variant="ghost" onClick={() => onOpenChange(false)}>
              Tutup
            </SpringButton>
            <SpringButton type="submit" variant="primary" disabled={submitting}>
              {submitting
                ? "Menyimpan..."
                : selectedEvent
                  ? "Simpan Perubahan"
                  : "Simpan Jadwal"}
            </SpringButton>
          </div>
        </div>
      </form>
    </AdaptiveSheet>
  );
}
