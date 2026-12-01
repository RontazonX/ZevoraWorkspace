"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { CalendarDays, Clock } from "lucide-react";
import { useWorkspace } from "@/context/workspace-context";
import { SurfaceCard } from "@/components/ui/motion-primitives";
import { ErrorState, LoadingState } from "@/components/ui/state-views";
import { ProjectCalendar } from "@/components/calendar/project-calendar";
import { CalendarEventModal } from "@/components/calendar/calendar-event-modal";
import {
  addDays,
  CALENDAR_SOURCE_META,
  sortCalendarItems,
  toDateKey,
  type UnifiedCalendarItem,
} from "@/components/calendar/calendar-utils";
import { SPRING_SNAPPY, TAP_TACTILE } from "@/lib/motion";
import {
  CALENDAR_LEVEL_MAP,
  type CalendarEvent,
  type CalendarEventLevel,
} from "@/types/zevora";
import { cn, formatShortDate } from "@/lib/utils";

export default function CalendarPage() {
  const router = useRouter();
  const {
    isLoading,
    error,
    retryLoad,
    events,
    tasks,
    milestones,
    projects,
    payments,
    openTaskDetail,
  } = useWorkspace();

  const [editingUpcomingEvent, setEditingUpcomingEvent] =
    useState<CalendarEvent | null>(null);

  const upcomingItems = useMemo(() => {
    const now = new Date();
    const todayKey = toDateKey(now);
    const next7Key = toDateKey(addDays(now, 7));

    const projectById = new Map(projects.map((p) => [p.id, p]));
    const items: UnifiedCalendarItem[] = [];

    for (const ev of events) {
      const endKey = ev.end_date || ev.start_date;
      if (endKey < todayKey || ev.start_date > next7Key) continue;
      const proj = ev.project_id ? projectById.get(ev.project_id) : undefined;
      items.push({
        id: `up-ev-${ev.id}`,
        entityId: ev.id,
        source: "event",
        title: ev.title,
        startDate: ev.start_date < todayKey ? todayKey : ev.start_date,
        endDate: endKey,
        startTime: ev.start_time,
        endTime: ev.end_time,
        level: ev.level,
        projectId: ev.project_id,
        projectSlug: proj?.slug,
        clientName: proj?.client_name,
        subtitle: proj ? proj.client_name : "Agenda Studio",
        rawEvent: ev,
      });
    }

    for (const task of tasks) {
      if (!task.due_date || task.status === "done") continue;
      if (task.due_date < todayKey || task.due_date > next7Key) continue;
      const proj = projectById.get(task.project_id);
      const level: CalendarEventLevel =
        task.priority === "urgent" || task.priority === "high"
          ? "danger"
          : "primary";
      items.push({
        id: `up-task-${task.id}`,
        entityId: task.id,
        source: "task",
        title: task.title,
        startDate: task.due_date,
        endDate: task.due_date,
        startTime: null,
        endTime: null,
        level,
        projectId: task.project_id,
        projectSlug: proj?.slug,
        clientName: proj?.client_name,
        subtitle: proj ? proj.client_name : "Task",
      });
    }

    for (const ms of milestones) {
      if (!ms.due_date || ms.status === "completed") continue;
      if (ms.due_date < todayKey || ms.due_date > next7Key) continue;
      const proj = projectById.get(ms.project_id);
      items.push({
        id: `up-ms-${ms.id}`,
        entityId: ms.id,
        source: "milestone",
        title: ms.title,
        startDate: ms.due_date,
        endDate: ms.due_date,
        startTime: null,
        endTime: null,
        level: "warning",
        projectId: ms.project_id,
        projectSlug: proj?.slug,
        clientName: proj?.client_name,
        subtitle: proj ? proj.client_name : "Milestone",
      });
    }

    for (const proj of projects) {
      if (!proj.target_date || proj.phase === "completed") continue;
      if (proj.target_date < todayKey || proj.target_date > next7Key) continue;
      items.push({
        id: `up-proj-${proj.id}`,
        entityId: proj.id,
        source: "project",
        title: `Target Selesai: ${proj.name}`,
        startDate: proj.target_date,
        endDate: proj.target_date,
        startTime: null,
        endTime: null,
        level: "danger",
        projectId: proj.id,
        projectSlug: proj.slug,
        clientName: proj.client_name,
        subtitle: proj.client_name,
      });
    }

    for (const pay of payments) {
      if (!pay.due_date || pay.status === "paid") continue;
      if (pay.due_date < todayKey || pay.due_date > next7Key) continue;
      const proj = projectById.get(pay.project_id);
      items.push({
        id: `up-pay-${pay.id}`,
        entityId: pay.id,
        source: "payment",
        title: `Termin: ${pay.label}`,
        startDate: pay.due_date,
        endDate: pay.due_date,
        startTime: null,
        endTime: null,
        level: pay.status === "invoiced" ? "warning" : "info",
        projectId: pay.project_id,
        projectSlug: proj?.slug,
        clientName: proj?.client_name,
        subtitle: proj ? proj.client_name : "Termin Proyek",
      });
    }

    return sortCalendarItems(items);
  }, [events, tasks, milestones, projects, payments]);

  if (isLoading) {
    return <LoadingState label="Menyiapkan kalender jadwal proyek..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={retryLoad} />;
  }

  return (
    <div className="space-y-6">
      <section className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-zinc-950 dark:text-white">
          Calendar
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Atur jadwal meeting, demo staging, tenggat task, milestone, dan termin
          seluruh proyek Zevora dalam satu tampilan.
        </p>
      </section>

      <ProjectCalendar />

      {/* Agenda 7 Hari ke Depan */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
            Agenda 7 Hari ke Depan ({upcomingItems.length})
          </h2>
          <Link
            href="/tasks"
            className="text-xs font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline"
          >
            Lihat semua task
          </Link>
        </div>

        <SurfaceCard className="p-4 sm:p-5">
          {upcomingItems.length === 0 ? (
            <div className="py-6 text-center space-y-1.5">
              <CalendarDays
                className="w-5 h-5 mx-auto text-zinc-500 dark:text-zinc-400"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                Belum ada jadwal dalam 7 hari ke depan
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Klik tanggal di kalender atau tombol Jadwal Baru untuk mulai
                menyusun agenda tim.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-black/5 dark:divide-white/10">
              {upcomingItems.map((item) => {
                const colors = CALENDAR_LEVEL_MAP[item.level];
                const sourceLabel = CALENDAR_SOURCE_META[item.source].shortLabel;

                const handleClick = () => {
                  if (item.source === "event" && item.rawEvent) {
                    setEditingUpcomingEvent(item.rawEvent);
                  } else if (item.source === "task") {
                    openTaskDetail(item.entityId);
                  } else if (item.projectSlug) {
                    router.push(`/projects/${item.projectSlug}`);
                  }
                };

                return (
                  <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                    <motion.button
                      type="button"
                      whileTap={TAP_TACTILE}
                      transition={SPRING_SNAPPY}
                      onClick={handleClick}
                      className="w-full text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg p-2 -mx-2 hover:bg-black/[0.025] dark:hover:bg-white/[0.03]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={cn(
                            "w-1 h-8 rounded-full shrink-0",
                            colors.barClass
                          )}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50 truncate">
                            {item.title}
                          </p>
                          <p className="text-xs text-zinc-600 dark:text-zinc-400 truncate">
                            {sourceLabel}
                            {item.subtitle ? ` · ${item.subtitle}` : ""}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 text-xs font-medium tabular-nums text-zinc-600 dark:text-zinc-400 shrink-0">
                        <span>{formatShortDate(item.startDate)}</span>
                        {item.startTime && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/[0.04] dark:bg-white/[0.06] text-zinc-800 dark:text-zinc-200">
                            <Clock
                              className="w-3 h-3"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                            {item.startTime}
                          </span>
                        )}
                      </div>
                    </motion.button>
                  </li>
                );
              })}
            </ul>
          )}
        </SurfaceCard>
      </section>

      <CalendarEventModal
        open={Boolean(editingUpcomingEvent)}
        onOpenChange={(open) => {
          if (!open) setEditingUpcomingEvent(null);
        }}
        selectedEvent={editingUpcomingEvent}
      />
    </div>
  );
}
