import type { CalendarEvent, CalendarEventLevel } from "@/types/zevora";

export type CalendarViewMode = "month" | "week" | "day" | "year";

export type CalendarSourceType =
  | "event"
  | "task"
  | "milestone"
  | "project"
  | "payment";

export interface UnifiedCalendarItem {
  id: string;
  entityId: string;
  source: CalendarSourceType;
  title: string;
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  level: CalendarEventLevel;
  projectId: string | null;
  projectSlug?: string;
  clientName?: string;
  subtitle?: string;
  isDone?: boolean;
  rawEvent?: CalendarEvent;
}

export const CALENDAR_SOURCE_META: Record<
  CalendarSourceType,
  { label: string; shortLabel: string }
> = {
  event: { label: "Jadwal", shortLabel: "Jadwal" },
  task: { label: "Task", shortLabel: "Task" },
  milestone: { label: "Milestone", shortLabel: "Milestone" },
  project: { label: "Target Proyek", shortLabel: "Proyek" },
  payment: { label: "Termin", shortLabel: "Termin" },
};

export const WEEKDAY_LABELS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function isDateInRange(
  dayKey: string,
  startKey: string,
  endKey: string
): boolean {
  const end = endKey >= startKey ? endKey : startKey;
  return dayKey >= startKey && dayKey <= end;
}

export function getMonthGrid(year: number, month: number): Date[] {
  const firstDay = new Date(year, month, 1);
  // Senin = 0, Minggu = 6
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const gridStart = addDays(firstDay, -mondayOffset);
  return Array.from({ length: 42 }, (_, idx) => addDays(gridStart, idx));
}

export function getWeekDays(anchor: Date): Date[] {
  const mondayOffset = (anchor.getDay() + 6) % 7;
  const monday = addDays(anchor, -mondayOffset);
  return Array.from({ length: 7 }, (_, idx) => addDays(monday, idx));
}

export function formatMonthYear(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  }).format(date);
}

export function formatMonthShort(monthIndex: number, year: number): string {
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
  }).format(new Date(year, monthIndex, 1));
}

export function formatWeekRange(anchor: Date): string {
  const days = getWeekDays(anchor);
  const start = days[0];
  const end = days[6];
  const sameMonth =
    start.getMonth() === end.getMonth() &&
    start.getFullYear() === end.getFullYear();

  if (sameMonth) {
    const monthYear = new Intl.DateTimeFormat("id-ID", {
      month: "long",
      year: "numeric",
    }).format(end);
    return `${start.getDate()} - ${end.getDate()} ${monthYear}`;
  }

  const startStr = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
  }).format(start);
  const endStr = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(end);
  return `${startStr} - ${endStr}`;
}

export function formatFullDay(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function formatShortDayHeader(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "numeric",
  }).format(date);
}

export function parseHourFromTime(time: string | null): number | null {
  if (!time) return null;
  const [hourPart] = time.split(":");
  const parsed = Number(hourPart);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 23 ? parsed : null;
}

export function sortCalendarItems(
  items: UnifiedCalendarItem[]
): UnifiedCalendarItem[] {
  return [...items].sort((a, b) => {
    if (a.startDate !== b.startDate) {
      return a.startDate.localeCompare(b.startDate);
    }
    if (a.startTime && b.startTime) {
      return a.startTime.localeCompare(b.startTime);
    }
    if (a.startTime) return -1;
    if (b.startTime) return 1;
    if (a.source === "event" && b.source !== "event") return -1;
    if (b.source === "event" && a.source !== "event") return 1;
    return a.title.localeCompare(b.title);
  });
}
