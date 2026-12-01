"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import { CheckCircle2, Clock, Lock, Moon, Sun } from "lucide-react";
import { useWorkspace } from "@/context/workspace-context";
import { useTheme } from "@/context/theme-context";
import {
  SpringProgressBar,
  SurfaceCard,
} from "@/components/ui/motion-primitives";
import { LoadingState } from "@/components/ui/state-views";
import { SPRING_SNAPPY, TAP_TACTILE } from "@/lib/motion";
import {
  ACCENT_DOT_MAP,
  PAYMENT_STATUS_MAP,
  PHASE_MAP,
  TASK_STATUS_LIST,
  type AccentColor,
  type MilestoneStatus,
  type PaymentStatus,
  type ProjectPhase,
  type TaskStatus,
} from "@/types/zevora";
import { cn, formatCurrency, formatShortDate } from "@/lib/utils";

interface PortalPayload {
  project: {
    id: string;
    name: string;
    client_name: string;
    description: string | null;
    accent_color: AccentColor;
    phase: ProjectPhase;
    start_date: string | null;
    target_date: string | null;
    show_payments_in_portal: boolean;
    updated_at: string;
  };
  milestones: {
    id: string;
    title: string;
    description: string | null;
    status: MilestoneStatus;
    due_date: string | null;
  }[];
  tasks: {
    id: string;
    milestone_id: string | null;
    title: string;
    status: TaskStatus;
    due_date: string | null;
  }[];
  payments: {
    id: string;
    label: string;
    amount: number;
    currency: string;
    status: PaymentStatus;
    due_date: string | null;
  }[];
}

