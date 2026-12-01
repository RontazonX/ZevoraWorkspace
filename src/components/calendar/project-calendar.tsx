"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
} from "lucide-react";
import { useWorkspace } from "@/context/workspace-context";
import {
  SegmentedControl,
  SpringButton,
  SurfaceCard,
} from "@/components/ui/motion-primitives";
import { AdaptiveSheet } from "@/components/ui/adaptive-sheet";
import { SPRING_SNAPPY, TAP_TACTILE } from "@/lib/motion";
import {
  CALENDAR_LEVEL_MAP,
  type CalendarEvent,
  type CalendarEventLevel,
} from "@/types/zevora";
import { cn, formatCurrency } from "@/lib/utils";
import {
  addDays,
  CALENDAR_SOURCE_META,
  formatFullDay,
  formatMonthShort,
  formatMonthYear,
  formatShortDayHeader,
  formatWeekRange,
  getMonthGrid,
  getWeekDays,
  isDateInRange,
  isSameDay,
  parseDateKey,
  parseHourFromTime,
  sortCalendarItems,
  toDateKey,
  WEEKDAY_LABELS,
  type CalendarSourceType,
  type CalendarViewMode,
  type UnifiedCalendarItem,
} from "./calendar-utils";
import { CalendarEventModal } from "./calendar-event-modal";

const SOURCE_ORDER: CalendarSourceType[] = [
  "event",
  "task",
  "milestone",
  "project",
  "payment",
];

const WEEK_HOURS = Array.from({ length: 13 }, (_, idx) => idx + 8); // 08:00 - 20:00
const DAY_HOURS = Array.from({ length: 15 }, (_, idx) => idx + 7); // 07:00 - 21:00

