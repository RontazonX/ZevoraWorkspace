"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  createEmptyWorkspaceDataset,
  createStarterWorkspaceDataset,
} from "@/lib/seed-data";
import { generateId, generatePortalToken, slugify } from "@/lib/utils";
import type {
  AccentColor,
  ActivityEntityType,
  ActivityLog,
  LinkCategory,
  Milestone,
  MilestoneStatus,
  PaymentStatus,
  Profile,
  Project,
  ProjectLink,
  ProjectPayment,
  ProjectPhase,
  Task,
  TaskComment,
  TaskPriority,
  TaskStatus,
  TaskSubtask,
  WorkspaceDataset,
} from "@/types/zevora";

const LOCAL_STORAGE_KEY = "zevora-workspace-v1";
const ACTIVE_USER_KEY = "zevora-active-founder-v1";

export interface CreateProjectInput {
  name: string;
  client_name: string;
  description?: string;
  accent_color: AccentColor;
  phase: ProjectPhase;
  start_date?: string | null;
  target_date?: string | null;
}

export interface CreateTaskInput {
  project_id: string;
  milestone_id?: string | null;
  assignee_id?: string | null;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  tags: string[];
  effort_points: number;
  due_date?: string | null;
  is_client_visible: boolean;
}

export interface CreateMilestoneInput {
  project_id: string;
  title: string;
  description?: string;
  status: MilestoneStatus;
  due_date?: string | null;
}

export interface CreateLinkInput {
  project_id: string;
  category: LinkCategory;
  label: string;
  url: string;
  notes?: string;
}

export interface CreatePaymentInput {
  project_id: string;
  label: string;
  amount: number;
  currency?: string;
  status: PaymentStatus;
  due_date?: string | null;
  invoice_url?: string | null;
  notes?: string;
}

interface WorkspaceContextValue {
  mode: "supabase" | "local";
  isLoading: boolean;
  error: string | null;
  retryLoad: () => void;

  profiles: Profile[];
  activeProfile: Profile;
  setActiveProfileId: (profileId: string) => void;

  projects: Project[];
  milestones: Milestone[];
  tasks: Task[];
  subtasks: TaskSubtask[];
  comments: TaskComment[];
  links: ProjectLink[];
  payments: ProjectPayment[];
  activities: ActivityLog[];

  // Global overlays state
  spotlightOpen: boolean;
  setSpotlightOpen: (open: boolean) => void;

  activeTaskId: string | null;
  openTaskDetail: (taskId: string) => void;
  closeTaskDetail: () => void;

  createTaskState: {
    open: boolean;
    defaultProjectId?: string;
    defaultStatus?: TaskStatus;
  };
  openCreateTask: (defaultProjectId?: string, defaultStatus?: TaskStatus) => void;
  closeCreateTask: () => void;

  createProjectState: {
    open: boolean;
    editProject?: Project | null;
  };
  openCreateProject: (editProject?: Project | null) => void;
  closeCreateProject: () => void;

  // Mutations
  createProject: (input: CreateProjectInput) => Promise<Project>;
  updateProject: (projectId: string, patch: Partial<Project>) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  regeneratePortalToken: (projectId: string) => Promise<string>;

  createMilestone: (input: CreateMilestoneInput) => Promise<Milestone>;
  updateMilestone: (milestoneId: string, patch: Partial<Milestone>) => Promise<void>;
  deleteMilestone: (milestoneId: string) => Promise<void>;

  createTask: (input: CreateTaskInput) => Promise<Task>;
  updateTask: (taskId: string, patch: Partial<Task>) => Promise<void>;
  moveTaskStatus: (taskId: string, status: TaskStatus) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;

  addSubtask: (taskId: string, title: string) => Promise<void>;
  toggleSubtask: (subtaskId: string) => Promise<void>;
  deleteSubtask: (subtaskId: string) => Promise<void>;

  addComment: (taskId: string, body: string) => Promise<void>;
  deleteComment: (commentId: string) => Promise<void>;

