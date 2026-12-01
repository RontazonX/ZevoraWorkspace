"use client";

import React, { useEffect, useState } from "react";
import { Command } from "cmdk";
import { Drawer } from "vaul";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  CheckSquare,
  FolderKanban,
  Home,
  Moon,
  Plus,
  Search,
  Sun,
  Users,
  Wallet,
} from "lucide-react";
import { useWorkspace } from "@/context/workspace-context";
import { useTheme } from "@/context/theme-context";
import { SPRING_SNAPPY } from "@/lib/motion";
import { ACCENT_DOT_MAP } from "@/types/zevora";
import { cn, getFirstName } from "@/lib/utils";

export function SpotlightCommand() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const {
    mode,
    spotlightOpen,
    setSpotlightOpen,
    projects,
    tasks,
    profiles,
    activeProfile,
    setActiveProfileId,
    openCreateTask,
    openCreateProject,
    openTaskDetail,
  } = useWorkspace();

  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!spotlightOpen || isMobile) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSpotlightOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [spotlightOpen, isMobile, setSpotlightOpen]);

  const runAndClose = (action: () => void) => {
    setSpotlightOpen(false);
    action();
  };

  const commandBody = (
    <Command
      label="Spotlight Zevora"
      className="flex flex-col w-full overflow-hidden"
    >
      <div className="flex items-center gap-3 px-4 py-3.5 border-b border-black/5 dark:border-white/10">
        <Search
          className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <Command.Input
          autoFocus
          placeholder="Cari proyek, task, halaman, atau aksi cepat..."
          className="w-full bg-transparent text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none"
        />
        <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 bg-black/[0.04] dark:bg-white/[0.06] rounded-md border border-black/5 dark:border-white/10">
          Esc
        </kbd>
      </div>

      <Command.List className="max-h-[60dvh] overflow-y-auto p-2 space-y-2">
        <Command.Empty className="py-8 text-center text-sm text-zinc-600 dark:text-zinc-400">
          Tidak ada hasil yang cocok. Coba kata kunci lain.
        </Command.Empty>

        <Command.Group
          heading="Aksi Cepat"
          className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-zinc-500 dark:[&_[cmdk-group-heading]]:text-zinc-400"
        >
          <CommandItem
            onSelect={() => runAndClose(() => openCreateTask())}
            icon={<Plus className="w-4 h-4" strokeWidth={1.75} />}
            label="Buat Task Baru"
            hint="Tambah tugas ke proyek"
          />
          <CommandItem
            onSelect={() => runAndClose(() => openCreateProject(null))}
            icon={<FolderKanban className="w-4 h-4" strokeWidth={1.75} />}
            label="Buat Proyek Client Baru"
            hint="Tambah ruang kerja client"
          />
          <CommandItem
            onSelect={() => runAndClose(toggleTheme)}
            icon={
              theme === "dark" ? (
                <Sun className="w-4 h-4" strokeWidth={1.75} />
              ) : (
                <Moon className="w-4 h-4" strokeWidth={1.75} />
              )
            }
            label={
              theme === "dark" ? "Ganti ke Light Mode" : "Ganti ke Dark Mode"
            }
            hint="Ubah tema antarmuka"
          />
        </Command.Group>

        <Command.Group
          heading="Navigasi"
          className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-zinc-500 dark:[&_[cmdk-group-heading]]:text-zinc-400"
        >
          <CommandItem
            onSelect={() => runAndClose(() => router.push("/"))}
            icon={<Home className="w-4 h-4" strokeWidth={1.75} />}
            label="Today Dashboard"
          />
          <CommandItem
            onSelect={() => runAndClose(() => router.push("/projects"))}
            icon={<FolderKanban className="w-4 h-4" strokeWidth={1.75} />}
            label="Projects & Clients"
          />
          <CommandItem
            onSelect={() => runAndClose(() => router.push("/tasks"))}
            icon={<CheckSquare className="w-4 h-4" strokeWidth={1.75} />}
            label="Global Task Board"
          />
          <CommandItem
            onSelect={() => runAndClose(() => router.push("/calendar"))}
            icon={<CalendarDays className="w-4 h-4" strokeWidth={1.75} />}
            label="Calendar & Jadwal Proyek"
          />
          <CommandItem
            onSelect={() => runAndClose(() => router.push("/finance"))}
            icon={<Wallet className="w-4 h-4" strokeWidth={1.75} />}
            label="Finance & Termin"
          />
          <CommandItem
            onSelect={() => runAndClose(() => router.push("/team"))}
            icon={<Users className="w-4 h-4" strokeWidth={1.75} />}
            label="Team Workload & Activity"
          />
        </Command.Group>

        {projects.length > 0 && (
          <Command.Group
            heading="Proyek Client"
            className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-zinc-500 dark:[&_[cmdk-group-heading]]:text-zinc-400"
          >
            {projects.map((project) => (
              <CommandItem
                key={project.id}
                onSelect={() =>
                  runAndClose(() => router.push(`/projects/${project.slug}`))
                }
                icon={
                  <span
                    className={cn(
                      "w-2.5 h-2.5 rounded-full",
                      ACCENT_DOT_MAP[project.accent_color]
                    )}
                  />
                }
                label={project.name}
                hint={project.client_name}
              />
            ))}
          </Command.Group>
        )}

        {tasks.length > 0 && (
          <Command.Group
            heading="Task Terbaru"
            className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-zinc-500 dark:[&_[cmdk-group-heading]]:text-zinc-400"
          >
            {tasks.slice(0, 8).map((task) => {
              const proj = projects.find((p) => p.id === task.project_id);
              return (
                <CommandItem
                  key={task.id}
                  onSelect={() => runAndClose(() => openTaskDetail(task.id))}
                  icon={<CheckSquare className="w-4 h-4" strokeWidth={1.75} />}
                  label={task.title}
                  hint={proj?.client_name || ""}
                />
              );
            })}
          </Command.Group>
        )}

        {mode === "local" && profiles.length > 0 && (
          <Command.Group
            heading="Ganti Sudut Pandang Founder (Mode Preview)"
            className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-zinc-500 dark:[&_[cmdk-group-heading]]:text-zinc-400"
          >
            {profiles.map((founder) => (
              <CommandItem
                key={founder.id}
                onSelect={() =>
                  runAndClose(() => setActiveProfileId(founder.id))
                }
                icon={<Users className="w-4 h-4" strokeWidth={1.75} />}
                label={`Masuk sebagai ${getFirstName(founder.full_name)}`}
                hint={
                  founder.id === activeProfile.id
                    ? "Aktif saat ini"
                    : founder.full_name
                }
              />
            ))}
          </Command.Group>
        )}
      </Command.List>
    </Command>
  );

  if (isMobile) {
    return (
      <Drawer.Root open={spotlightOpen} onOpenChange={setSpotlightOpen}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-2xl backdrop-blur-xl saturate-150 bg-white/85 dark:bg-zinc-900/85 border-t border-black/10 dark:border-white/10 shadow-2xl outline-none">
            <div className="mx-auto mt-3 mb-1 h-1.5 w-12 shrink-0 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            <Drawer.Title className="sr-only">Spotlight Zevora</Drawer.Title>
            {commandBody}
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    );
  }

  return (
    <AnimatePresence>
      {spotlightOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Spotlight Zevora"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={SPRING_SNAPPY}
            onClick={() => setSpotlightOpen(false)}
            className="fixed inset-0 bg-black/30 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -12 }}
            transition={SPRING_SNAPPY}
            className="relative z-10 w-full max-w-xl rounded-xl backdrop-blur-xl saturate-150 bg-white/80 dark:bg-zinc-900/80 border border-black/5 dark:border-white/10 shadow-2xl overflow-hidden"
          >
            {commandBody}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function CommandItem({
  onSelect,
  icon,
  label,
  hint,
}: {
  onSelect: () => void;
  icon: React.ReactNode;
  label: string;
  hint?: string;
}) {
  return (
    <Command.Item
      onSelect={onSelect}
      className="flex items-center justify-between gap-3 px-3 py-2.5 min-h-[44px] rounded-lg text-sm text-zinc-900 dark:text-zinc-100 cursor-pointer aria-selected:bg-[#0071E3] aria-selected:text-white dark:aria-selected:bg-[#0A84FF] aria-selected:[&_.cmd-hint]:text-white/80"
    >
      <span className="flex items-center gap-3 min-w-0">
        <span className="shrink-0 opacity-80" aria-hidden="true">
          {icon}
        </span>
        <span className="truncate font-medium">{label}</span>
      </span>
      {hint && (
        <span className="cmd-hint text-xs text-zinc-500 dark:text-zinc-400 shrink-0 truncate max-w-[160px]">
          {hint}
        </span>
      )}
    </Command.Item>
  );
}