export function ProjectCalendar() {
  const router = useRouter();
  const {
    projects,
    milestones,
    tasks,
    payments,
    events,
    openTaskDetail,
  } = useWorkspace();

  const [viewMode, setViewMode] = useState<CalendarViewMode>("month");
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());
  const [selectedDayKey, setSelectedDayKey] = useState<string>(() =>
    toDateKey(new Date())
  );
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [enabledSources, setEnabledSources] = useState<
    Record<CalendarSourceType, boolean>
  >({
    event: true,
    task: true,
    milestone: true,
    project: true,
    payment: true,
  });

  // Modal state untuk Add / Edit event
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [modalStartDate, setModalStartDate] = useState<string>("");
  const [modalEndDate, setModalEndDate] = useState<string>("");
  const [modalStartTime, setModalStartTime] = useState<string>("");

  // Day overflow modal state (saat klik "+N lainnya" di Month view)
  const [overflowDayKey, setOverflowDayKey] = useState<string | null>(null);

  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toDateKey(today), [today]);

  const projectById = useMemo(() => {
    const map = new Map<string, (typeof projects)[number]>();
    for (const p of projects) {
      map.set(p.id, p);
    }
    return map;
  }, [projects]);

  // Gabungkan event kalender kustom + tenggat task, milestone, proyek, termin
  const allItems = useMemo<UnifiedCalendarItem[]>(() => {
    const list: UnifiedCalendarItem[] = [];

    for (const ev of events) {
      const proj = ev.project_id ? projectById.get(ev.project_id) : undefined;
      list.push({
        id: `event:${ev.id}`,
        entityId: ev.id,
        source: "event",
        title: ev.title,
        startDate: ev.start_date,
        endDate: ev.end_date || ev.start_date,
        startTime: ev.start_time,
        endTime: ev.end_time,
        level: ev.level,
        projectId: ev.project_id,
        projectSlug: proj?.slug,
        clientName: proj?.client_name,
        subtitle: ev.notes || (proj ? proj.name : "Agenda Studio"),
        rawEvent: ev,
      });
    }

    for (const task of tasks) {
      if (!task.due_date) continue;
      const proj = projectById.get(task.project_id);
      const level: CalendarEventLevel =
        task.status === "done"
          ? "success"
          : task.priority === "urgent" || task.priority === "high"
            ? "danger"
            : task.status === "client_review"
              ? "info"
              : "primary";
      list.push({
        id: `task:${task.id}`,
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
        subtitle: proj ? `${proj.client_name} · Task` : "Task",
        isDone: task.status === "done",
      });
    }

    for (const ms of milestones) {
      if (!ms.due_date) continue;
      const proj = projectById.get(ms.project_id);
      const level: CalendarEventLevel =
        ms.status === "completed"
          ? "success"
          : ms.status === "active"
            ? "warning"
            : "info";
      list.push({
        id: `milestone:${ms.id}`,
        entityId: ms.id,
        source: "milestone",
        title: ms.title,
        startDate: ms.due_date,
        endDate: ms.due_date,
        startTime: null,
        endTime: null,
        level,
        projectId: ms.project_id,
        projectSlug: proj?.slug,
        clientName: proj?.client_name,
        subtitle: proj ? `${proj.client_name} · Milestone` : "Milestone",
        isDone: ms.status === "completed",
      });
    }

    for (const proj of projects) {
      if (!proj.target_date) continue;
      list.push({
        id: `project:${proj.id}`,
        entityId: proj.id,
        source: "project",
        title: `Target Selesai: ${proj.name}`,
        startDate: proj.target_date,
        endDate: proj.target_date,
        startTime: null,
        endTime: null,
        level: proj.phase === "completed" ? "success" : "danger",
        projectId: proj.id,
        projectSlug: proj.slug,
        clientName: proj.client_name,
        subtitle: proj.client_name,
        isDone: proj.phase === "completed",
      });
    }

    for (const pay of payments) {
      if (!pay.due_date) continue;
      const proj = projectById.get(pay.project_id);
      const level: CalendarEventLevel =
        pay.status === "paid"
          ? "success"
          : pay.status === "invoiced"
            ? "warning"
            : "danger";
      list.push({
        id: `payment:${pay.id}`,
        entityId: pay.id,
        source: "payment",
        title: `${pay.label}${pay.amount > 0 ? ` (${formatCurrency(pay.amount, pay.currency)})` : ""}`,
        startDate: pay.due_date,
        endDate: pay.due_date,
        startTime: null,
        endTime: null,
        level,
        projectId: pay.project_id,
        projectSlug: proj?.slug,
        clientName: proj?.client_name,
        subtitle: proj ? `${proj.client_name} · Termin` : "Termin",
        isDone: pay.status === "paid",
      });
    }

    return sortCalendarItems(list);
  }, [events, tasks, milestones, projects, payments, projectById]);

  const projectScopedItems = useMemo(() => {
    if (projectFilter === "all") return allItems;
    return allItems.filter((item) => item.projectId === projectFilter);
  }, [allItems, projectFilter]);

  const sourceCounts = useMemo(() => {
    const counts: Record<CalendarSourceType, number> = {
      event: 0,
      task: 0,
      milestone: 0,
      project: 0,
      payment: 0,
    };
    for (const item of projectScopedItems) {
      counts[item.source] += 1;
    }
    return counts;
  }, [projectScopedItems]);

  const filteredItems = useMemo(
    () => projectScopedItems.filter((item) => enabledSources[item.source]),
    [projectScopedItems, enabledSources]
  );

  const getItemsForDay = (dayKey: string): UnifiedCalendarItem[] =>
    filteredItems.filter((item) =>
      isDateInRange(dayKey, item.startDate, item.endDate)
    );

  const openCreateModal = (dateKey?: string, startTime?: string) => {
    const targetDate = dateKey || selectedDayKey || todayKey;
    setEditingEvent(null);
    setModalStartDate(targetDate);
    setModalEndDate(targetDate);
    setModalStartTime(startTime || "");
    setModalOpen(true);
  };

  const handleItemActivate = (item: UnifiedCalendarItem) => {
    if (item.source === "event" && item.rawEvent) {
      setEditingEvent(item.rawEvent);
      setModalStartDate(item.rawEvent.start_date);
      setModalEndDate(item.rawEvent.end_date);
      setModalStartTime(item.rawEvent.start_time || "");
      setModalOpen(true);
      return;
    }
    if (item.source === "task") {
      openTaskDetail(item.entityId);
      return;
    }
    if (
      (item.source === "milestone" || item.source === "project") &&
      item.projectSlug
    ) {
      router.push(`/projects/${item.projectSlug}`);
      return;
    }
    if (item.source === "payment") {
      router.push("/finance");
    }
  };

  const toggleSource = (source: CalendarSourceType) => {
    setEnabledSources((prev) => ({ ...prev, [source]: !prev[source] }));
  };

  const navigatePeriod = (direction: -1 | 1) => {
    setCursorDate((prev) => {
      if (viewMode === "month") {
        return new Date(prev.getFullYear(), prev.getMonth() + direction, 1);
      }
      if (viewMode === "week") {
        return addDays(prev, direction * 7);
      }
      if (viewMode === "day") {
        const next = addDays(prev, direction);
        setSelectedDayKey(toDateKey(next));
        return next;
      }
      return new Date(prev.getFullYear() + direction, prev.getMonth(), 1);
    });
  };

  const goToToday = () => {
    const now = new Date();
    setCursorDate(now);
    setSelectedDayKey(toDateKey(now));
  };

  const periodTitle = useMemo(() => {
    if (viewMode === "month") return formatMonthYear(cursorDate);
    if (viewMode === "week") return formatWeekRange(cursorDate);
    if (viewMode === "day") return formatFullDay(cursorDate);
    return String(cursorDate.getFullYear());
  }, [viewMode, cursorDate]);

  const monthDays = useMemo(
    () => getMonthGrid(cursorDate.getFullYear(), cursorDate.getMonth()),
    [cursorDate]
  );

  const weekDays = useMemo(() => getWeekDays(cursorDate), [cursorDate]);

  const selectedDayItems = useMemo(
    () => getItemsForDay(selectedDayKey),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filteredItems, selectedDayKey]
  );

  const overflowDayItems = useMemo(
    () => (overflowDayKey ? getItemsForDay(overflowDayKey) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filteredItems, overflowDayKey]
  );

  const activeDayKey = toDateKey(cursorDate);
  const activeDayItems = useMemo(
    () => getItemsForDay(activeDayKey),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filteredItems, activeDayKey]
  );

  return (
    <div className="space-y-4">
      {/* Filter Bar: Proyek & Sumber Jadwal */}
      <SurfaceCard className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {SOURCE_ORDER.map((source) => {
            const active = enabledSources[source];
            const meta = CALENDAR_SOURCE_META[source];
            return (
              <motion.button
                key={source}
                type="button"
                whileTap={TAP_TACTILE}
                transition={SPRING_SNAPPY}
                aria-pressed={active}
                onClick={() => toggleSource(source)}
                className={cn(
                  "min-h-[36px] px-3 rounded-lg text-xs font-medium border inline-flex items-center gap-1.5",
                  active
                    ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white"
                    : "bg-white dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400 border-black/10 dark:border-white/15"
                )}
              >
                <span>{meta.label}</span>
                <span
                  className={cn(
                    "text-[11px] tabular-nums px-1.5 py-0.5 rounded-md",
                    active
                      ? "bg-white/15 text-white dark:bg-black/10 dark:text-zinc-950"
                      : "bg-black/[0.04] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400"
                  )}
                >
                  {sourceCounts[source]}
                </span>
              </motion.button>
            );
          })}
        </div>

        <div className="shrink-0">
          <label htmlFor="calendar-project-filter" className="sr-only">
            Filter proyek client
          </label>
          <select
            id="calendar-project-filter"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="w-full sm:w-auto min-h-[38px] px-3.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-xs font-medium text-zinc-900 dark:text-zinc-100"
          >
            <option value="all">Semua Proyek</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.client_name} ({p.name})
              </option>
            ))}
          </select>
        </div>
      </SurfaceCard>

      {/* Main Calendar Container */}
      <SurfaceCard className="overflow-hidden">
        {/* Toolbar ala TailAdmin dalam gaya Zevora */}
        <div className="p-4 sm:p-5 border-b border-black/5 dark:border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5">
              <motion.button
                type="button"
                aria-label="Periode sebelumnya"
                whileTap={TAP_TACTILE}
                transition={SPRING_SNAPPY}
                onClick={() => navigatePeriod(-1)}
                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-zinc-700 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <ChevronLeft className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </motion.button>
              <SpringButton size="sm" variant="secondary" onClick={goToToday}>
                Hari Ini
              </SpringButton>
              <motion.button
                type="button"
                aria-label="Periode berikutnya"
                whileTap={TAP_TACTILE}
                transition={SPRING_SNAPPY}
                onClick={() => navigatePeriod(1)}
                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-zinc-700 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <ChevronRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </motion.button>
            </div>

            <SpringButton
              size="sm"
              variant="primary"
              onClick={() =>
                openCreateModal(
                  viewMode === "day" ? activeDayKey : selectedDayKey
                )
              }
            >
              <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              Jadwal Baru
            </SpringButton>
          </div>

          <h2 className="text-base sm:text-lg font-semibold tracking-[-0.02em] text-zinc-950 dark:text-white capitalize tabular-nums">
            {periodTitle}
          </h2>

          <SegmentedControl
            layoutId="calendar-view-tabs"
            ariaLabel="Pilih tampilan kalender"
            value={viewMode}
            onChange={(next) => {
              setViewMode(next);
              if (next === "day" && selectedDayKey) {
                setCursorDate(parseDateKey(selectedDayKey));
              }
            }}
            options={[
              { value: "month", label: "Bulan" },
              { value: "week", label: "Minggu" },
              { value: "day", label: "Hari" },
              { value: "year", label: "Tahun" },
            ]}
          />
        </div>

        {/* VIEW 1: MONTH */}
        {viewMode === "month" && (
          <div>
            <div className="grid grid-cols-7 border-b border-black/5 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02]">
              {WEEKDAY_LABELS.map((day) => (
                <div
                  key={day}
                  className="py-2.5 text-center text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400"
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7">
              {monthDays.map((dateObj, idx) => {
                const dayKey = toDateKey(dateObj);
                const isCurrentMonth =
                  dateObj.getMonth() === cursorDate.getMonth();
                const isTodayCell = dayKey === todayKey;
                const isSelectedMobile = dayKey === selectedDayKey;
                const dayItems = getItemsForDay(dayKey);
                const visibleDesktop = dayItems.slice(0, 3);
                const hiddenCount = Math.max(0, dayItems.length - 3);

                return (
                  <div
                    key={dayKey}
                    className={cn(
                      "group min-h-[68px] sm:min-h-[124px] p-1.5 sm:p-2 border-b border-r border-black/5 dark:border-white/10 flex flex-col gap-1 transition-colors",
                      (idx + 1) % 7 === 0 && "border-r-0",
                      !isCurrentMonth && "bg-black/[0.015] dark:bg-white/[0.015]",
                      isTodayCell && "bg-[#0071E3]/[0.04] dark:bg-[#0A84FF]/[0.07]",
                      isSelectedMobile &&
                        "sm:bg-transparent ring-1 ring-inset ring-[#0071E3]/40 sm:ring-0"
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDayKey(dayKey);
                        }}
                        onDoubleClick={() => openCreateModal(dayKey)}
                        aria-label={formatFullDay(dateObj)}
                        className={cn(
                          "w-7 h-7 inline-flex items-center justify-center rounded-md text-xs font-semibold tabular-nums",
                          isTodayCell
                            ? "bg-[#0071E3] text-white dark:bg-[#0A84FF]"
                            : isCurrentMonth
                              ? "text-zinc-900 hover:bg-black/5 dark:text-zinc-100 dark:hover:bg-white/10"
                              : "text-zinc-400 dark:text-zinc-600"
                        )}
                      >
                        {dateObj.getDate()}
                      </button>

                      <button
                        type="button"
                        aria-label={`Tambah jadwal pada ${formatFullDay(dateObj)}`}
                        onClick={() => openCreateModal(dayKey)}
                        className="hidden sm:inline-flex opacity-0 group-hover:opacity-100 focus-visible:opacity-100 w-6 h-6 items-center justify-center rounded-md text-zinc-500 hover:bg-black/5 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <Plus className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>

                    {/* Indikator ringkas di layar mobile (< sm) */}
                    {dayItems.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedDayKey(dayKey)}
                        aria-label={`${dayItems.length} agenda pada ${formatFullDay(dateObj)}`}
                        className="sm:hidden mt-1 flex items-center justify-center gap-1 py-1"
                      >
                        {dayItems.slice(0, 3).map((item) => (
                          <span
                            key={item.id}
                            className={cn(
                              "w-1.5 h-1.5 rounded-full",
                              CALENDAR_LEVEL_MAP[item.level].dotClass
                            )}
                          />
                        ))}
                        {dayItems.length > 3 && (
                          <span className="text-[10px] font-semibold tabular-nums text-zinc-500 dark:text-zinc-400">
                            +{dayItems.length - 3}
                          </span>
                        )}
                      </button>
                    )}

                    {/* Daftar chip event di tablet & desktop (>= sm) */}
                    <div className="hidden sm:flex flex-col gap-1 flex-1 min-w-0">
                      {visibleDesktop.map((item) => (
                        <CalendarEventChip
                          key={item.id}
                          item={item}
                          onClick={() => handleItemActivate(item)}
                        />
                      ))}

                      {hiddenCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setOverflowDayKey(dayKey)}
                          className="text-left px-1.5 py-0.5 rounded-md text-[11px] font-semibold text-[#0071E3] hover:bg-[#0071E3]/10 dark:text-[#0A84FF] dark:hover:bg-[#0A84FF]/15"
                        >
                          +{hiddenCount} lainnya
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Panel Agenda Harian Mobile (< sm) */}
            <div className="sm:hidden p-4 border-t border-black/5 dark:border-white/10 space-y-3 bg-black/[0.015] dark:bg-white/[0.02]">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  {formatFullDay(parseDateKey(selectedDayKey))}
                </h3>
                <SpringButton
                  size="sm"
                  variant="secondary"
                  onClick={() => openCreateModal(selectedDayKey)}
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  Tambah
                </SpringButton>
              </div>
              {selectedDayItems.length === 0 ? (
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  Belum ada jadwal atau tenggat pada tanggal ini.
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedDayItems.map((item) => (
                    <CalendarAgendaRow
                      key={item.id}
                      item={item}
                      onClick={() => handleItemActivate(item)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW 2: WEEK */}
        {viewMode === "week" && (
          <div className="overflow-x-auto">
            <div className="min-w-[760px]">
              {/* Header hari Senin - Minggu */}
              <div className="grid grid-cols-[68px_repeat(7,minmax(0,1fr))] border-b border-black/5 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02]">
                <div className="p-2.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 flex items-center justify-center border-r border-black/5 dark:border-white/10">
                  WIB
                </div>
                {weekDays.map((day) => {
                  const key = toDateKey(day);
                  const isTodayCol = key === todayKey;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setCursorDate(day);
                        setSelectedDayKey(key);
                        setViewMode("day");
                      }}
                      className={cn(
                        "py-2.5 px-2 text-center text-xs font-semibold uppercase tracking-wide border-r last:border-r-0 border-black/5 dark:border-white/10 hover:bg-black/[0.03] dark:hover:bg-white/[0.04]",
                        isTodayCol
                          ? "text-[#0071E3] dark:text-[#0A84FF] bg-[#0071E3]/[0.05] dark:bg-[#0A84FF]/[0.08]"
                          : "text-zinc-700 dark:text-zinc-300"
                      )}
                    >
                      {formatShortDayHeader(day)}
                    </button>
                  );
                })}
              </div>

              {/* Baris All-day & Tenggat */}
              <div className="grid grid-cols-[68px_repeat(7,minmax(0,1fr))] border-b border-black/10 dark:border-white/10 bg-black/[0.015] dark:bg-white/[0.015]">
                <div className="p-2 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 flex items-start justify-center border-r border-black/5 dark:border-white/10">
                  Seharian
                </div>
                {weekDays.map((day) => {
                  const key = toDateKey(day);
                  const allDayItems = getItemsForDay(key).filter(
                    (it) => parseHourFromTime(it.startTime) === null
                  );
                  return (
                    <div
                      key={key}
                      className="p-1.5 min-h-[54px] space-y-1 border-r last:border-r-0 border-black/5 dark:border-white/10"
                    >
                      {allDayItems.map((item) => (
                        <CalendarEventChip
                          key={item.id}
                          item={item}
                          onClick={() => handleItemActivate(item)}
                        />
                      ))}
                    </div>
                  );
                })}
              </div>

              {/* Grid jam 08:00 - 20:00 */}
              <div className="divide-y divide-black/5 dark:divide-white/10">
                {WEEK_HOURS.map((hour) => {
                  const hourLabel = `${String(hour).padStart(2, "0")}:00`;
                  return (
                    <div
                      key={hour}
                      className="grid grid-cols-[68px_repeat(7,minmax(0,1fr))]"
                    >
                      <div className="p-2 text-[11px] font-medium tabular-nums text-zinc-500 dark:text-zinc-400 text-center border-r border-black/5 dark:border-white/10">
                        {hourLabel}
                      </div>
                      {weekDays.map((day) => {
                        const key = toDateKey(day);
                        const isTodayCol = key === todayKey;
                        const slotItems = getItemsForDay(key).filter(
                          (it) => parseHourFromTime(it.startTime) === hour
                        );
                        return (
                          <div
                            key={`${key}-${hour}`}
                            className={cn(
                              "group relative min-h-[52px] p-1 border-r last:border-r-0 border-black/5 dark:border-white/10 space-y-1",
                              isTodayCol &&
                                "bg-[#0071E3]/[0.025] dark:bg-[#0A84FF]/[0.04]"
                            )}
                          >
                            {slotItems.map((item) => (
                              <CalendarEventChip
                                key={item.id}
                                item={item}
                                onClick={() => handleItemActivate(item)}
                              />
                            ))}
                            <button
                              type="button"
                              aria-label={`Tambah jadwal ${formatShortDayHeader(day)} pukul ${hourLabel}`}
                              onClick={() => openCreateModal(key, hourLabel)}
                              className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 w-full py-0.5 rounded-md text-[11px] text-zinc-500 hover:bg-black/5 dark:text-zinc-400 dark:hover:bg-white/10 inline-flex items-center justify-center"
                            >
                              <Plus className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 3: DAY */}
        {viewMode === "day" && (
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-8 border-b lg:border-b-0 lg:border-r border-black/5 dark:border-white/10">
              {/* All-day strip */}
              <div className="p-3 sm:p-4 border-b border-black/5 dark:border-white/10 bg-black/[0.015] dark:bg-white/[0.02] space-y-2">
                <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                  Agenda Seharian & Tenggat
                </p>
                {activeDayItems.filter(
                  (it) => parseHourFromTime(it.startTime) === null
                ).length === 0 ? (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Tidak ada agenda seharian atau tenggat pada hari ini.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {activeDayItems
                      .filter((it) => parseHourFromTime(it.startTime) === null)
                      .map((item) => (
                        <CalendarEventChip
                          key={item.id}
                          item={item}
                          onClick={() => handleItemActivate(item)}
                        />
                      ))}
                  </div>
                )}
              </div>

              {/* Hourly slots */}
              <div className="divide-y divide-black/5 dark:divide-white/10">
                {DAY_HOURS.map((hour) => {
                  const hourLabel = `${String(hour).padStart(2, "0")}:00`;
                  const slotItems = activeDayItems.filter(
                    (it) => parseHourFromTime(it.startTime) === hour
                  );
                  return (
                    <div
                      key={hour}
                      className="group grid grid-cols-[72px_1fr] min-h-[54px]"
                    >
                      <div className="p-2.5 text-xs font-medium tabular-nums text-zinc-500 dark:text-zinc-400 text-center border-r border-black/5 dark:border-white/10">
                        {hourLabel}
                      </div>
                      <div className="p-2 flex items-center justify-between gap-2">
                        <div className="flex-1 space-y-1.5 min-w-0">
                          {slotItems.map((item) => (
                            <CalendarEventChip
                              key={item.id}
                              item={item}
                              onClick={() => handleItemActivate(item)}
                            />
                          ))}
                        </div>
                        <button
                          type="button"
                          aria-label={`Tambah jadwal pukul ${hourLabel}`}
                          onClick={() =>
                            openCreateModal(activeDayKey, hourLabel)
                          }
                          className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 shrink-0 min-h-[32px] px-2.5 rounded-md text-xs font-medium text-zinc-600 hover:bg-black/5 dark:text-zinc-400 dark:hover:bg-white/10 inline-flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Tambah
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Sidebar Ringkasan Hari Ini */}
            <div className="lg:col-span-4 p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  Ringkasan Hari Ini ({activeDayItems.length})
                </h3>
                <SpringButton
                  size="sm"
                  variant="secondary"
                  onClick={() => openCreateModal(activeDayKey)}
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  Jadwal
                </SpringButton>
              </div>

              {activeDayItems.length === 0 ? (
                <div className="rounded-lg border border-dashed border-black/10 dark:border-white/10 p-5 text-center space-y-2">
                  <CalendarDays
                    className="w-5 h-5 mx-auto text-zinc-500 dark:text-zinc-400"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    Jadwal hari ini masih kosong. Tambahkan meeting atau blok
                    waktu kerja di sini.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {activeDayItems.map((item) => (
                    <CalendarAgendaRow
                      key={item.id}
                      item={item}
                      onClick={() => handleItemActivate(item)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW 4: YEAR */}
        {viewMode === "year" && (
          <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 12 }, (_, monthIdx) => {
              const year = cursorDate.getFullYear();
              const cells = getMonthGrid(year, monthIdx);
              return (
                <div
                  key={monthIdx}
                  className="p-3.5 rounded-lg bg-black/[0.02] dark:bg-white/[0.025] border border-black/5 dark:border-white/10 space-y-2.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setCursorDate(new Date(year, monthIdx, 1));
                      setViewMode("month");
                    }}
                    className="w-full text-left text-sm font-semibold text-zinc-950 dark:text-zinc-50 hover:text-[#0071E3] dark:hover:text-[#0A84FF] capitalize"
                  >
                    {formatMonthShort(monthIdx, year)}
                  </button>

                  <div className="grid grid-cols-7 gap-1 text-center">
                    {WEEKDAY_LABELS.map((w) => (
                      <span
                        key={w}
                        className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400"
                      >
                        {w.slice(0, 1)}
                      </span>
                    ))}
                    {cells.map((cellDate) => {
                      const key = toDateKey(cellDate);
                      const inMonth = cellDate.getMonth() === monthIdx;
                      const isTodayCell = isSameDay(cellDate, today);
                      const cellItems = inMonth ? getItemsForDay(key) : [];
                      const primaryDot =
                        cellItems[0] &&
                        CALENDAR_LEVEL_MAP[cellItems[0].level].dotClass;

                      return (
                        <button
                          key={key}
                          type="button"
                          disabled={!inMonth}
                          onClick={() => {
                            setCursorDate(cellDate);
                            setSelectedDayKey(key);
                            setViewMode("day");
                          }}
                          className={cn(
                            "h-7 rounded-md text-[11px] font-medium tabular-nums flex flex-col items-center justify-center",
                            !inMonth && "opacity-0 pointer-events-none",
                            isTodayCell
                              ? "bg-[#0071E3] text-white dark:bg-[#0A84FF] font-semibold"
                              : inMonth
                                ? "text-zinc-800 hover:bg-black/5 dark:text-zinc-200 dark:hover:bg-white/10"
                                : ""
                          )}
                        >
                          <span>{cellDate.getDate()}</span>
                          {primaryDot && (
                            <span
                              className={cn(
                                "w-1 h-1 rounded-full mt-0.5",
                                isTodayCell ? "bg-white" : primaryDot
                              )}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SurfaceCard>

      {/* Overflow Modal (+N lainnya di Month View) */}
      <AdaptiveSheet
        open={Boolean(overflowDayKey)}
        onOpenChange={(open) => {
          if (!open) setOverflowDayKey(null);
        }}
        title={
          overflowDayKey
            ? formatFullDay(parseDateKey(overflowDayKey))
            : "Agenda Tanggal"
        }
        description="Seluruh jadwal, tenggat task, milestone, dan termin pada tanggal ini."
      >
        <div className="space-y-3">
          {overflowDayItems.map((item) => (
            <CalendarAgendaRow
              key={item.id}
              item={item}
              onClick={() => {
                const target = item;
                setOverflowDayKey(null);
                handleItemActivate(target);
              }}
            />
          ))}
          <div className="pt-2 border-t border-black/5 dark:border-white/10 flex justify-end">
            <SpringButton
              size="sm"
              variant="primary"
              onClick={() => {
                const day = overflowDayKey || todayKey;
                setOverflowDayKey(null);
                openCreateModal(day);
              }}
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              Tambah Jadwal di Tanggal Ini
            </SpringButton>
          </div>
        </div>
      </AdaptiveSheet>

      {/* Add / Edit Event Modal */}
      <CalendarEventModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        selectedEvent={editingEvent}
        initialStartDate={modalStartDate}
        initialEndDate={modalEndDate}
        initialStartTime={modalStartTime}
        defaultProjectId={projectFilter !== "all" ? projectFilter : undefined}
      />
    </div>
  );
}

function CalendarEventChip({
  item,
  onClick,
}: {
  item: UnifiedCalendarItem;
  onClick: () => void;
}) {
  const colors = CALENDAR_LEVEL_MAP[item.level];
  const sourceLabel = CALENDAR_SOURCE_META[item.source].shortLabel;

  return (
    <motion.button
      type="button"
      whileTap={TAP_TACTILE}
      transition={SPRING_SNAPPY}
      onClick={onClick}
      title={`${sourceLabel}: ${item.title}${item.clientName ? ` (${item.clientName})` : ""}`}
      className={cn(
        "w-full text-left flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[11px] leading-tight min-w-0",
        colors.chipClass
      )}
    >
      <span
        className={cn("w-1 h-3.5 shrink-0 rounded-full", colors.barClass)}
        aria-hidden="true"
      />
      {item.startTime && (
        <span
          className={cn(
            "shrink-0 font-semibold tabular-nums text-[10px]",
            colors.textClass
          )}
        >
          {item.startTime}
        </span>
      )}
      <span
        className={cn(
          "truncate font-medium text-zinc-900 dark:text-zinc-100",
          item.isDone && "line-through opacity-60"
        )}
      >
        {item.title}
      </span>
    </motion.button>
  );
}

export function CalendarAgendaRow({
  item,
  onClick,
}: {
  item: UnifiedCalendarItem;
  onClick: () => void;
}) {
  const colors = CALENDAR_LEVEL_MAP[item.level];
  const sourceLabel = CALENDAR_SOURCE_META[item.source].shortLabel;

  return (
    <motion.button
      type="button"
      whileTap={TAP_TACTILE}
      transition={SPRING_SNAPPY}
      onClick={onClick}
      className={cn(
        "w-full text-left p-3 rounded-lg flex items-start justify-between gap-3",
        colors.chipClass
      )}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <span
          className={cn("w-1 self-stretch shrink-0 rounded-full", colors.barClass)}
          aria-hidden="true"
        />
        <div className="min-w-0 space-y-0.5">
          <p
            className={cn(
              "text-xs font-semibold text-zinc-950 dark:text-zinc-50 truncate",
              item.isDone && "line-through opacity-60"
            )}
          >
            {item.title}
          </p>
          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate">
            {sourceLabel}
            {item.subtitle ? ` · ${item.subtitle}` : ""}
          </p>
        </div>
      </div>

      {item.startTime && (
        <span
          className={cn(
            "shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums",
            colors.textClass
          )}
        >
          <Clock className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
          {item.startTime}
          {item.endTime ? ` - ${item.endTime}` : ""}
        </span>
      )}
    </motion.button>
  );
}
