"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarDays,
  CheckSquare,
  ChevronDown,
  FolderKanban,
  Home,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  Plus,
  RotateCcw,
  Search,
  Sun,
  Trash2,
  Users,
  Wallet,
  X,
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

const SIDEBAR_PINNED_STORAGE_KEY = "zevora-sidebar-pinned";

const NAV_ITEMS = [
  { href: "/", label: "Today", icon: Home },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/finance", label: "Finance", icon: Wallet },
  { href: "/team", label: "Team", icon: Users },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const {
    mode,
    mutationError,
    clearMutationError,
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
  const [sidebarPinned, setSidebarPinned] = useState(false);
  const [sidebarHovered, setSidebarHovered] = useState(false);
  const [founderSelectFocused, setFounderSelectFocused] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(SIDEBAR_PINNED_STORAGE_KEY);
      setSidebarPinned(stored === "true");
    } catch {
      // Abaikan error akses localStorage
    }
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  const isStandalone =
    pathname.startsWith("/login") || pathname.startsWith("/portal/");

  if (isStandalone) {
    return <>{children}</>;
  }

  const activeFounderIdx = profiles.findIndex((p) => p.id === activeProfile.id);
  const isExpanded = sidebarPinned || sidebarHovered || founderSelectFocused;
  const isHoverOverlay = !sidebarPinned && (sidebarHovered || founderSelectFocused);

  const toggleSidebarPin = () => {
    const next = !sidebarPinned;
    setSidebarPinned(next);
    if (!next) {
      setSidebarHovered(false);
    }
    try {
      window.localStorage.setItem(SIDEBAR_PINNED_STORAGE_KEY, String(next));
    } catch {
      // Abaikan error akses localStorage
    }
  };

  return (
    <div className="min-h-dvh flex bg-[#F5F5F7] dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50">
      {/* Desktop Floating Collapsible Vibrancy Sidebar */}
      <aside
        aria-label="Navigasi utama Zevora"
        className={cn(
          "hidden lg:block shrink-0 relative z-40 transition-[width] duration-200 ease-out",
          sidebarPinned ? "w-[15rem]" : "w-[5rem]"
        )}
      >
        <div className="sticky top-4 h-[calc(100dvh-2rem)]">
          <div
            onMouseEnter={() => setSidebarHovered(true)}
            onMouseLeave={() => setSidebarHovered(false)}
            className={cn(
              "absolute left-4 top-0 bottom-0 flex flex-col overflow-hidden rounded-xl backdrop-blur-xl saturate-150 border border-black/5 dark:border-white/10 px-2.5 py-3 transition-[width,box-shadow,background-color] duration-200 ease-out",
              isExpanded ? "w-[14rem]" : "w-[4rem]",
              isHoverOverlay
                ? "bg-white/[0.92] dark:bg-zinc-900/[0.92] shadow-xl shadow-black/10 dark:shadow-black/40"
                : "bg-white/70 dark:bg-zinc-900/70"
            )}
          >
            {/* Wordmark Zevora */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-black/5 dark:border-white/10">
              <Link
                href="/"
                title="Zevora Workspace"
                className="flex items-center gap-2.5 px-1 min-w-0 focus-visible:outline-offset-4 rounded-lg"
              >
                <span className="w-[2.25rem] h-[2.25rem] rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 inline-flex items-center justify-center shrink-0 text-sm font-bold tracking-tight">
                  Z
                </span>
                <span
                  className={cn(
                    "flex flex-col min-w-0 overflow-hidden transition-opacity duration-150",
                    isExpanded
                      ? "opacity-100"
                      : "opacity-0 pointer-events-none"
                  )}
                >
                  <span className="text-base font-bold tracking-[-0.03em] text-zinc-950 dark:text-white leading-tight whitespace-nowrap">
                    Zevora
                  </span>
                  <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                    Studio Workspace
                  </span>
                </span>
              </Link>
              {isExpanded && (
                <motion.button
                  type="button"
                  aria-label={
                    theme === "dark"
                      ? "Aktifkan Light Mode (perangkat ini)"
                      : "Aktifkan Dark Mode (perangkat ini)"
                  }
                  title="Ubah tema perangkat ini"
                  whileTap={TAP_TACTILE}
                  transition={SPRING_SNAPPY}
                  onClick={toggleTheme}
                  className="min-h-[36px] min-w-[36px] shrink-0 inline-flex items-center justify-center rounded-lg text-zinc-700 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10"
                >
                  {theme === "dark" ? (
                    <Sun
                      className="w-4 h-4"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  ) : (
                    <Moon
                      className="w-4 h-4"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  )}
                </motion.button>
              )}
            </div>

            {/* Primary Navigation */}
            <nav className="mt-3 space-y-1">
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
                    aria-label={item.label}
                    title={!isExpanded ? item.label : undefined}
                    className={cn(
                      "relative flex items-center gap-3 px-3.5 min-h-[42px] rounded-lg text-sm font-medium",
                      isActive
                        ? "text-zinc-950 dark:text-white"
                        : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
                    )}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="sidebar-active-pill"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 rounded-lg bg-black/[0.06] dark:bg-white/[0.1]"
                      />
                    )}
                    <Icon
                      className="relative z-10 w-4 h-4 shrink-0"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span
                      className={cn(
                        "relative z-10 whitespace-nowrap transition-opacity duration-150",
                        isExpanded
                          ? "opacity-100"
                          : "opacity-0 pointer-events-none"
                      )}
                    >
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </nav>

            {/* Active Client Projects Quick Jump */}
            <div
              className={cn(
                "mt-5 flex-1 overflow-y-auto overflow-x-hidden space-y-2",
                !isExpanded &&
                  "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              )}
            >
              {isExpanded ? (
                <div className="flex items-center justify-between px-2">
                  <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                    Client Aktif ({projects.length})
                  </span>
                  <motion.button
                    type="button"
                    aria-label="Tambah proyek client baru"
                    whileTap={TAP_TACTILE}
                    transition={SPRING_SNAPPY}
                    onClick={() => openCreateProject(null)}
                    className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-zinc-600 hover:bg-black/5 dark:text-zinc-400 dark:hover:bg-white/10"
                  >
                    <Plus
                      className="w-3.5 h-3.5"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </motion.button>
                </div>
              ) : (
                <div className="pt-1 border-t border-black/5 dark:border-white/10">
                  <motion.button
                    type="button"
                    aria-label="Tambah proyek client baru"
                    title="Tambah proyek client baru"
                    whileTap={TAP_TACTILE}
                    transition={SPRING_SNAPPY}
                    onClick={() => openCreateProject(null)}
                    className="w-full h-8 inline-flex items-center justify-center rounded-lg text-zinc-500 hover:bg-black/5 dark:text-zinc-400 dark:hover:bg-white/10"
                  >
                    <Plus
                      className="w-3.5 h-3.5"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </motion.button>
                </div>
              )}

              {projects.length === 0 ? (
                isExpanded ? (
                  <p className="px-2 text-xs text-zinc-500 dark:text-zinc-400">
                    Belum ada proyek client.
                  </p>
                ) : null
              ) : (
                <ul className="space-y-1">
                  {projects.map((project) => {
                    const active = pathname === `/projects/${project.slug}`;
                    return (
                      <li key={project.id}>
                        <Link
                          href={`/projects/${project.slug}`}
                          aria-label={project.client_name}
                          title={!isExpanded ? project.client_name : undefined}
                          className={cn(
                            "flex items-center gap-3 px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-medium",
                            active
                              ? "bg-black/[0.06] dark:bg-white/[0.1] text-zinc-950 dark:text-white"
                              : "text-zinc-700 hover:bg-black/[0.04] dark:text-zinc-300 dark:hover:bg-white/[0.06]"
                          )}
                        >
                          <span
                            className="w-4 h-4 inline-flex items-center justify-center shrink-0"
                            aria-hidden="true"
                          >
                            <span
                              className={cn(
                                "w-2 h-2 rounded-full",
                                ACCENT_DOT_MAP[project.accent_color]
                              )}
                            />
                          </span>
                          <span
                            className={cn(
                              "truncate whitespace-nowrap transition-opacity duration-150",
                              isExpanded
                                ? "opacity-100"
                                : "opacity-0 pointer-events-none"
                            )}
                          >
                            {project.client_name}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Active Founder Switcher */}
            <div className="pt-3 mt-3 border-t border-black/5 dark:border-white/10 space-y-2">
              <div
                className="flex items-center gap-2.5 px-2"
                title={!isExpanded ? activeProfile.full_name : undefined}
              >
                <AvatarInitials
                  name={activeProfile.full_name}
                  index={activeFounderIdx >= 0 ? activeFounderIdx : 0}
                  size="sm"
                />
                <div
                  className={cn(
                    "min-w-0 flex-1 overflow-hidden transition-opacity duration-150",
                    isExpanded
                      ? "opacity-100"
                      : "opacity-0 pointer-events-none"
                  )}
                >
                  <p className="text-xs font-semibold text-zinc-950 dark:text-zinc-50 truncate whitespace-nowrap">
                    {getFirstName(activeProfile.full_name)}
                  </p>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate whitespace-nowrap">
                    {mode === "supabase"
                      ? "Terhubung Supabase"
                      : "Mode Preview Lokal"}
                  </p>
                </div>
              </div>

              {isExpanded && mode === "local" && profiles.length > 1 && (
                <div className="relative">
                  <label htmlFor="founder-switcher" className="sr-only">
                    Pilih akun founder aktif
                  </label>
                  <select
                    id="founder-switcher"
                    value={activeProfile.id}
                    onChange={(e) => setActiveProfileId(e.target.value)}
                    onFocus={() => setFounderSelectFocused(true)}
                    onBlur={() => setFounderSelectFocused(false)}
                    className="appearance-none w-full h-9 pl-3.5 pr-9 rounded-lg text-xs font-medium leading-none bg-black/[0.04] dark:bg-white/[0.06] border border-black/5 dark:border-white/10 text-zinc-900 dark:text-zinc-100"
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

              {isExpanded && mode === "supabase" && (
                <SpringButton
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    try {
                      window.localStorage.removeItem("zevora-supabase-cache-v1");
                    } catch {
                      // Abaikan
                    }
                    const supabase = createClient();
                    if (supabase) {
                      await supabase.auth.signOut();
                    }
                    router.push("/login");
                    router.refresh();
                  }}
                  className="w-full justify-center min-h-[36px] text-xs"
                >
                  <LogOut
                    className="w-3.5 h-3.5"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  Keluar
                </SpringButton>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Floating Vibrancy Topbar */}
        <header className="sticky top-0 z-30 px-4 pt-3 pb-2 lg:px-6 lg:pt-4">
          <div className="max-w-[84rem] mx-auto flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl backdrop-blur-xl saturate-150 bg-white/70 dark:bg-zinc-900/70 border border-black/5 dark:border-white/10">
            <div className="flex items-center gap-2 min-w-0">
              <motion.button
                type="button"
                whileTap={TAP_TACTILE}
                transition={SPRING_SNAPPY}
                onClick={toggleSidebarPin}
                aria-pressed={sidebarPinned}
                aria-label={
                  sidebarPinned
                    ? "Kecilkan sidebar ke mode hover"
                    : "Tahan sidebar terbuka"
                }
                title={
                  sidebarPinned
                    ? "Kecilkan sidebar (mode hover)"
                    : "Tahan sidebar terbuka"
                }
                className={cn(
                  "hidden lg:inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-lg border transition-colors shrink-0",
                  sidebarPinned
                    ? "bg-black/[0.06] dark:bg-white/[0.1] border-black/5 dark:border-white/10 text-zinc-950 dark:text-white"
                    : "border-transparent text-zinc-700 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10"
                )}
              >
                {sidebarPinned ? (
                  <PanelLeftClose
                    className="w-4 h-4"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                ) : (
                  <Menu
                    className="w-4 h-4"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                )}
              </motion.button>
              <motion.button
                type="button"
                whileTap={TAP_TACTILE}
                transition={SPRING_SNAPPY}
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Buka menu navigasi"
                aria-expanded={mobileMenuOpen}
                className="lg:hidden inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-lg text-zinc-700 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10 shrink-0"
              >
                <Menu className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </motion.button>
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
                className="min-h-[40px] px-3.5 rounded-lg bg-black/[0.04] dark:bg-white/[0.07] hover:bg-black/[0.07] dark:hover:bg-white/[0.11] text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 flex items-center gap-2 min-w-0"
              >
                <Search
                  className="w-4 h-4 shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span className="truncate">Cari cepat...</span>
                <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:text-zinc-400 bg-white/80 dark:bg-zinc-900/80 rounded-md border border-black/5 dark:border-white/10">
                  Cmd K
                </kbd>
              </motion.button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <motion.button
                type="button"
                aria-label={
                  theme === "dark"
                    ? "Aktifkan Light Mode (perangkat ini)"
                    : "Aktifkan Dark Mode (perangkat ini)"
                }
                title="Ubah tema perangkat ini"
                whileTap={TAP_TACTILE}
                transition={SPRING_SNAPPY}
                onClick={toggleTheme}
                className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-zinc-700 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10"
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
            <div className="max-w-[84rem] mx-auto flex flex-wrap items-center justify-between gap-2 px-4 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-black/5 dark:border-white/10 text-xs text-zinc-700 dark:text-zinc-300">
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

        {/* Alert Error Mutasi Server */}
        {mutationError && (
          <div className="px-4 lg:px-6 pt-1">
            <div
              role="alert"
              className="max-w-[84rem] mx-auto flex items-center justify-between gap-3 px-4 py-2 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900/60 text-xs text-red-800 dark:text-red-200"
            >
              <p className="font-medium">{mutationError}</p>
              <button
                type="button"
                onClick={clearMutationError}
                aria-label="Tutup pesan error"
                className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Page Content */}
        <main className="flex-1 px-4 pt-4 pb-28 lg:px-6 lg:pb-10">
          <div className="max-w-[84rem] mx-auto">{children}</div>
        </main>
      </div>

      {/* Mobile Slide-Over Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden flex"
            role="dialog"
            aria-modal="true"
            aria-label="Menu navigasi Zevora"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={SPRING_SNAPPY}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/30 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={SPRING_SNAPPY}
              className="relative z-10 w-72 max-w-[85vw] h-full flex flex-col bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xl border-r border-black/10 dark:border-white/10 p-4 shadow-2xl"
            >
              {/* Drawer Header */}
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-black/5 dark:border-white/10">
                <Link
                  href="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2.5 min-w-0 rounded-lg focus-visible:outline-offset-4"
                >
                  <span className="w-[2.25rem] h-[2.25rem] rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 inline-flex items-center justify-center shrink-0 text-sm font-bold tracking-tight">
                    Z
                  </span>
                  <span className="flex flex-col min-w-0">
                    <span className="text-base font-bold tracking-[-0.03em] text-zinc-950 dark:text-white leading-tight">
                      Zevora
                    </span>
                    <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                      Studio Workspace
                    </span>
                  </span>
                </Link>
                <motion.button
                  type="button"
                  aria-label="Tutup menu"
                  whileTap={TAP_TACTILE}
                  transition={SPRING_SNAPPY}
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-zinc-700 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10"
                >
                  <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </motion.button>
              </div>

              {/* Drawer Primary Navigation */}
              <nav className="mt-3 space-y-1">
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
                      onClick={() => setMobileMenuOpen(false)}
                      className={cn(
                        "flex items-center gap-3 px-3.5 min-h-[42px] rounded-lg text-sm font-medium",
                        isActive
                          ? "bg-black/[0.06] dark:bg-white/[0.1] text-zinc-950 dark:text-white"
                          : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
                      )}
                    >
                      <Icon
                        className="w-4 h-4 shrink-0"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>

              {/* Drawer Active Client Projects */}
              <div className="mt-5 flex-1 overflow-y-auto space-y-2">
                <div className="flex items-center justify-between px-2">
                  <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                    Client Aktif ({projects.length})
                  </span>
                  <motion.button
                    type="button"
                    aria-label="Tambah proyek client baru"
                    whileTap={TAP_TACTILE}
                    transition={SPRING_SNAPPY}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      openCreateProject(null);
                    }}
                    className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-zinc-600 hover:bg-black/5 dark:text-zinc-400 dark:hover:bg-white/10"
                  >
                    <Plus
                      className="w-3.5 h-3.5"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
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
                            onClick={() => setMobileMenuOpen(false)}
                            className={cn(
                              "flex items-center gap-3 px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-medium",
                              active
                                ? "bg-black/[0.06] dark:bg-white/[0.1] text-zinc-950 dark:text-white"
                                : "text-zinc-700 hover:bg-black/[0.04] dark:text-zinc-300 dark:hover:bg-white/[0.06]"
                            )}
                          >
                            <span
                              className="w-4 h-4 inline-flex items-center justify-center shrink-0"
                              aria-hidden="true"
                            >
                              <span
                                className={cn(
                                  "w-2 h-2 rounded-full",
                                  ACCENT_DOT_MAP[project.accent_color]
                                )}
                              />
                            </span>
                            <span className="truncate">
                              {project.client_name}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Drawer Founder Footer */}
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
                      {mode === "supabase"
                        ? "Terhubung Supabase"
                        : "Mode Preview Lokal"}
                    </p>
                  </div>
                </div>

                {mode === "local" && profiles.length > 1 && (
                  <div className="relative">
                    <label htmlFor="mobile-founder-switcher" className="sr-only">
                      Pilih akun founder aktif
                    </label>
                    <select
                      id="mobile-founder-switcher"
                      value={activeProfile.id}
                      onChange={(e) => setActiveProfileId(e.target.value)}
                      className="appearance-none w-full h-9 pl-3.5 pr-9 rounded-lg text-xs font-medium leading-none bg-black/[0.04] dark:bg-white/[0.06] border border-black/5 dark:border-white/10 text-zinc-900 dark:text-zinc-100"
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
                      setMobileMenuOpen(false);
                      try {
                        window.localStorage.removeItem(
                          "zevora-supabase-cache-v1"
                        );
                      } catch {
                        // Abaikan
                      }
                      const supabase = createClient();
                      if (supabase) {
                        await supabase.auth.signOut();
                      }
                      router.push("/login");
                      router.refresh();
                    }}
                    className="w-full justify-center min-h-[36px] text-xs"
                  >
                    <LogOut
                      className="w-3.5 h-3.5"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    Keluar
                  </SpringButton>
                )}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Mobile Floating Vibrancy Bottom Dock */}
      <nav
        aria-label="Navigasi mobile"
        className="lg:hidden fixed bottom-3 inset-x-3 z-40 flex justify-center pointer-events-none"
      >
        <div className="pointer-events-auto flex items-center justify-around gap-1 px-2 py-1.5 w-full max-w-md rounded-xl backdrop-blur-xl saturate-150 bg-white/75 dark:bg-zinc-900/75 border border-black/10 dark:border-white/10 shadow-lg">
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
                  "relative flex flex-col items-center justify-center min-h-[48px] min-w-[48px] px-1.5 rounded-lg text-[10px] font-medium",
                  isActive
                    ? "text-[#0071E3] dark:text-[#0A84FF]"
                    : "text-zinc-600 dark:text-zinc-400"
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-dock-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-lg bg-black/[0.05] dark:bg-white/[0.08]"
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
