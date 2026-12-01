"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  CheckSquare,
  ChevronDown,
  FolderKanban,
  Home,
  LogOut,
  Moon,
  Plus,
  RotateCcw,
  Search,
  Sun,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useWorkspace } from "@/context/workspace-context";
import { useTheme } from "@/context/theme-context";
import {
  AvatarInitials,
  SpringButton,
} from "@/components/ui/motion-primitives";
import { SpotlightCommand } from "@/components/layout/spotlight-command";
import { CreateTaskSheet } from "@/components/modals/create-task-sheet";
import { CreateProjectSheet } from "@/components/modals/create-project-sheet";
import { TaskDetailSheet } from "@/components/modals/task-detail-sheet";
import { SPRING_SNAPPY, TAP_TACTILE } from "@/lib/motion";
import { ACCENT_DOT_MAP } from "@/types/zevora";
import { cn, getFirstName } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Today", icon: Home },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/finance", label: "Finance", icon: Wallet },
  { href: "/team", label: "Team", icon: Users },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const {
    mode,
    projects,
    profiles,
    activeProfile,
    setActiveProfileId,
    setSpotlightOpen,
    openCreateTask,
    openCreateProject,
    clearSampleData,
    restoreStarterData,
  } = useWorkspace();

  const [bannerHidden, setBannerHidden] = useState(false);

  const isStandalone =
    pathname.startsWith("/login") || pathname.startsWith("/portal/");

  if (isStandalone) {
    return <>{children}</>;
  }

  const activeFounderIdx = profiles.findIndex((p) => p.id === activeProfile.id);

  return (
    <div className="min-h-dvh flex bg-[#F5F5F7] dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50">
      {/* Desktop Floating Vibrancy Sidebar */}
      <aside
        aria-label="Navigasi utama Zevora"
        className="hidden lg:flex lg:flex-col w-60 shrink-0 p-4 pr-0"
      >
        <div className="sticky top-4 h-[calc(100dvh-2rem)] flex flex-col rounded-3xl backdrop-blur-xl saturate-150 bg-white/70 dark:bg-zinc-900/70 border border-black/5 dark:border-white/10 p-4">
          {/* Wordmark Zevora */}
          <div className="flex items-center justify-between px-2 pb-4 border-b border-black/5 dark:border-white/10">
            <Link
              href="/"
              className="flex flex-col focus-visible:outline-offset-4 rounded-xl"
            >
              <span className="text-lg font-bold tracking-[-0.03em] text-zinc-950 dark:text-white leading-tight">
                Zevora
              </span>
              <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                Studio Workspace
              </span>
            </Link>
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
          </div>

          {/* Primary Navigation */}
          <nav className="mt-4 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "relative flex items-center gap-3 px-3.5 min-h-[42px] rounded-full text-sm font-medium",
                    isActive
                      ? "text-zinc-950 dark:text-white"
                      : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="sidebar-active-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-full bg-black/[0.06] dark:bg-white/[0.1]"
                    />
                  )}
                  <Icon
                    className="relative z-10 w-4 h-4 shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Active Client Projects Quick Jump */}
          <div className="mt-6 flex-1 overflow-y-auto space-y-2">
            <div className="flex items-center justify-between px-2">
              <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                Client Aktif ({projects.length})
              </span>
              <motion.button
                type="button"
                aria-label="Tambah proyek client baru"
                whileTap={TAP_TACTILE}
                transition={SPRING_SNAPPY}
                onClick={() => openCreateProject(null)}
                className="w-7 h-7 inline-flex items-center justify-center rounded-full text-zinc-600 hover:bg-black/5 dark:text-zinc-400 dark:hover:bg-white/10"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              </motion.button>
            </div>

            {projects.length === 0 ? (
              <p className="px-2 text-xs text-zinc-500 dark:text-zinc-400">
                Belum ada proyek client.
              </p>
            ) : (
              <ul className="space-y-1">
                {projects.map((project) => {
                  const active = pathname === `/projects/${project.slug}`;
                  return (
                    <li key={project.id}>
                      <Link
                        href={`/projects/${project.slug}`}
                        className={cn(
                          "flex items-center gap-2.5 px-3 py-2 min-h-[38px] rounded-2xl text-xs font-medium",
                          active
                            ? "bg-black/[0.06] dark:bg-white/[0.1] text-zinc-950 dark:text-white"
                            : "text-zinc-700 hover:bg-black/[0.04] dark:text-zinc-300 dark:hover:bg-white/[0.06]"
                        )}
                      >
                        <span
                          className={cn(
                            "w-2 h-2 rounded-full shrink-0",
                            ACCENT_DOT_MAP[project.accent_color]
                          )}
                          aria-hidden="true"
                        />
                        <span className="truncate">{project.client_name}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Active Founder Switcher */}
          <div className="pt-3 mt-3 border-t border-black/5 dark:border-white/10 space-y-2">
            <div className="flex items-center gap-2.5 px-1">
              <AvatarInitials
                name={activeProfile.full_name}
                index={activeFounderIdx >= 0 ? activeFounderIdx : 0}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-zinc-950 dark:text-zinc-50 truncate">
                  {getFirstName(activeProfile.full_name)}
                </p>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate">
                  {mode === "supabase" ? "Terhubung Supabase" : "Mode Preview Lokal"}
                </p>
              </div>
            </div>

            {mode === "local" && profiles.length > 1 && (
              <div className="relative">
                <label htmlFor="founder-switcher" className="sr-only">
                  Pilih akun founder aktif
                </label>
                <select
                  id="founder-switcher"
                  value={activeProfile.id}
                  onChange={(e) => setActiveProfileId(e.target.value)}
                  className="appearance-none w-full h-9 pl-3.5 pr-9 rounded-full text-xs font-medium leading-none bg-black/[0.04] dark:bg-white/[0.06] border border-black/5 dark:border-white/10 text-zinc-900 dark:text-zinc-100"
                >
                  {profiles.map((founder) => (
                    <option
                      key={founder.id}
                      value={founder.id}
                      className="bg-white text-zinc-950 dark:bg-zinc-900 dark:text-zinc-50"
                    >
                      Aktif: {getFirstName(founder.full_name)}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-600 dark:text-zinc-400"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </div>
            )}

            {mode === "supabase" && (
              <SpringButton
                size="sm"
                variant="ghost"
                onClick={async () => {
                  const supabase = createClient();
                  if (supabase) {
                    await supabase.auth.signOut();
                  }
                  router.push("/login");
                  router.refresh();
                }}
                className="w-full justify-center min-h-[36px] text-xs"
              >
                <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                Keluar
              </SpringButton>
            )}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Floating Vibrancy Topbar */}
        <header className="sticky top-0 z-30 px-4 pt-3 pb-2 lg:px-6 lg:pt-4">
          <div className="max-w-[84rem] mx-auto flex items-center justify-between gap-2 px-3.5 py-2 rounded-full backdrop-blur-xl saturate-150 bg-white/70 dark:bg-zinc-900/70 border border-black/5 dark:border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <Link
                href="/"
                className="lg:hidden text-base font-bold tracking-[-0.03em] text-zinc-950 dark:text-white pl-1"
              >
                Zevora
              </Link>
              <motion.button
                type="button"
                whileTap={TAP_TACTILE}
                transition={SPRING_SNAPPY}
                onClick={() => setSpotlightOpen(true)}
                className="min-h-[40px] px-3.5 rounded-full bg-black/[0.04] dark:bg-white/[0.07] hover:bg-black/[0.07] dark:hover:bg-white/[0.11] text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 flex items-center gap-2 min-w-0"
              >
                <Search className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate">Cari cepat...</span>
                <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:text-zinc-400 bg-white/80 dark:bg-zinc-900/80 rounded-full border border-black/5 dark:border-white/10">
                  Cmd K
                </kbd>
              </motion.button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <motion.button
                type="button"
                aria-label={
                  theme === "dark" ? "Aktifkan Light Mode" : "Aktifkan Dark Mode"
                }
                whileTap={TAP_TACTILE}
                transition={SPRING_SNAPPY}
                onClick={toggleTheme}
                className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full text-zinc-700 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10"
              >
                {theme === "dark" ? (
                  <Sun className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Moon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                )}
              </motion.button>

              <SpringButton
                variant="primary"
                size="sm"
                onClick={() => openCreateTask()}
                className="min-h-[40px]"
              >
                <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Task Baru</span>
              </SpringButton>
            </div>
          </div>
        </header>

        {/* Honest Mode Preview Banner */}
        {mode === "local" && !bannerHidden && (
          <div className="px-4 lg:px-6 pt-1">
            <div className="max-w-[84rem] mx-auto flex flex-wrap items-center justify-between gap-2 px-4 py-2 rounded-2xl bg-white dark:bg-zinc-900 border border-black/5 dark:border-white/10 text-xs text-zinc-700 dark:text-zinc-300">
              <p>
                <span className="font-semibold text-zinc-950 dark:text-white">
                  Mode Lokal:
                </span>{" "}
                Data [Contoh] dapat disunting atau dikosongkan.
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                {projects.length > 0 ? (
                  <SpringButton
                    size="sm"
                    variant="ghost"
                    onClick={clearSampleData}
                    className="min-h-[34px] text-xs"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    Kosongkan
                  </SpringButton>
                ) : (
                  <SpringButton
                    size="sm"
                    variant="ghost"
                    onClick={restoreStarterData}
                    className="min-h-[34px] text-xs"
                  >
                    <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    Muat Contoh
                  </SpringButton>
                )}
                <SpringButton
                  size="sm"
                  variant="ghost"
                  onClick={() => setBannerHidden(true)}
                  className="min-h-[34px] text-xs"
                >
                  Tutup
                </SpringButton>
              </div>
            </div>
          </div>
        )}

        {/* Page Content */}
        <main className="flex-1 px-4 pt-4 pb-28 lg:px-6 lg:pb-10">
          <div className="max-w-[84rem] mx-auto">{children}</div>
        </main>
      </div>

      {/* Mobile Floating Vibrancy Bottom Dock */}
      <nav
        aria-label="Navigasi mobile"
        className="lg:hidden fixed bottom-3 inset-x-3 z-40 flex justify-center pointer-events-none"
      >
        <div className="pointer-events-auto flex items-center justify-around gap-1 px-2 py-1.5 w-full max-w-md rounded-full backdrop-blur-xl saturate-150 bg-white/75 dark:bg-zinc-900/75 border border-black/10 dark:border-white/10 shadow-lg">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center justify-center min-h-[48px] min-w-[56px] px-2 rounded-full text-[11px] font-medium",
                  isActive
                    ? "text-[#0071E3] dark:text-[#0A84FF]"
                    : "text-zinc-600 dark:text-zinc-400"
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-dock-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-full bg-black/[0.05] dark:bg-white/[0.08]"
                  />
                )}
                <Icon
                  className="relative z-10 w-5 h-5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span className="relative z-10 mt-0.5">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Global Modals & Vaul Sheets */}
      <SpotlightCommand />
      <CreateTaskSheet />
      <CreateProjectSheet />
      <TaskDetailSheet />
    </div>
  );
}