export default function ClientPortalPage() {
  const params = useParams<{ token: string }>();
  const { theme, toggleTheme } = useTheme();
  const { mode, projects, milestones, tasks, payments, isLoading } =
    useWorkspace();

  const [remoteData, setRemoteData] = useState<PortalPayload | null>(null);
  const [remoteLoading, setRemoteLoading] = useState(mode === "supabase");
  const [remoteNotFound, setRemoteNotFound] = useState(false);

  useEffect(() => {
    if (mode !== "supabase" || !params?.token) return;
    let cancelled = false;
    setRemoteLoading(true);
    fetch(`/api/portal/${encodeURIComponent(params.token)}`)
      .then(async (res) => {
        if (!res.ok) {
          if (!cancelled) setRemoteNotFound(true);
          return;
        }
        const json = (await res.json()) as PortalPayload;
        if (!cancelled) {
          setRemoteData(json);
          setRemoteNotFound(false);
        }
      })
      .catch(() => {
        if (!cancelled) setRemoteNotFound(true);
      })
      .finally(() => {
        if (!cancelled) setRemoteLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, params?.token]);

  const localData: PortalPayload | null = useMemo(() => {
    if (mode !== "local" || !params?.token) return null;
    const proj = projects.find(
      (p) => p.portal_token === params.token && p.portal_enabled
    );
    if (!proj) return null;

    return {
      project: {
        id: proj.id,
        name: proj.name,
        client_name: proj.client_name,
        description: proj.description,
        accent_color: proj.accent_color,
        phase: proj.phase,
        start_date: proj.start_date,
        target_date: proj.target_date,
        show_payments_in_portal: proj.show_payments_in_portal,
        updated_at: proj.updated_at,
      },
      milestones: milestones
        .filter((m) => m.project_id === proj.id)
        .map((m) => ({
          id: m.id,
          title: m.title,
          description: m.description,
          status: m.status,
          due_date: m.due_date,
        })),
      tasks: tasks
        .filter((t) => t.project_id === proj.id && t.is_client_visible)
        .map((t) => ({
          id: t.id,
          milestone_id: t.milestone_id,
          title: t.title,
          status: t.status,
          due_date: t.due_date,
        })),
      payments: proj.show_payments_in_portal
        ? payments
            .filter((pay) => pay.project_id === proj.id)
            .map((pay) => ({
              id: pay.id,
              label: pay.label,
              amount: pay.amount,
              currency: pay.currency,
              status: pay.status,
              due_date: pay.due_date,
            }))
        : [],
    };
  }, [mode, params?.token, projects, milestones, tasks, payments]);

  const data = mode === "supabase" ? remoteData : localData;
  const loading = mode === "supabase" ? remoteLoading : isLoading;

  return (
    <div className="min-h-dvh bg-[#F5F5F7] dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 px-4 py-6 sm:py-10">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Top Vibrancy Pill Header */}
        <header className="flex items-center justify-between gap-3 px-5 py-3 rounded-full backdrop-blur-xl saturate-150 bg-white/70 dark:bg-zinc-900/70 border border-black/5 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="text-base font-bold tracking-[-0.03em]">
              Zevora
            </span>
            <span className="text-xs text-zinc-600 dark:text-zinc-400">
              Client Progress Portal
            </span>
          </div>

          <motion.button
            type="button"
            aria-label={
              theme === "dark" ? "Aktifkan Light Mode" : "Aktifkan Dark Mode"
            }
            whileTap={TAP_TACTILE}
            transition={SPRING_SNAPPY}
            onClick={toggleTheme}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full text-zinc-700 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10"
          >
            {theme === "dark" ? (
              <Sun className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            )}
          </motion.button>
        </header>

        <main>
          {loading ? (
            <LoadingState label="Memuat status progres proyek..." />
          ) : !data || remoteNotFound ? (
            <SurfaceCard className="p-10 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] flex items-center justify-center text-zinc-600 dark:text-zinc-400">
                <Lock className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <h1 className="text-xl font-bold tracking-[-0.02em]">
                Portal Tidak Aktif atau Tidak Ditemukan
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
                Tautan portal progres ini belum diaktifkan atau sudah diperbarui
                oleh tim Zevora. Silakan hubungi tim Zevora untuk mendapatkan
                tautan terbaru.
              </p>
            </SurfaceCard>
          ) : (
            <PortalContent data={data} />
          )}
        </main>

        <footer className="text-center text-xs text-zinc-500 dark:text-zinc-400 pt-4">
          Halaman status read-only dikelola oleh tim Zevora.
        </footer>
      </div>
    </div>
  );
}

function PortalContent({ data }: { data: PortalPayload }) {
  const doneCount = data.tasks.filter((t) => t.status === "done").length;
  const pct =
    data.tasks.length > 0
      ? Math.round((doneCount / data.tasks.length) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Ringkasan Proyek */}
      <SurfaceCard className="p-6 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "w-2.5 h-2.5 rounded-full",
                  ACCENT_DOT_MAP[data.project.accent_color]
                )}
                aria-hidden="true"
              />
              <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                {data.project.client_name}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-zinc-950 dark:text-white">
              {data.project.name}
            </h1>
            {data.project.description && (
              <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-xl">
                {data.project.description}
              </p>
            )}
          </div>

          <span
            className={cn(
              "px-3 py-1 rounded-full text-xs font-semibold self-start shrink-0",
              PHASE_MAP[data.project.phase].badgeClass
            )}
          >
            Fase: {PHASE_MAP[data.project.phase].label}
          </span>
        </div>

        <div className="space-y-2 pt-3 border-t border-black/5 dark:border-white/10">
          <div className="flex items-center justify-between text-sm tabular-nums">
            <span className="text-zinc-600 dark:text-zinc-400">
              Progres deliverable ({doneCount} dari {data.tasks.length} selesai)
            </span>
            <span className="font-bold text-zinc-950 dark:text-white">
              {pct}%
            </span>
          </div>
          <SpringProgressBar
            value={pct}
            tone={pct === 100 ? "emerald" : "blue"}
            label={`Progres ${data.project.name}`}
          />
          <p className="text-xs text-zinc-500 dark:text-zinc-400 pt-1">
            Target penyelesaian: {formatShortDate(data.project.target_date)}
          </p>
        </div>
      </SurfaceCard>

      {/* Milestones */}
      <SurfaceCard className="p-6 space-y-4">
        <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
          Tahapan & Milestone
        </h2>

        {data.milestones.length === 0 ? (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Milestone sedang disusun oleh tim Zevora.
          </p>
        ) : (
          <ul className="space-y-3">
            {data.milestones.map((ms) => {
              const label =
                ms.status === "completed"
                  ? "Selesai"
                  : ms.status === "active"
                    ? "Sedang Berjalan"
                    : "Akan Datang";
              return (
                <li
                  key={ms.id}
                  className="p-4 rounded-2xl bg-black/[0.025] dark:bg-white/[0.035] border border-black/5 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="flex items-start gap-3">
                    {ms.status === "completed" ? (
                      <CheckCircle2
                        className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    ) : (
                      <Clock
                        className="w-5 h-5 text-zinc-500 dark:text-zinc-400 shrink-0 mt-0.5"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    )}
                    <div>
                      <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                        {ms.title}
                      </h3>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400">
                        Target: {formatShortDate(ms.due_date)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "px-2.5 py-0.5 rounded-full text-xs font-medium self-start sm:self-center shrink-0",
                      ms.status === "completed"
                        ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : ms.status === "active"
                          ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                          : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                    )}
                  >
                    {label}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </SurfaceCard>

      {/* Daftar Deliverable */}
      <SurfaceCard className="p-6 space-y-4">
        <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
          Status Pengerjaan
        </h2>
        {data.tasks.length === 0 ? (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Belum ada item pengerjaan yang ditampilkan di portal ini.
          </p>
        ) : (
          <ul className="divide-y divide-black/5 dark:divide-white/10">
            {data.tasks.map((task) => {
              const statusMeta = TASK_STATUS_LIST.find(
                (s) => s.value === task.status
              );
              return (
                <li
                  key={task.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-950 dark:text-zinc-50">
                      {task.title}
                    </p>
                    {task.due_date && (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Target: {formatShortDate(task.due_date)}
                      </p>
                    )}
                  </div>
                  <span
                    className={cn(
                      "px-2.5 py-0.5 rounded-full text-xs font-medium shrink-0",
                      statusMeta?.badgeClass
                    )}
                  >
                    {statusMeta?.label}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </SurfaceCard>

      {/* Status Termin (Hanya tampil jika diizinkan oleh Zevora) */}
      {data.project.show_payments_in_portal && data.payments.length > 0 && (
        <SurfaceCard className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
            Ringkasan Termin Pembayaran
          </h2>
          <ul className="divide-y divide-black/5 dark:divide-white/10">
            {data.payments.map((pay) => (
              <li
                key={pay.id}
                className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                    {pay.label}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Jatuh tempo: {formatShortDate(pay.due_date)}
                  </p>
                </div>
                <div className="text-right space-y-1">
                  <p className="text-sm font-bold tabular-nums text-zinc-950 dark:text-white">
                    {formatCurrency(pay.amount, pay.currency)}
                  </p>
                  <span
                    className={cn(
                      "inline-block px-2.5 py-0.5 rounded-full text-[11px] font-medium",
                      PAYMENT_STATUS_MAP[pay.status].badgeClass
                    )}
                  >
                    {PAYMENT_STATUS_MAP[pay.status].label}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </SurfaceCard>
      )}
    </div>
  );
}