  createLink: (input: CreateLinkInput) => Promise<void>;
  deleteLink: (linkId: string) => Promise<void>;

  createPayment: (input: CreatePaymentInput) => Promise<void>;
  updatePayment: (paymentId: string, patch: Partial<ProjectPayment>) => Promise<void>;
  deletePayment: (paymentId: string) => Promise<void>;

  updateProfile: (profileId: string, patch: Partial<Profile>) => Promise<void>;

  // Local mode utilities
  clearSampleData: () => void;
  restoreStarterData: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const isLiveSupabase = isSupabaseConfigured();
  const mode: "supabase" | "local" = isLiveSupabase ? "supabase" : "local";

  const [dataset, setDataset] = useState<WorkspaceDataset>(() =>
    isLiveSupabase
      ? createEmptyWorkspaceDataset()
      : createStarterWorkspaceDataset()
  );
  const [activeProfileId, setActiveProfileIdState] = useState<string>(
    "founder-akmal"
  );
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Global overlays
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [createTaskState, setCreateTaskState] = useState<{
    open: boolean;
    defaultProjectId?: string;
    defaultStatus?: TaskStatus;
  }>({ open: false });
  const [createProjectState, setCreateProjectState] = useState<{
    open: boolean;
    editProject?: Project | null;
  }>({ open: false, editProject: null });

  const persistLocal = useCallback(
    (next: WorkspaceDataset) => {
      if (mode !== "local" || typeof window === "undefined") return;
      try {
        window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Abaikan jika kuota storage penuh
      }
    },
    [mode]
  );

