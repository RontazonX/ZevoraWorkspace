"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Calendar, ChevronLeft, ChevronRight, Clock, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { SPRING_SNAPPY } from "@/lib/motion";

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const MONTH_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const WEEKDAYS_ID = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseIsoDate(value: string): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  const parsed = new Date(y, m - 1, d);
  if (
    parsed.getFullYear() !== y ||
    parsed.getMonth() !== m - 1 ||
    parsed.getDate() !== d
  ) {
    return null;
  }
  return parsed;
}

function formatDisplayDate(value: string): string {
  const parsed = parseIsoDate(value);
  if (!parsed) return "";
  return `${parsed.getDate()} ${MONTH_SHORT_ID[parsed.getMonth()]} ${parsed.getFullYear()}`;
}

function addDaysIso(base: Date, days: number): string {
  const copy = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  return toIsoDate(copy);
}

interface FloatingPos {
  top: number;
  left: number;
  width: number;
  openUp: boolean;
}

export interface CustomDatePickerProps {
  id?: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  min?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}

export function CustomDatePicker({
  id,
  value,
  onChange,
  placeholder = "Pilih tanggal",
  min,
  required = false,
  disabled = false,
  className,
}: CustomDatePickerProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pos, setPos] = useState<FloatingPos>({
    top: 0,
    left: 0,
    width: 304,
    openUp: false,
  });

  const initialMonth = useMemo(() => {
    const parsed = parseIsoDate(value) ?? parseIsoDate(min ?? "") ?? new Date();
    return new Date(parsed.getFullYear(), parsed.getMonth(), 1);
  }, [value, min]);

  const [viewMonth, setViewMonth] = useState<Date>(initialMonth);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (open) {
      const base = parseIsoDate(value) ?? parseIsoDate(min ?? "") ?? new Date();
      setViewMonth(new Date(base.getFullYear(), base.getMonth(), 1));
    }
  }, [open, value, min]);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;

    const updatePosition = () => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const panelWidth = Math.min(312, vw - 16);
      const estimatedHeight = 352;
      const spaceBelow = vh - rect.bottom - 8;
      const openUp = spaceBelow < estimatedHeight && rect.top > spaceBelow;
      const left = Math.max(8, Math.min(rect.left, vw - panelWidth - 8));
      const top = openUp
        ? Math.max(8, rect.top - estimatedHeight - 6)
        : Math.min(vh - estimatedHeight - 8, rect.bottom + 6);
      setPos({ top, left, width: panelWidth, openUp });
    };

    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const calendarDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();

    const cells: Array<{ iso: string; day: number; inMonth: boolean }> = [];
    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthDays - i);
      cells.push({ iso: toIsoDate(d), day: d.getDate(), inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      cells.push({ iso: toIsoDate(d), day, inMonth: true });
    }
    const remaining = 42 - cells.length;
    for (let day = 1; day <= remaining; day++) {
      const d = new Date(year, month + 1, day);
      cells.push({ iso: toIsoDate(d), day, inMonth: false });
    }
    return cells;
  }, [viewMonth]);

  const todayIso = toIsoDate(new Date());
  const displayLabel = formatDisplayDate(value);

  const handleSelectIso = (iso: string) => {
    if (min && iso < min) return;
    onChange(iso);
    setOpen(false);
  };

  const presets = [
    { label: "Hari Ini", iso: todayIso },
    { label: "+7 Hari", iso: addDaysIso(new Date(), 7) },
    { label: "+30 Hari", iso: addDaysIso(new Date(), 30) },
  ];

  return (
    <div className="relative w-full">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "w-full min-h-[44px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-left flex items-center justify-between gap-2 transition-colors focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500",
          disabled && "opacity-50 cursor-not-allowed",
          open && "border-sky-500 ring-2 ring-sky-500/20",
          className
        )}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Calendar className="w-4 h-4 text-zinc-400 shrink-0" />
          <span
            className={cn(
              "truncate tabular-nums",
              displayLabel
                ? "text-zinc-950 dark:text-zinc-50 font-medium"
                : "text-zinc-400 dark:text-zinc-500"
            )}
          >
            {displayLabel || placeholder}
          </span>
        </span>
        {!required && value && !disabled ? (
          <span
            role="button"
            tabIndex={-1}
            aria-label="Hapus tanggal"
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
            }}
            className="p-1 -mr-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </span>
        ) : null}
      </button>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                ref={panelRef}
                initial={{ opacity: 0, y: pos.openUp ? 6 : -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: pos.openUp ? 6 : -6, scale: 0.98 }}
                transition={SPRING_SNAPPY}
                style={{
                  position: "fixed",
                  top: pos.top,
                  left: pos.left,
                  width: pos.width,
                }}
                className="z-[90] rounded-xl bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/15 shadow-2xl p-3 select-none"
              >
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-black/5 dark:border-white/10">
                  <button
                    type="button"
                    aria-label="Bulan sebelumnya"
                    onClick={() =>
                      setViewMonth(
                        (m) => new Date(m.getFullYear(), m.getMonth() - 1, 1)
                      )
                    }
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-50 tracking-tight">
                    {MONTH_NAMES_ID[viewMonth.getMonth()]} {viewMonth.getFullYear()}
                  </span>
                  <button
                    type="button"
                    aria-label="Bulan berikutnya"
                    onClick={() =>
                      setViewMonth(
                        (m) => new Date(m.getFullYear(), m.getMonth() + 1, 1)
                      )
                    }
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 pt-2.5 pb-1">
                  {WEEKDAYS_ID.map((w) => (
                    <div
                      key={w}
                      className="text-center text-[10px] font-medium text-zinc-400 dark:text-zinc-500 py-0.5"
                    >
                      {w}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {calendarDays.map((cell) => {
                    const isSelected = value === cell.iso;
                    const isToday = todayIso === cell.iso;
                    const isBeforeMin = Boolean(min && cell.iso < min);
                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        disabled={isBeforeMin}
                        onClick={() => handleSelectIso(cell.iso)}
                        className={cn(
                          "h-8 rounded-lg text-xs font-medium tabular-nums flex items-center justify-center transition-colors",
                          isSelected
                            ? "bg-sky-500 text-white font-semibold shadow-sm"
                            : isToday
                            ? "bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/30"
                            : cell.inMonth
                            ? "text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                            : "text-zinc-400/70 dark:text-zinc-600 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/60",
                          isBeforeMin &&
                            "opacity-30 cursor-not-allowed hover:bg-transparent"
                        )}
                      >
                        {cell.day}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-2.5 pt-2.5 border-t border-black/5 dark:border-white/10 flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1">
                    {presets.map((p) => {
                      const disabledPreset = Boolean(min && p.iso < min);
                      return (
                        <button
                          key={p.label}
                          type="button"
                          disabled={disabledPreset}
                          onClick={() => handleSelectIso(p.iso)}
                          className={cn(
                            "px-2 py-1 rounded-md text-[11px] font-medium transition-colors",
                            value === p.iso
                              ? "bg-sky-500/15 text-sky-600 dark:text-sky-400"
                              : "bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/80 dark:hover:bg-zinc-700",
                            disabledPreset && "opacity-35 cursor-not-allowed"
                          )}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                  {!required && value && (
                    <button
                      type="button"
                      onClick={() => {
                        onChange("");
                        setOpen(false);
                      }}
                      className="px-2 py-1 rounded-md text-[11px] font-medium text-rose-500 hover:bg-rose-500/10 transition-colors"
                    >
                      Kosongkan
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}

const TIME_SLOTS: string[] = [];
for (let h = 0; h < 24; h++) {
  for (let m = 0; m < 60; m += 30) {
    TIME_SLOTS.push(
      `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
    );
  }
}

export interface CustomTimePickerProps {
  id?: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

export function CustomTimePicker({
  id,
  value,
  onChange,
  placeholder = "Pilih jam",
  disabled = false,
  className,
}: CustomTimePickerProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pos, setPos] = useState<FloatingPos>({
    top: 0,
    left: 0,
    width: 180,
    openUp: false,
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;

    const updatePosition = () => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const panelWidth = Math.max(168, rect.width);
      const estimatedHeight = 240;
      const spaceBelow = vh - rect.bottom - 8;
      const openUp = spaceBelow < estimatedHeight && rect.top > spaceBelow;
      const left = Math.max(8, Math.min(rect.left, vw - panelWidth - 8));
      const top = openUp
        ? Math.max(8, rect.top - estimatedHeight - 6)
        : Math.min(vh - estimatedHeight - 8, rect.bottom + 6);
      setPos({ top, left, width: panelWidth, openUp });
    };

    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !listRef.current || !value) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(
      `[data-time="${value}"]`
    );
    if (activeEl) {
      activeEl.scrollIntoView({ block: "center" });
    }
  }, [open, value]);

  return (
    <div className="relative w-full">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "w-full min-h-[44px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-left flex items-center justify-between gap-2 transition-colors focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500",
          disabled && "opacity-50 cursor-not-allowed",
          open && "border-sky-500 ring-2 ring-sky-500/20",
          className
        )}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Clock className="w-4 h-4 text-zinc-400 shrink-0" />
          <span
            className={cn(
              "truncate tabular-nums",
              value
                ? "text-zinc-950 dark:text-zinc-50 font-medium"
                : "text-zinc-400 dark:text-zinc-500"
            )}
          >
            {value || placeholder}
          </span>
        </span>
        {value && !disabled ? (
          <span
            role="button"
            tabIndex={-1}
            aria-label="Hapus jam"
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
            }}
            className="p-1 -mr-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </span>
        ) : null}
      </button>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                ref={panelRef}
                initial={{ opacity: 0, y: pos.openUp ? 6 : -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: pos.openUp ? 6 : -6, scale: 0.98 }}
                transition={SPRING_SNAPPY}
                style={{
                  position: "fixed",
                  top: pos.top,
                  left: pos.left,
                  width: pos.width,
                }}
                className="z-[90] rounded-xl bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/15 shadow-2xl p-1.5"
              >
                <div
                  ref={listRef}
                  className="max-h-56 overflow-y-auto space-y-0.5 pr-0.5"
                >
                  {TIME_SLOTS.map((slot) => {
                    const active = value === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        data-time={slot}
                        onClick={() => {
                          onChange(slot);
                          setOpen(false);
                        }}
                        className={cn(
                          "w-full px-2.5 py-1.5 rounded-lg text-xs font-medium tabular-nums text-left flex items-center justify-between transition-colors",
                          active
                            ? "bg-sky-500 text-white font-semibold"
                            : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        )}
                      >
                        <span>{slot}</span>
                        <span
                          className={cn(
                            "text-[10px]",
                            active ? "text-white/80" : "text-zinc-400"
                          )}
                        >
                          WIB
                        </span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}
