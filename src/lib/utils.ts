import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { MilestoneStatus, ProjectPhase, TaskStatus } from "@/types/zevora";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function isValidUuid(value: string | null | undefined): boolean {
  if (!value) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value.trim()
  );
}

const PHASE_PROGRESS_MAP: Record<ProjectPhase, number> = {
  discovery: 0,
  design: 25,
  development: 50,
  qa: 70,
  handover: 85,
  completed: 100,
  paused: 0,
};

export function calculateProjectProgress(
  phase: ProjectPhase,
  tasks: { status: TaskStatus }[],
  milestones: { status: MilestoneStatus }[] = []
): { pct: number; basis: "tasks" | "milestones" | "phase" } {
  if (tasks.length > 0) {
    const done = tasks.filter((t) => t.status === "done").length;
    return {
      pct: Math.round((done / tasks.length) * 100),
      basis: "tasks",
    };
  }

  if (milestones.length > 0) {
    const completed = milestones.filter((m) => m.status === "completed").length;
    return {
      pct: Math.round((completed / milestones.length) * 100),
      basis: "milestones",
    };
  }

  return {
    pct: PHASE_PROGRESS_MAP[phase] ?? 0,
    basis: "phase",
  };
}

export function formatCurrency(amount: number, currency = "IDR"): string {
  try {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency,
      maximumFractionDigits: currency === "IDR" ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString("id-ID")}`;
  }
}

export function formatShortDate(dateString: string | null): string {
  if (!dateString) return "Belum diatur";
  const trimmed = dateString.trim();
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  const parsed = dateOnlyMatch
    ? new Date(
        Number(dateOnlyMatch[1]),
        Number(dateOnlyMatch[2]) - 1,
        Number(dateOnlyMatch[3])
      )
    : new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return dateString;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

export function formatRelativeTime(isoString: string): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return "";
  const diffMs = Date.now() - parsed.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "Baru saja";
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} jam lalu`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} hari lalu`;
  return formatShortDate(isoString);
}

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ZV";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function getFirstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || fullName;
}

export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || `project-${Date.now()}`
  );
}

export function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const rand = (Math.random() * 16) | 0;
    const value = char === "x" ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}

export function generatePortalToken(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < 20; i += 1) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}