  const loadWorkspace = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    if (mode === "local") {
      try {
        const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as WorkspaceDataset;
          if (parsed && Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
            setDataset(parsed);
          } else {
            const starter = createStarterWorkspaceDataset();
            setDataset(starter);
            window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(starter));
          }
        } else {
          const starter = createStarterWorkspaceDataset();
          setDataset(starter);
          window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(starter));
        }

        const savedFounder = window.localStorage.getItem(ACTIVE_USER_KEY);
        if (savedFounder) {
          setActiveProfileIdState(savedFounder);
        }
      } catch {
        setError("Gagal membaca data lokal browser. Coba muat ulang.");
      } finally {
        setIsLoading(false);
      }
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setIsLoading(false);
      return;
    }

    try {
      const authRes = await supabase.auth.getUser();
      if (!authRes.data.user) {
        setIsAuthenticated(false);
        setDataset(createEmptyWorkspaceDataset());
        setIsLoading(false);
        return;
      }

      setIsAuthenticated(true);

      const [
        profilesRes,
        projectsRes,
        milestonesRes,
        tasksRes,
        subtasksRes,
        commentsRes,
        linksRes,
        paymentsRes,
        activitiesRes,
      ] = await Promise.all([
        supabase.from("profiles").select("*").order("full_name"),
        supabase.from("projects").select("*").order("created_at", { ascending: false }),
        supabase.from("milestones").select("*").order("position"),
        supabase.from("tasks").select("*").order("position"),
        supabase.from("task_subtasks").select("*").order("position"),
        supabase.from("task_comments").select("*").order("created_at"),
        supabase.from("project_links").select("*").order("created_at", { ascending: false }),
        supabase.from("project_payments").select("*").order("created_at"),
        supabase
          .from("activity_logs")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(100),
      ]);

      const firstErr =
        profilesRes.error ||
        projectsRes.error ||
        milestonesRes.error ||
        tasksRes.error ||
        subtasksRes.error ||
        commentsRes.error ||
        linksRes.error ||
        paymentsRes.error ||
        activitiesRes.error;

      if (firstErr) {
        throw new Error(firstErr.message);
      }

      const loadedProfiles = (profilesRes.data ?? []) as Profile[];
      setDataset({
        profiles: loadedProfiles,
        projects: (projectsRes.data ?? []) as Project[],
        milestones: (milestonesRes.data ?? []) as Milestone[],
        tasks: (tasksRes.data ?? []) as Task[],
        subtasks: (subtasksRes.data ?? []) as TaskSubtask[],
        comments: (commentsRes.data ?? []) as TaskComment[],
        links: (linksRes.data ?? []) as ProjectLink[],
        payments: ((paymentsRes.data ?? []) as ProjectPayment[]).map((item) => ({
          ...item,
          amount: Number(item.amount),
        })),
        activities: (activitiesRes.data ?? []) as ActivityLog[],
      });

      if (authRes.data.user?.id) {
        setActiveProfileIdState(authRes.data.user.id);
      } else if (loadedProfiles[0]) {
        setActiveProfileIdState(loadedProfiles[0].id);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `Gagal memuat data dari Supabase: ${err.message}`
          : "Gagal memuat data dari Supabase."
      );
    } finally {
      setIsLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  // Sinkronkan ulang data saat status login Supabase berubah
  useEffect(() => {
    if (mode !== "supabase") return;
    const supabase = createClient();
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN") {
        void loadWorkspace();
      } else if (event === "SIGNED_OUT") {
        setIsAuthenticated(false);
        setDataset(createEmptyWorkspaceDataset());
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [mode, loadWorkspace]);

  // Realtime subscription saat Supabase aktif
  useEffect(() => {
    if (mode !== "supabase" || !isAuthenticated) return;
    const supabase = createClient();
    if (!supabase) return;

    const channel = supabase
      .channel("zevora-workspace-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tasks" },
        () => {
          void loadWorkspace();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "milestones" },
        () => {
          void loadWorkspace();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "activity_logs" },
        () => {
          void loadWorkspace();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel).catch(() => {});
    };
  }, [mode, isAuthenticated, loadWorkspace]);

  // Shortcut global Cmd+K / Ctrl+K untuk Spotlight
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSpotlightOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const setActiveProfileId = useCallback((profileId: string) => {
    setActiveProfileIdState(profileId);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(ACTIVE_USER_KEY, profileId);
    }
  }, []);

  const activeProfile = useMemo(() => {
    return (
      dataset.profiles.find((p) => p.id === activeProfileId) ??
      dataset.profiles[0] ?? {
        id: "founder-akmal",
        full_name: "Akmal Syailendra Santosa",
        avatar_url: null,
        specialties: ["Fullstack"],
        daily_status: null,
        weekly_capacity_points: 20,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
    );
  }, [dataset.profiles, activeProfileId]);

  const mutateDataset = useCallback(
    (updater: (prev: WorkspaceDataset) => WorkspaceDataset) => {
      setDataset((prev) => {
        const next = updater(prev);
        persistLocal(next);
        return next;
      });
    },
    [persistLocal]
  );

  const logActivity = useCallback(
    async (
      projectId: string | null,
      entityType: ActivityEntityType,
      entityId: string,
      action: string,
      metadata: Record<string, string | number | boolean | null> = {}
    ) => {
      const entry: ActivityLog = {
        id: generateId(),
        project_id: projectId,
        actor_id: activeProfile.id,
        entity_type: entityType,
        entity_id: entityId,
        action,
        metadata,
        created_at: new Date().toISOString(),
      };

      mutateDataset((prev) => ({
        ...prev,
        activities: [entry, ...prev.activities].slice(0, 150),
      }));

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("activity_logs").insert({
            id: entry.id,
            project_id: entry.project_id,
            actor_id: entry.actor_id,
            entity_type: entry.entity_type,
            entity_id: entry.entity_id,
            action: entry.action,
            metadata: entry.metadata,
          });
        }
      }
    },
    [activeProfile.id, mode, mutateDataset]
  );

  const createProject = useCallback(
    async (input: CreateProjectInput): Promise<Project> => {
      const now = new Date().toISOString();
      const baseSlug = slugify(input.client_name || input.name);
      const uniqueSlug = dataset.projects.some((p) => p.slug === baseSlug)
        ? `${baseSlug}-${Math.floor(Math.random() * 90 + 10)}`
        : baseSlug;

      const project: Project = {
        id: generateId(),
        slug: uniqueSlug,
        name: input.name.trim(),
        client_name: input.client_name.trim(),
        description: input.description?.trim() || null,
        accent_color: input.accent_color,
        phase: input.phase,
        start_date: input.start_date || now.slice(0, 10),
        target_date: input.target_date || null,
        portal_token: generatePortalToken(),
        portal_enabled: false,
        show_payments_in_portal: false,
        created_at: now,
        updated_at: now,
      };

      mutateDataset((prev) => ({
        ...prev,
        projects: [project, ...prev.projects],
      }));

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("projects").insert(project);
        }
      }

      await logActivity(
        project.id,
        "project",
        project.id,
        `Membuat proyek baru "${project.name}" untuk ${project.client_name}`
      );
      return project;
    },
    [dataset.projects, logActivity, mode, mutateDataset]
  );

  const updateProject = useCallback(
    async (projectId: string, patch: Partial<Project>) => {
      const now = new Date().toISOString();
      mutateDataset((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId ? { ...p, ...patch, updated_at: now } : p
        ),
      }));

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("projects").update(patch).eq("id", projectId);
        }
      }
    },
    [mode, mutateDataset]
  );

  const deleteProject = useCallback(
    async (projectId: string) => {
      const target = dataset.projects.find((p) => p.id === projectId);
      mutateDataset((prev) => {
        const removedTaskIds = new Set(
          prev.tasks.filter((t) => t.project_id === projectId).map((t) => t.id)
        );
        return {
          ...prev,
          projects: prev.projects.filter((p) => p.id !== projectId),
          milestones: prev.milestones.filter((m) => m.project_id !== projectId),
          tasks: prev.tasks.filter((t) => t.project_id !== projectId),
          subtasks: prev.subtasks.filter((s) => !removedTaskIds.has(s.task_id)),
          comments: prev.comments.filter((c) => !removedTaskIds.has(c.task_id)),
          links: prev.links.filter((l) => l.project_id !== projectId),
          payments: prev.payments.filter((pay) => pay.project_id !== projectId),
          activities: prev.activities.filter((a) => a.project_id !== projectId),
        };
      });

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("projects").delete().eq("id", projectId);
        }
      }

      if (target) {
        await logActivity(
          null,
          "project",
          projectId,
          `Menghapus proyek "${target.name}"`
        );
      }
    },
    [dataset.projects, logActivity, mode, mutateDataset]
  );

  const regeneratePortalToken = useCallback(
    async (projectId: string): Promise<string> => {
      const nextToken = generatePortalToken();
      await updateProject(projectId, { portal_token: nextToken });
      await logActivity(
        projectId,
        "project",
        projectId,
        "Memperbarui tautan rahasia Client Progress Portal"
      );
      return nextToken;
    },
    [logActivity, updateProject]
  );

  const createMilestone = useCallback(
    async (input: CreateMilestoneInput): Promise<Milestone> => {
      const now = new Date().toISOString();
      const existingCount = dataset.milestones.filter(
        (m) => m.project_id === input.project_id
      ).length;
      const milestone: Milestone = {
        id: generateId(),
        project_id: input.project_id,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        status: input.status,
        due_date: input.due_date || null,
        position: (existingCount + 1) * 1000,
        created_at: now,
        updated_at: now,
      };

      mutateDataset((prev) => ({
        ...prev,
        milestones: [...prev.milestones, milestone],
      }));

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("milestones").insert(milestone);
        }
      }

      await logActivity(
        input.project_id,
        "milestone",
        milestone.id,
        `Menambahkan milestone "${milestone.title}"`
      );
      return milestone;
    },
    [dataset.milestones, logActivity, mode, mutateDataset]
  );

  const updateMilestone = useCallback(
    async (milestoneId: string, patch: Partial<Milestone>) => {
      const now = new Date().toISOString();
      mutateDataset((prev) => ({
        ...prev,
        milestones: prev.milestones.map((m) =>
          m.id === milestoneId ? { ...m, ...patch, updated_at: now } : m
        ),
      }));

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("milestones").update(patch).eq("id", milestoneId);
        }
      }
    },
    [mode, mutateDataset]
  );

  const deleteMilestone = useCallback(
    async (milestoneId: string) => {
      mutateDataset((prev) => ({
        ...prev,
        milestones: prev.milestones.filter((m) => m.id !== milestoneId),
        tasks: prev.tasks.map((t) =>
          t.milestone_id === milestoneId ? { ...t, milestone_id: null } : t
        ),
      }));

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("milestones").delete().eq("id", milestoneId);
        }
      }
    },
    [mode, mutateDataset]
  );

  const createTask = useCallback(
    async (input: CreateTaskInput): Promise<Task> => {
      const now = new Date().toISOString();
      const sameCol = dataset.tasks.filter(
        (t) => t.project_id === input.project_id && t.status === input.status
      );
      const maxPos = sameCol.reduce((acc, item) => Math.max(acc, item.position), 0);

      const task: Task = {
        id: generateId(),
        project_id: input.project_id,
        milestone_id: input.milestone_id || null,
        assignee_id: input.assignee_id || null,
        created_by: activeProfile.id,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        status: input.status,
        priority: input.priority,
        tags: input.tags,
        effort_points: input.effort_points,
        due_date: input.due_date || null,
        position: maxPos + 1000,
        is_client_visible: input.is_client_visible,
        completed_at: input.status === "done" ? now : null,
        created_at: now,
        updated_at: now,
      };

      mutateDataset((prev) => ({
        ...prev,
        tasks: [...prev.tasks, task],
      }));

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("tasks").insert(task);
        }
      }

      await logActivity(
        task.project_id,
        "task",
        task.id,
        `Menambahkan task "${task.title}"`
      );
      return task;
    },
    [activeProfile.id, dataset.tasks, logActivity, mode, mutateDataset]
  );

  const updateTask = useCallback(
    async (taskId: string, patch: Partial<Task>) => {
      const now = new Date().toISOString();
      const existing = dataset.tasks.find((t) => t.id === taskId);
      const computedPatch: Partial<Task> = { ...patch, updated_at: now };

      if (patch.status === "done" && existing?.status !== "done") {
        computedPatch.completed_at = now;
      } else if (patch.status && patch.status !== "done" && existing?.status === "done") {
        computedPatch.completed_at = null;
      }

      mutateDataset((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? { ...t, ...computedPatch } : t
        ),
      }));

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("tasks").update(computedPatch).eq("id", taskId);
        }
      }
    },
    [dataset.tasks, mode, mutateDataset]
  );

  const moveTaskStatus = useCallback(
    async (taskId: string, status: TaskStatus) => {
      const target = dataset.tasks.find((t) => t.id === taskId);
      if (!target || target.status === status) return;

      await updateTask(taskId, { status });
      await logActivity(
        target.project_id,
        "task",
        taskId,
        `Memindahkan "${target.title}" ke ${status.replace("_", " ")}`
      );
    },
    [dataset.tasks, logActivity, updateTask]
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      const target = dataset.tasks.find((t) => t.id === taskId);
      mutateDataset((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
        subtasks: prev.subtasks.filter((s) => s.task_id !== taskId),
        comments: prev.comments.filter((c) => c.task_id !== taskId),
      }));
      if (activeTaskId === taskId) {
        setActiveTaskId(null);
      }

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("tasks").delete().eq("id", taskId);
        }
      }

      if (target) {
        await logActivity(
          target.project_id,
          "task",
          taskId,
          `Menghapus task "${target.title}"`
        );
      }
    },
    [activeTaskId, dataset.tasks, logActivity, mode, mutateDataset]
  );

  const addSubtask = useCallback(
    async (taskId: string, title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      const existingCount = dataset.subtasks.filter(
        (s) => s.task_id === taskId
      ).length;
      const subtask: TaskSubtask = {
        id: generateId(),
        task_id: taskId,
        title: trimmed,
        is_done: false,
        position: (existingCount + 1) * 1000,
        created_at: new Date().toISOString(),
      };

      mutateDataset((prev) => ({
        ...prev,
        subtasks: [...prev.subtasks, subtask],
      }));

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("task_subtasks").insert(subtask);
        }
      }
    },
    [dataset.subtasks, mode, mutateDataset]
  );

  const toggleSubtask = useCallback(
    async (subtaskId: string) => {
      const current = dataset.subtasks.find((s) => s.id === subtaskId);
      if (!current) return;
      const nextDone = !current.is_done;

      mutateDataset((prev) => ({
        ...prev,
        subtasks: prev.subtasks.map((s) =>
          s.id === subtaskId ? { ...s, is_done: nextDone } : s
        ),
      }));

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          await supabase
            .from("task_subtasks")
            .update({ is_done: nextDone })
            .eq("id", subtaskId);
        }
      }
    },
    [dataset.subtasks, mode, mutateDataset]
  );

  const deleteSubtask = useCallback(
    async (subtaskId: string) => {
      mutateDataset((prev) => ({
        ...prev,
        subtasks: prev.subtasks.filter((s) => s.id !== subtaskId),
      }));

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("task_subtasks").delete().eq("id", subtaskId);
        }
      }
    },
    [mode, mutateDataset]
  );

  const addComment = useCallback(
    async (taskId: string, body: string) => {
      const trimmed = body.trim();
      if (!trimmed) return;
      const now = new Date().toISOString();
      const comment: TaskComment = {
        id: generateId(),
        task_id: taskId,
        author_id: activeProfile.id,
        body: trimmed,
        created_at: now,
        updated_at: now,
      };

      mutateDataset((prev) => ({
        ...prev,
        comments: [...prev.comments, comment],
      }));

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("task_comments").insert(comment);
        }
      }
    },
    [activeProfile.id, mode, mutateDataset]
  );

  const deleteComment = useCallback(
    async (commentId: string) => {
      mutateDataset((prev) => ({
        ...prev,
        comments: prev.comments.filter((c) => c.id !== commentId),
      }));

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("task_comments").delete().eq("id", commentId);
        }
      }
    },
    [mode, mutateDataset]
  );

  const createLink = useCallback(
    async (input: CreateLinkInput) => {
      const link: ProjectLink = {
        id: generateId(),
        project_id: input.project_id,
        category: input.category,
        label: input.label.trim(),
        url: input.url.trim(),
        notes: input.notes?.trim() || null,
        created_by: activeProfile.id,
        created_at: new Date().toISOString(),
      };

      mutateDataset((prev) => ({
        ...prev,
        links: [link, ...prev.links],
      }));

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("project_links").insert(link);
        }
      }

      await logActivity(
        input.project_id,
        "link",
        link.id,
        `Menyimpan tautan "${link.label}" di Vault`
      );
    },
    [activeProfile.id, logActivity, mode, mutateDataset]
  );

  const deleteLink = useCallback(
    async (linkId: string) => {
      mutateDataset((prev) => ({
        ...prev,
        links: prev.links.filter((l) => l.id !== linkId),
      }));

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("project_links").delete().eq("id", linkId);
        }
      }
    },
    [mode, mutateDataset]
  );

  const createPayment = useCallback(
    async (input: CreatePaymentInput) => {
      const now = new Date().toISOString();
      const payment: ProjectPayment = {
        id: generateId(),
        project_id: input.project_id,
        label: input.label.trim(),
        amount: input.amount,
        currency: input.currency || "IDR",
        status: input.status,
        due_date: input.due_date || null,
        paid_at: input.status === "paid" ? now : null,
        invoice_url: input.invoice_url?.trim() || null,
        notes: input.notes?.trim() || null,
        created_at: now,
        updated_at: now,
      };

      mutateDataset((prev) => ({
        ...prev,
        payments: [...prev.payments, payment],
      }));

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("project_payments").insert(payment);
        }
      }

      await logActivity(
        input.project_id,
        "payment",
        payment.id,
        `Menambahkan termin "${payment.label}"`
      );
    },
    [logActivity, mode, mutateDataset]
  );

  const updatePayment = useCallback(
    async (paymentId: string, patch: Partial<ProjectPayment>) => {
      const now = new Date().toISOString();
      const existing = dataset.payments.find((p) => p.id === paymentId);
      const computedPatch: Partial<ProjectPayment> = {
        ...patch,
        updated_at: now,
      };

      if (patch.status === "paid" && existing?.status !== "paid") {
        computedPatch.paid_at = now;
      } else if (patch.status && patch.status !== "paid") {
        computedPatch.paid_at = null;
      }

      mutateDataset((prev) => ({
        ...prev,
        payments: prev.payments.map((p) =>
          p.id === paymentId ? { ...p, ...computedPatch } : p
        ),
      }));

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          await supabase
            .from("project_payments")
            .update(computedPatch)
            .eq("id", paymentId);
        }
      }

      if (existing && patch.status && patch.status !== existing.status) {
        await logActivity(
          existing.project_id,
          "payment",
          paymentId,
          `Mengubah status termin "${existing.label}" menjadi ${patch.status}`
        );
      }
    },
    [dataset.payments, logActivity, mode, mutateDataset]
  );

  const deletePayment = useCallback(
    async (paymentId: string) => {
      mutateDataset((prev) => ({
        ...prev,
        payments: prev.payments.filter((p) => p.id !== paymentId),
      }));

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("project_payments").delete().eq("id", paymentId);
        }
      }
    },
    [mode, mutateDataset]
  );

  const updateProfile = useCallback(
    async (profileId: string, patch: Partial<Profile>) => {
      const now = new Date().toISOString();
      mutateDataset((prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) =>
          p.id === profileId ? { ...p, ...patch, updated_at: now } : p
        ),
      }));

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("profiles").update(patch).eq("id", profileId);
        }
      }
    },
    [mode, mutateDataset]
  );

  const clearSampleData = useCallback(() => {
    const empty = createEmptyWorkspaceDataset();
    setDataset(empty);
    persistLocal(empty);
  }, [persistLocal]);

  const restoreStarterData = useCallback(() => {
    const starter = createStarterWorkspaceDataset();
    setDataset(starter);
    persistLocal(starter);
  }, [persistLocal]);

  const value: WorkspaceContextValue = {
    mode,
    isLoading,
    error,
    retryLoad: () => void loadWorkspace(),

    profiles: dataset.profiles,
    activeProfile,
    setActiveProfileId,

    projects: dataset.projects,
    milestones: dataset.milestones,
    tasks: dataset.tasks,
    subtasks: dataset.subtasks,
    comments: dataset.comments,
    links: dataset.links,
    payments: dataset.payments,
    activities: dataset.activities,

    spotlightOpen,
    setSpotlightOpen,

    activeTaskId,
    openTaskDetail: (taskId) => setActiveTaskId(taskId),
    closeTaskDetail: () => setActiveTaskId(null),

    createTaskState,
    openCreateTask: (defaultProjectId, defaultStatus) =>
      setCreateTaskState({ open: true, defaultProjectId, defaultStatus }),
    closeCreateTask: () => setCreateTaskState({ open: false }),

    createProjectState,
    openCreateProject: (editProject = null) =>
      setCreateProjectState({ open: true, editProject }),
    closeCreateProject: () =>
      setCreateProjectState({ open: false, editProject: null }),

    createProject,
    updateProject,
    deleteProject,
    regeneratePortalToken,

    createMilestone,
    updateMilestone,
    deleteMilestone,

    createTask,
    updateTask,
    moveTaskStatus,
    deleteTask,

    addSubtask,
    toggleSubtask,
    deleteSubtask,

    addComment,
    deleteComment,

    createLink,
    deleteLink,

    createPayment,
    updatePayment,
    deletePayment,

    updateProfile,

    clearSampleData,
    restoreStarterData,
  };

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace harus dipanggil di dalam WorkspaceProvider.");
  }
  return ctx;
}
