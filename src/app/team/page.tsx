"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Clock, Pencil } from "lucide-react";
import { useWorkspace } from "@/context/workspace-context";
import { AdaptiveSheet } from "@/components/ui/adaptive-sheet";
import {
  AvatarInitials,
  SpringButton,
  SpringProgressBar,
  SurfaceCard,
} from "@/components/ui/motion-primitives";
import { ErrorState, LoadingState } from "@/components/ui/state-views";
import { SPRING_SNAPPY, TAP_TACTILE } from "@/lib/motion";
import {
  COMMON_SPECIALTIES,
  TASK_STATUS_LIST,
  type Profile,
} from "@/types/zevora";
import { cn, formatRelativeTime, getFirstName } from "@/lib/utils";

export default function TeamPage() {
  const {
    mode,
    isLoading,
    error,
    retryLoad,
    profiles,
    activeProfile,
    tasks,
    projects,
    activities,
    openTaskDetail,
    updateProfile,
  } = useWorkspace();

  const [activityActorFilter, setActivityActorFilter] = useState<string>("all");
  const [editingProfile, setEditingProfile] = useState<Profile | null>(null);
  const [dailyStatus, setDailyStatus] = useState("");
  const [capacity, setCapacity] = useState(20);
  const [specialties, setSpecialties] = useState<string[]>([]);

  const filteredActivities = useMemo(() => {
    if (activityActorFilter === "all") return activities;
    return activities.filter((a) => a.actor_id === activityActorFilter);
  }, [activities, activityActorFilter]);

  const openEditProfile = (profile: Profile) => {
    setEditingProfile(profile);
    setDailyStatus(profile.daily_status || "");
    setCapacity(profile.weekly_capacity_points);
    setSpecialties(profile.specialties);
  };

  const toggleSpecialty = (item: string) => {
    setSpecialties((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingProfile) return;
    await updateProfile(editingProfile.id, {
      daily_status: dailyStatus.trim() || null,
      weekly_capacity_points: Math.max(1, capacity),
      specialties,
    });
    setEditingProfile(null);
  };

  if (isLoading) {
    return <LoadingState label="Memuat beban kerja tim dan histori..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={retryLoad} />;
  }

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-zinc-950 dark:text-white">
          Team & Workload
        </h1>
      </section>

      {/* Kartu Beban Kerja 3 Founder */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {profiles.map((founder, idx) => {
          const founderTasks = tasks.filter((t) => t.assignee_id === founder.id);
          const activeTasks = founderTasks.filter((t) => t.status !== "done");
          const doneTasks = founderTasks.filter((t) => t.status === "done");
          const activePoints = activeTasks.reduce(
            (sum, t) => sum + t.effort_points,
            0
          );
          const pct = Math.round(
            (activePoints / Math.max(1, founder.weekly_capacity_points)) * 100
          );
          const tone = pct >= 90 ? "red" : pct >= 65 ? "amber" : "emerald";
          const statusLabel =
            pct >= 90 ? "Padat" : pct >= 65 ? "Seimbang" : "Tersedia";

          return (
            <SurfaceCard
              key={founder.id}
              className="h-full p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <AvatarInitials
                      name={founder.full_name}
                      index={idx}
                      size="lg"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50 leading-snug truncate">
                          {founder.full_name}
                        </h2>
                        {founder.id === activeProfile.id && (
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[#0071E3]/10 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF] shrink-0">
                            Anda
                          </span>
                        )}
                      </div>
                      <span
                        className={cn(
                          "mt-1 inline-flex items-center h-6 px-2.5 rounded-md text-[11px] font-medium",
                          pct >= 90
                            ? "bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300"
                            : pct >= 65
                              ? "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                              : "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                        )}
                      >
                        {statusLabel} ({pct}%)
                      </span>
                    </div>
                  </div>

                  {(mode === "local" || founder.id === activeProfile.id) && (
                    <motion.button
                      type="button"
                      aria-label={`Sunting profil dan status ${founder.full_name}`}
                      whileTap={TAP_TACTILE}
                      transition={SPRING_SNAPPY}
                      onClick={() => openEditProfile(founder)}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-zinc-600 hover:bg-black/5 dark:text-zinc-400 dark:hover:bg-white/10"
                    >
                      <Pencil
                        className="w-4 h-4"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </motion.button>
                  )}
                </div>

                {/* Spesialisasi */}
                <div className="flex flex-wrap gap-1.5">
                  {founder.specialties.map((spec) => (
                    <span
                      key={spec}
                      className="px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-black/[0.04] dark:bg-white/[0.07] text-zinc-700 dark:text-zinc-300"
                    >
                      {spec}
                    </span>
                  ))}
                </div>

                {/* Status harian */}
                <div className="p-3 rounded-lg bg-black/[0.025] dark:bg-white/[0.035] border border-black/5 dark:border-white/10">
                  <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    Status Harian
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-800 dark:text-zinc-200">
                    {founder.daily_status || "Belum diisi"}
                  </p>
                </div>

                {/* Bar kapasitas */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs tabular-nums text-zinc-700 dark:text-zinc-300">
                    <span>
                      Aktif: {activeTasks.length} task · Selesai:{" "}
                      {doneTasks.length}
                    </span>
                    <span className="font-semibold">
                      {activePoints}/{founder.weekly_capacity_points} poin
                    </span>
                  </div>
                  <SpringProgressBar
                    value={pct}
                    tone={tone}
                    label={`Kapasitas ${founder.full_name}`}
                  />
                </div>

                {/* Daftar task aktif milik founder */}
                <div className="space-y-2 pt-2 border-t border-black/5 dark:border-white/10">
                  <h3 className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Task Aktif ({activeTasks.length})
                  </h3>
                  {activeTasks.length === 0 ? (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Tidak ada task aktif saat ini.
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {activeTasks.map((task) => {
                        const statusMeta = TASK_STATUS_LIST.find(
                          (s) => s.value === task.status
                        );
                        return (
                          <li key={task.id}>
                            <motion.button
                              type="button"
                              whileTap={TAP_TACTILE}
                              transition={SPRING_SNAPPY}
                              onClick={() => openTaskDetail(task.id)}
                              className="w-full text-left p-2.5 rounded-lg bg-black/[0.02] hover:bg-black/[0.05] dark:bg-white/[0.03] dark:hover:bg-white/[0.07] flex items-center justify-between gap-2"
                            >
                              <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                                {task.title}
                              </span>
                              <span
                                className={cn(
                                  "px-2 py-0.5 rounded-md text-[10px] font-medium shrink-0",
                                  statusMeta?.badgeClass
                                )}
                              >
                                {statusMeta?.shortLabel}
                              </span>
                            </motion.button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            </SurfaceCard>
          );
        })}
      </section>

      {/* Activity Log Lengkap */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
            Activity Log
          </h2>

          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { id: "all", label: "Semua" },
              ...profiles.map((p) => ({
                id: p.id,
                label: getFirstName(p.full_name),
              })),
            ].map((item) => {
              const active = activityActorFilter === item.id;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  whileTap={TAP_TACTILE}
                  transition={SPRING_SNAPPY}
                  aria-pressed={active}
                  onClick={() => setActivityActorFilter(item.id)}
                  className={cn(
                    "min-h-[36px] px-3.5 rounded-lg text-xs font-medium border",
                    active
                      ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white"
                      : "bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-black/10 dark:border-white/15"
                  )}
                >
                  {item.label}
                </motion.button>
              );
            })}
          </div>
        </div>

        <SurfaceCard className="p-4 sm:p-5">
          {filteredActivities.length === 0 ? (
            <p className="text-sm text-zinc-600 dark:text-zinc-400 text-center py-6">
              Belum ada catatan aktivitas untuk filter ini.
            </p>
          ) : (
            <ul className="divide-y divide-black/5 dark:divide-white/10">
              {filteredActivities.map((item) => {
                const actorIdx = profiles.findIndex(
                  (p) => p.id === item.actor_id
                );
                const actor = actorIdx >= 0 ? profiles[actorIdx] : null;
                const proj = item.project_id
                  ? projects.find((p) => p.id === item.project_id)
                  : null;

                return (
                  <li
                    key={item.id}
                    className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarInitials
                        name={actor?.full_name || "Zevora"}
                        index={actorIdx >= 0 ? actorIdx : 0}
                        size="xs"
                      />
                      <div className="min-w-0">
                        <p className="text-sm text-zinc-800 dark:text-zinc-200">
                          <span className="font-semibold text-zinc-950 dark:text-white">
                            {actor?.full_name || "Anggota Zevora"}
                          </span>{" "}
                          {item.action}
                        </p>
                        {proj && (
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            Proyek: {proj.client_name} ({proj.name})
                          </p>
                        )}
                      </div>
                    </div>

                    <span className="text-xs text-zinc-500 dark:text-zinc-400 shrink-0 inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                      {formatRelativeTime(item.created_at)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </SurfaceCard>
      </section>

      {/* Modal / Vaul Sheet Sunting Status & Kapasitas Founder */}
      <AdaptiveSheet
        open={Boolean(editingProfile)}
        onOpenChange={(open) => {
          if (!open) setEditingProfile(null);
        }}
        title={
          editingProfile
            ? `Sunting Profil: ${getFirstName(editingProfile.full_name)}`
            : "Sunting Profil"
        }
        description="Perbarui status harian, label spesialisasi, dan target kapasitas poin mingguan."
      >
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="profile-daily-status"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Status Harian
            </label>
            <input
              id="profile-daily-status"
              type="text"
              value={dailyStatus}
              onChange={(e) => setDailyStatus(e.target.value)}
              placeholder="Sedang fokus mengerjakan apa hari ini..."
              className="w-full min-h-[44px] px-3.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-capacity"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Kapasitas Mingguan (Effort Points)
            </label>
            <input
              id="profile-capacity"
              type="number"
              min={5}
              max={60}
              value={capacity}
              onChange={(e) => setCapacity(Number(e.target.value) || 20)}
              className="w-full min-h-[44px] px-3.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm tabular-nums text-zinc-950 dark:text-zinc-50"
            />
          </div>

          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Label Spesialisasi
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {COMMON_SPECIALTIES.map((spec) => {
                const active = specialties.includes(spec);
                return (
                  <motion.button
                    key={spec}
                    type="button"
                    whileTap={TAP_TACTILE}
                    transition={SPRING_SNAPPY}
                    aria-pressed={active}
                    onClick={() => toggleSpecialty(spec)}
                    className={cn(
                      "min-h-[36px] px-3 rounded-lg text-xs font-medium border",
                      active
                        ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white"
                        : "bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-black/10 dark:border-white/15"
                    )}
                  >
                    {spec}
                  </motion.button>
                );
              })}
            </div>
          </fieldset>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-black/5 dark:border-white/10">
            <SpringButton
              variant="ghost"
              onClick={() => setEditingProfile(null)}
            >
              Batal
            </SpringButton>
            <SpringButton type="submit" variant="primary">
              Simpan Profil
            </SpringButton>
          </div>
        </form>
      </AdaptiveSheet>
    </div>
  );
}
