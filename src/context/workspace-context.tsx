"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  createEmptyWorkspaceDataset,
  createStarterWorkspaceDataset,
} from "@/lib/seed-data";
import {
  generateId,
  generatePortalToken,
  isValidUuid,
  slugify,
} from "@/lib/utils";
import type {
  AccentColor,
  ActivityEntityType,
  ActivityLog,
  CalendarEvent,
  CalendarEventLevel,
  ClientAssetRequest,
  ClientAssetStatus,
  ClientRevision,
  ClientRevisionStatus,
  FinanceCategory,
  FinanceTransaction,
  FinanceTransactionStatus,
  FinanceTransactionType,
  InvoiceLineItem,
  LinkCategory,
  Milestone,
  MilestoneStatus,
  PaymentStatus,
  Profile,
  Project,
  ProjectDiscoveryBrief,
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
const LOCAL_SUPABASE_CACHE_KEY = "zevora-supabase-cache-v1";
const LOCAL_EVENTS_FALLBACK_KEY = "zevora-calendar-events-v1";
const LOCAL_TRANSACTIONS_FALLBACK_KEY = "zevora-finance-transactions-v1";
const LOCAL_PORTAL_PREVIEW_FALLBACK_KEY = "zevora-portal-preview-fallback-v1";
const LOCAL_PROJECT_DISCOVERY_FALLBACK_KEY = "zevora-project-discovery-v1";
const LOCAL_INVOICE_DETAILS_FALLBACK_KEY = "zevora-invoice-details-v1";
const LOCAL_REVISIONS_FALLBACK_KEY = "zevora-client-revisions-v1";
const LOCAL_ASSETS_FALLBACK_KEY = "zevora-client-assets-v1";
const ACTIVE_USER_KEY = "zevora-active-founder-v1";

const useClientLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

type InvoiceDetailsFallbackEntry = {
  invoice_number?: string | null;
  line_items?: InvoiceLineItem[];
  discount_amount?: number;
  tax_percent?: number;
  payment_instructions?: string | null;
  transfer_proof_url?: string | null;
  transfer_sender_name?: string | null;
  transfer_note?: string | null;
  transfer_submitted_at?: string | null;
};

function readInvoiceDetailsFallback(): Record<
  string,
  InvoiceDetailsFallbackEntry
> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_INVOICE_DETAILS_FALLBACK_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, InvoiceDetailsFallbackEntry>)
      : {};
  } catch {
    return {};
  }
}

function writeInvoiceDetailsFallback(
  next: Record<string, InvoiceDetailsFallbackEntry>
) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      LOCAL_INVOICE_DETAILS_FALLBACK_KEY,
      JSON.stringify(next)
    );
  } catch {
    // Abaikan jika localStorage tidak tersedia
  }
}

function isMissingInvoiceColumnError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  const msg = (err.message ?? "").toLowerCase();
  return (
    err.code === "42703" ||
    msg.includes("invoice_number") ||
    msg.includes("line_items") ||
    msg.includes("discount_amount") ||
    msg.includes("tax_percent") ||
    msg.includes("payment_instructions") ||
    msg.includes("transfer_proof_url") ||
    msg.includes("transfer_sender_name") ||
    msg.includes("transfer_note") ||
    msg.includes("transfer_submitted_at") ||
    msg.includes("schema cache")
  );
}

function sanitizeInvoiceLineItems(raw: unknown): InvoiceLineItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is InvoiceLineItem =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as InvoiceLineItem).description === "string"
    )
    .map((item, idx) => ({
      id: item.id || `li-${idx}`,
      description: item.description,
      quantity:
        Number.isFinite(Number(item.quantity)) && Number(item.quantity) > 0
          ? Number(item.quantity)
          : 1,
      unit_price:
        Number.isFinite(Number(item.unit_price)) && Number(item.unit_price) >= 0
          ? Number(item.unit_price)
          : 0,
    }));
}

function normalizePayment(
  item: ProjectPayment,
  fallbackMap: Record<string, InvoiceDetailsFallbackEntry>
): ProjectPayment {
  const fb = fallbackMap[item.id];
  const rawItems =
    Array.isArray(item.line_items) && item.line_items.length > 0
      ? item.line_items
      : (fb?.line_items ?? item.line_items ?? []);

  return {
    ...item,
    amount: Number(item.amount),
    invoice_number:
      item.invoice_number !== undefined
        ? item.invoice_number
        : (fb?.invoice_number ?? null),
    line_items: sanitizeInvoiceLineItems(rawItems),
    discount_amount:
      item.discount_amount !== undefined
        ? Number(item.discount_amount) || 0
        : (fb?.discount_amount ?? 0),
    tax_percent:
      item.tax_percent !== undefined
        ? Number(item.tax_percent) || 0
        : (fb?.tax_percent ?? 0),
    payment_instructions:
      item.payment_instructions !== undefined
        ? item.payment_instructions
        : (fb?.payment_instructions ?? null),
    transfer_proof_url:
      item.transfer_proof_url !== undefined
        ? item.transfer_proof_url
        : (fb?.transfer_proof_url ?? null),
    transfer_sender_name:
      item.transfer_sender_name !== undefined
        ? item.transfer_sender_name
        : (fb?.transfer_sender_name ?? null),
    transfer_note:
      item.transfer_note !== undefined
        ? item.transfer_note
        : (fb?.transfer_note ?? null),
    transfer_submitted_at:
      item.transfer_submitted_at !== undefined
        ? item.transfer_submitted_at
        : (fb?.transfer_submitted_at ?? null),
  };
}

type PortalPreviewFallbackEntry = {
  show_preview_in_portal: boolean;
  portal_preview_url: string | null;
  allow_client_revisions?: boolean;
  revision_limit?: number;
};

function readPortalPreviewFallback(): Record<string, PortalPreviewFallbackEntry> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_PORTAL_PREVIEW_FALLBACK_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, PortalPreviewFallbackEntry>)
      : {};
  } catch {
    return {};
  }
}

function writePortalPreviewFallback(
  next: Record<string, PortalPreviewFallbackEntry>
) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      LOCAL_PORTAL_PREVIEW_FALLBACK_KEY,
      JSON.stringify(next)
    );
  } catch {
    // Abaikan jika localStorage tidak tersedia
  }
}

function readProjectDiscoveryFallback(): Record<string, ProjectDiscoveryBrief> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(
      LOCAL_PROJECT_DISCOVERY_FALLBACK_KEY
    );
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, ProjectDiscoveryBrief>)
      : {};
  } catch {
    return {};
  }
}

function writeProjectDiscoveryFallback(
  next: Record<string, ProjectDiscoveryBrief>
) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      LOCAL_PROJECT_DISCOVERY_FALLBACK_KEY,
      JSON.stringify(next)
    );
  } catch {
    // Abaikan jika localStorage tidak tersedia
  }
}

function isMissingPortalPreviewColumnError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  const msg = (err.message ?? "").toLowerCase();
  return (
    err.code === "42703" ||
    msg.includes("show_preview_in_portal") ||
    msg.includes("portal_preview_url") ||
    msg.includes("allow_client_revisions") ||
    msg.includes("revision_limit") ||
    msg.includes("discovery_brief") ||
    msg.includes("schema cache")
  );
}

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
  invoice_number?: string | null;
  line_items?: InvoiceLineItem[];
  discount_amount?: number;
  tax_percent?: number;
  payment_instructions?: string | null;
}

export interface CreateCalendarEventInput {
  project_id?: string | null;
  title: string;
  level: CalendarEventLevel;
  start_date: string;
  end_date: string;
  start_time?: string | null;
  end_time?: string | null;
  notes?: string;
}

export interface CreateFinanceTransactionInput {
  project_id?: string | null;
  founder_id?: string | null;
  type: FinanceTransactionType;
  category: FinanceCategory;
  title: string;
  amount: number;
  currency?: string;
  transaction_date: string;
  status?: FinanceTransactionStatus;
  notes?: string;
}

export interface CreateRevisionInput {
  project_id: string;
  title: string;
  page_section?: string;
  description: string;
  reference_url?: string | null;
  submitted_by_name?: string;
  status?: ClientRevisionStatus;
}

export interface CreateAssetRequestInput {
  project_id: string;
  title: string;
  description?: string;
}

interface WorkspaceContextValue {
  mode: "supabase" | "local";
  isLoading: boolean;
  error: string | null;
  mutationError: string | null;
  clearMutationError: () => void;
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
  transactions: FinanceTransaction[];
  events: CalendarEvent[];
  revisions: ClientRevision[];
  assetRequests: ClientAssetRequest[];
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

  createTransaction: (
    input: CreateFinanceTransactionInput
  ) => Promise<FinanceTransaction>;
  updateTransaction: (
    transactionId: string,
    patch: Partial<FinanceTransaction>
  ) => Promise<void>;
  deleteTransaction: (transactionId: string) => Promise<void>;

  createCalendarEvent: (input: CreateCalendarEventInput) => Promise<CalendarEvent>;
  updateCalendarEvent: (
    eventId: string,
    patch: Partial<CalendarEvent>
  ) => Promise<void>;
  deleteCalendarEvent: (eventId: string) => Promise<void>;

  createRevision: (input: CreateRevisionInput) => Promise<ClientRevision>;
  updateRevision: (
    revisionId: string,
    patch: Partial<ClientRevision>
  ) => Promise<void>;
  deleteRevision: (revisionId: string) => Promise<void>;
  convertRevisionToTask: (revisionId: string) => Promise<void>;

  createAssetRequest: (
    input: CreateAssetRequestInput
  ) => Promise<ClientAssetRequest>;
  updateAssetRequest: (
    assetId: string,
    patch: Partial<ClientAssetRequest>
  ) => Promise<void>;
  deleteAssetRequest: (assetId: string) => Promise<void>;

  updateProfile: (profileId: string, patch: Partial<Profile>) => Promise<void>;

  // Local mode utilities
  clearSampleData: () => void;
  restoreStarterData: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPublicSystemRoute =
    pathname.startsWith("/portal/") || pathname.startsWith("/login");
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
  const [isLoading, setIsLoading] = useState<boolean>(
    () => !isPublicSystemRoute && isLiveSupabase
  );
  const [error, setError] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const eventsTableReadyRef = useRef<boolean>(false);
  const transactionsTableReadyRef = useRef<boolean>(false);
  const revisionsTableReadyRef = useRef<boolean>(false);
  const assetsTableReadyRef = useRef<boolean>(false);
  const hasHydratedDataRef = useRef<boolean>(false);
  const authUserIdRef = useRef<string | null>(null);
  const realtimeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mutationErrorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  const clearMutationError = useCallback(() => {
    setMutationError(null);
    if (mutationErrorTimerRef.current) {
      clearTimeout(mutationErrorTimerRef.current);
      mutationErrorTimerRef.current = null;
    }
  }, []);

  const reportSupabaseError = useCallback(
    (contextLabel: string, err: { message?: string } | null | undefined) => {
      if (!err) return;
      const msg = err.message
        ? `${contextLabel}: ${err.message}`
        : `${contextLabel}: gagal menyimpan ke server.`;
      setMutationError(msg);
      if (mutationErrorTimerRef.current) {
        clearTimeout(mutationErrorTimerRef.current);
      }
      mutationErrorTimerRef.current = setTimeout(() => {
        setMutationError(null);
      }, 6000);
    },
    []
  );

  const resolveSupabaseUserId = useCallback(
    (candidate?: string | null): string | null => {
      if (isValidUuid(candidate)) return candidate!.trim();
      if (isValidUuid(authUserIdRef.current)) return authUserIdRef.current;
      return null;
    },
    []
  );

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

  const normalizeCachedDataset = useCallback(
    (parsed: WorkspaceDataset): WorkspaceDataset => {
      const previewFallback = readPortalPreviewFallback();
      const discoveryFallback = readProjectDiscoveryFallback();
      const invoiceFallback = readInvoiceDetailsFallback();
      const normalizedProjects = (parsed.projects ?? []).map((p) => ({
        ...p,
        show_preview_in_portal:
          typeof p.show_preview_in_portal === "boolean"
            ? p.show_preview_in_portal
            : (previewFallback[p.id]?.show_preview_in_portal ?? false),
        portal_preview_url:
          p.portal_preview_url !== undefined
            ? p.portal_preview_url
            : (previewFallback[p.id]?.portal_preview_url ?? null),
        allow_client_revisions:
          typeof p.allow_client_revisions === "boolean"
            ? p.allow_client_revisions
            : (previewFallback[p.id]?.allow_client_revisions ?? true),
        revision_limit:
          typeof p.revision_limit === "number"
            ? p.revision_limit
            : (previewFallback[p.id]?.revision_limit ?? 3),
        discovery_brief:
          p.discovery_brief !== undefined && p.discovery_brief !== null
            ? p.discovery_brief
            : (discoveryFallback[p.id] ?? null),
      }));

      return {
        profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
        projects: normalizedProjects,
        milestones: Array.isArray(parsed.milestones) ? parsed.milestones : [],
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
        subtasks: Array.isArray(parsed.subtasks) ? parsed.subtasks : [],
        comments: Array.isArray(parsed.comments) ? parsed.comments : [],
        links: Array.isArray(parsed.links) ? parsed.links : [],
        payments: (parsed.payments ?? []).map((pay) =>
          normalizePayment(pay, invoiceFallback)
        ),
        transactions: Array.isArray(parsed.transactions)
          ? parsed.transactions.map((t) => ({ ...t, amount: Number(t.amount) }))
          : [],
        events: Array.isArray(parsed.events) ? parsed.events : [],
        revisions: Array.isArray(parsed.revisions) ? parsed.revisions : [],
        assetRequests: Array.isArray(parsed.assetRequests)
          ? parsed.assetRequests
          : [],
        activities: Array.isArray(parsed.activities) ? parsed.activities : [],
      };
    },
    []
  );

  // Hidrasi instan sebelum browser melukis layar (zero-flash cache/local)
  useClientLayoutEffect(() => {
    if (mode === "local") {
      try {
        const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as WorkspaceDataset;
          if (
            parsed &&
            Array.isArray(parsed.profiles) &&
            parsed.profiles.length > 0
          ) {
            setDataset(normalizeCachedDataset(parsed));
          } else {
            const starter = createStarterWorkspaceDataset();
            setDataset(starter);
            window.localStorage.setItem(
              LOCAL_STORAGE_KEY,
              JSON.stringify(starter)
            );
          }
        } else {
          const starter = createStarterWorkspaceDataset();
          setDataset(starter);
          window.localStorage.setItem(
            LOCAL_STORAGE_KEY,
            JSON.stringify(starter)
          );
        }

        const savedFounder = window.localStorage.getItem(ACTIVE_USER_KEY);
        if (savedFounder) {
          setActiveProfileIdState(savedFounder);
        }
      } catch {
        // Pertahankan starter dataset
      } finally {
        hasHydratedDataRef.current = true;
        setIsLoading(false);
      }
      return;
    }

    if (isPublicSystemRoute) {
      setIsLoading(false);
      return;
    }

    try {
      const cacheRaw = window.localStorage.getItem(LOCAL_SUPABASE_CACHE_KEY);
      if (cacheRaw) {
        const parsedCache = JSON.parse(cacheRaw) as {
          userId?: string;
          dataset?: WorkspaceDataset;
        };
        if (
          parsedCache?.dataset &&
          Array.isArray(parsedCache.dataset.profiles)
        ) {
          setDataset(normalizeCachedDataset(parsedCache.dataset));
          if (parsedCache.userId) {
            authUserIdRef.current = parsedCache.userId;
            setActiveProfileIdState(parsedCache.userId);
          }
          setIsAuthenticated(true);
          hasHydratedDataRef.current = true;
          setIsLoading(false);
        }
      }
    } catch {
      // Abaikan cache korup, lanjutkan fetch Supabase
    }
  }, [isPublicSystemRoute, mode, normalizeCachedDataset]);

  const loadWorkspace = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (mode === "local") {
        setIsLoading(false);
        return;
      }

      if (isPublicSystemRoute) {
        setIsLoading(false);
        return;
      }

      const supabase = createClient();
      if (!supabase) {
        setIsLoading(false);
        return;
      }

      if (!opts?.silent && !hasHydratedDataRef.current) {
        setIsLoading(true);
      }
      setError(null);

      try {
        let user = (await supabase.auth.getSession()).data.session?.user ?? null;
        if (!user) {
          const authRes = await supabase.auth.getUser();
          user = authRes.data.user;
        }

        if (!user) {
          setIsAuthenticated(false);
          authUserIdRef.current = null;
          hasHydratedDataRef.current = false;
          setDataset(createEmptyWorkspaceDataset());
          try {
            window.localStorage.removeItem(LOCAL_SUPABASE_CACHE_KEY);
          } catch {
            // Abaikan error storage
          }
          setIsLoading(false);
          return;
        }

        authUserIdRef.current = user.id;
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
          eventsRes,
          transactionsRes,
          revisionsRes,
          assetRequestsRes,
        ] = await Promise.all([
          supabase.from("profiles").select("*").order("full_name"),
          supabase
            .from("projects")
            .select("*")
            .order("created_at", { ascending: false }),
          supabase.from("milestones").select("*").order("position"),
          supabase.from("tasks").select("*").order("position"),
          supabase.from("task_subtasks").select("*").order("position"),
          supabase.from("task_comments").select("*").order("created_at"),
          supabase
            .from("project_links")
            .select("*")
            .order("created_at", { ascending: false }),
          supabase.from("project_payments").select("*").order("created_at"),
          supabase
            .from("activity_logs")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(100),
          supabase.from("calendar_events").select("*").order("start_date"),
          supabase
            .from("finance_transactions")
            .select("*")
            .order("transaction_date", { ascending: false }),
          supabase
            .from("client_revisions")
            .select("*")
            .order("created_at", { ascending: false }),
          supabase
            .from("client_asset_requests")
            .select("*")
            .order("created_at", { ascending: true }),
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

        let loadedEvents: CalendarEvent[] = [];
        if (!eventsRes.error) {
          eventsTableReadyRef.current = true;
          loadedEvents = (eventsRes.data ?? []) as CalendarEvent[];
        } else {
          eventsTableReadyRef.current = false;
          try {
            const fallbackRaw = window.localStorage.getItem(
              LOCAL_EVENTS_FALLBACK_KEY
            );
            if (fallbackRaw) {
              const parsedFallback = JSON.parse(fallbackRaw);
              if (Array.isArray(parsedFallback)) {
                loadedEvents = parsedFallback as CalendarEvent[];
              }
            }
          } catch {
            loadedEvents = [];
          }
        }

        let loadedTransactions: FinanceTransaction[] = [];
        if (!transactionsRes.error) {
          transactionsTableReadyRef.current = true;
          loadedTransactions = (
            (transactionsRes.data ?? []) as FinanceTransaction[]
          ).map((item) => ({
            ...item,
            amount: Number(item.amount),
          }));
        } else {
          transactionsTableReadyRef.current = false;
          try {
            const fallbackRaw = window.localStorage.getItem(
              LOCAL_TRANSACTIONS_FALLBACK_KEY
            );
            if (fallbackRaw) {
              const parsedFallback = JSON.parse(fallbackRaw);
              if (Array.isArray(parsedFallback)) {
                loadedTransactions = (
                  parsedFallback as FinanceTransaction[]
                ).map((item) => ({
                  ...item,
                  amount: Number(item.amount),
                }));
              }
            }
          } catch {
            loadedTransactions = [];
          }
        }

        let loadedRevisions: ClientRevision[] = [];
        if (!revisionsRes.error) {
          revisionsTableReadyRef.current = true;
          loadedRevisions = (revisionsRes.data ?? []) as ClientRevision[];
        } else {
          revisionsTableReadyRef.current = false;
          try {
            const fallbackRaw = window.localStorage.getItem(
              LOCAL_REVISIONS_FALLBACK_KEY
            );
            if (fallbackRaw) {
              const parsedFallback = JSON.parse(fallbackRaw);
              if (Array.isArray(parsedFallback)) {
                loadedRevisions = parsedFallback as ClientRevision[];
              }
            }
          } catch {
            loadedRevisions = [];
          }
        }

        let loadedAssetRequests: ClientAssetRequest[] = [];
        if (!assetRequestsRes.error) {
          assetsTableReadyRef.current = true;
          loadedAssetRequests = (assetRequestsRes.data ??
            []) as ClientAssetRequest[];
        } else {
          assetsTableReadyRef.current = false;
          try {
            const fallbackRaw = window.localStorage.getItem(
              LOCAL_ASSETS_FALLBACK_KEY
            );
            if (fallbackRaw) {
              const parsedFallback = JSON.parse(fallbackRaw);
              if (Array.isArray(parsedFallback)) {
                loadedAssetRequests = parsedFallback as ClientAssetRequest[];
              }
            }
          } catch {
            loadedAssetRequests = [];
          }
        }

        let loadedProfiles = (profilesRes.data ?? []) as Profile[];

        // Self-healing profil apabila akun auth belum punya baris di public.profiles
        if (!loadedProfiles.some((p) => p.id === user.id)) {
          const metaName =
            typeof user.user_metadata?.full_name === "string" &&
            user.user_metadata.full_name.trim()
              ? user.user_metadata.full_name.trim()
              : user.email?.split("@")[0] || "Founder Zevora";
          const nowIso = new Date().toISOString();
          const selfProfile: Profile = {
            id: user.id,
            full_name: metaName,
            avatar_url: null,
            specialties: ["Fullstack"],
            daily_status: null,
            weekly_capacity_points: 20,
            is_active: true,
            created_at: nowIso,
            updated_at: nowIso,
          };
          loadedProfiles = [selfProfile, ...loadedProfiles];
          void supabase
            .from("profiles")
            .upsert(
              {
                id: selfProfile.id,
                full_name: selfProfile.full_name,
                specialties: selfProfile.specialties,
              },
              { onConflict: "id", ignoreDuplicates: true }
            )
            .then(() => {});
        }

        const previewFallback = readPortalPreviewFallback();
        const discoveryFallback = readProjectDiscoveryFallback();
        const invoiceFallback = readInvoiceDetailsFallback();
        const loadedProjects = ((projectsRes.data ?? []) as Project[]).map(
          (p) => ({
            ...p,
            show_preview_in_portal:
              typeof p.show_preview_in_portal === "boolean"
                ? p.show_preview_in_portal
                : (previewFallback[p.id]?.show_preview_in_portal ?? false),
            portal_preview_url:
              p.portal_preview_url !== undefined
                ? p.portal_preview_url
                : (previewFallback[p.id]?.portal_preview_url ?? null),
            allow_client_revisions:
              typeof p.allow_client_revisions === "boolean"
                ? p.allow_client_revisions
                : (previewFallback[p.id]?.allow_client_revisions ?? true),
            revision_limit:
              typeof p.revision_limit === "number"
                ? p.revision_limit
                : (previewFallback[p.id]?.revision_limit ?? 3),
            discovery_brief:
              p.discovery_brief !== undefined && p.discovery_brief !== null
                ? p.discovery_brief
                : (discoveryFallback[p.id] ?? null),
          })
        );

        const nextDataset: WorkspaceDataset = {
          profiles: loadedProfiles,
          projects: loadedProjects,
          milestones: (milestonesRes.data ?? []) as Milestone[],
          tasks: (tasksRes.data ?? []) as Task[],
          subtasks: (subtasksRes.data ?? []) as TaskSubtask[],
          comments: (commentsRes.data ?? []) as TaskComment[],
          links: (linksRes.data ?? []) as ProjectLink[],
          payments: ((paymentsRes.data ?? []) as ProjectPayment[]).map((item) =>
            normalizePayment(item, invoiceFallback)
          ),
          transactions: loadedTransactions,
          events: loadedEvents,
          revisions: loadedRevisions,
          assetRequests: loadedAssetRequests,
          activities: (activitiesRes.data ?? []) as ActivityLog[],
        };

        setDataset(nextDataset);
        hasHydratedDataRef.current = true;
        setActiveProfileIdState(user.id);

        try {
          window.localStorage.setItem(
            LOCAL_SUPABASE_CACHE_KEY,
            JSON.stringify({ userId: user.id, dataset: nextDataset })
          );
        } catch {
          // Abaikan jika kuota storage penuh
        }
      } catch (err) {
        if (!hasHydratedDataRef.current) {
          setError(
            err instanceof Error
              ? `Gagal memuat data dari Supabase: ${err.message}`
              : "Gagal memuat data dari Supabase."
          );
        }
      } finally {
        setIsLoading(false);
      }
    },
    [isPublicSystemRoute, mode]
  );

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  // Sinkronkan ulang data saat status login Supabase berubah
  useEffect(() => {
    if (mode !== "supabase" || isPublicSystemRoute) return;
    const supabase = createClient();
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN") {
        void loadWorkspace({ silent: true });
      } else if (event === "SIGNED_OUT") {
        setIsAuthenticated(false);
        authUserIdRef.current = null;
        hasHydratedDataRef.current = false;
        setDataset(createEmptyWorkspaceDataset());
        try {
          window.localStorage.removeItem(LOCAL_SUPABASE_CACHE_KEY);
        } catch {
          // Abaikan
        }
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [isPublicSystemRoute, mode, loadWorkspace]);

  // Realtime subscription saat Supabase aktif (silent + debounce 350ms, tanpa loading screen)
  useEffect(() => {
    if (mode !== "supabase" || !isAuthenticated || isPublicSystemRoute) return;
    const supabase = createClient();
    if (!supabase) return;

    const scheduleSilentRefresh = () => {
      if (realtimeTimerRef.current) {
        clearTimeout(realtimeTimerRef.current);
      }
      realtimeTimerRef.current = setTimeout(() => {
        void loadWorkspace({ silent: true });
      }, 350);
    };

    const channel = supabase
      .channel("zevora-workspace-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "projects" },
        scheduleSilentRefresh
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tasks" },
        scheduleSilentRefresh
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "milestones" },
        scheduleSilentRefresh
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "project_payments" },
        scheduleSilentRefresh
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "activity_logs" },
        scheduleSilentRefresh
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "calendar_events" },
        scheduleSilentRefresh
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "finance_transactions" },
        scheduleSilentRefresh
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "client_revisions" },
        scheduleSilentRefresh
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "client_asset_requests" },
        scheduleSilentRefresh
      )
      .subscribe();

    return () => {
      if (realtimeTimerRef.current) {
        clearTimeout(realtimeTimerRef.current);
        realtimeTimerRef.current = null;
      }
      void supabase.removeChannel(channel).catch(() => {});
    };
  }, [isPublicSystemRoute, mode, isAuthenticated, loadWorkspace]);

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
      const safeActorId =
        mode === "supabase"
          ? resolveSupabaseUserId(activeProfile.id)
          : activeProfile.id;

      const entry: ActivityLog = {
        id: generateId(),
        project_id: projectId,
        actor_id: safeActorId || activeProfile.id,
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

      if (mode === "supabase" && safeActorId && isValidUuid(entry.entity_id)) {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("activity_logs").insert({
            id: entry.id,
            project_id: entry.project_id,
            actor_id: safeActorId,
            entity_type: entry.entity_type,
            entity_id: entry.entity_id,
            action: entry.action,
            metadata: entry.metadata,
          });
        }
      }
    },
    [activeProfile.id, mode, mutateDataset, resolveSupabaseUserId]
  );

  const createProject = useCallback(
    async (input: CreateProjectInput): Promise<Project> => {
      const now = new Date().toISOString();
      const baseSlug = slugify(input.client_name || input.name);
      let uniqueSlug = baseSlug;
      let attempts = 0;
      while (
        dataset.projects.some((p) => p.slug === uniqueSlug) &&
        attempts < 10
      ) {
        uniqueSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
        attempts += 1;
      }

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
        show_preview_in_portal: false,
        portal_preview_url: null,
        allow_client_revisions: true,
        revision_limit: 3,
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
          let payloadToInsert: Record<string, unknown> = { ...project };
          let { error: insertErr } = await supabase
            .from("projects")
            .insert(payloadToInsert);

          if (insertErr && isMissingPortalPreviewColumnError(insertErr)) {
            const {
              show_preview_in_portal: _ignoreShow,
              portal_preview_url: _ignoreUrl,
              allow_client_revisions: _ignoreRev,
              revision_limit: _ignoreLimit,
              ...baseProject
            } = project;
            payloadToInsert = { ...baseProject };
            ({ error: insertErr } = await supabase
              .from("projects")
              .insert(payloadToInsert));
          }

          if (insertErr && insertErr.code === "23505") {
            const fallbackSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
            project.slug = fallbackSlug;
            payloadToInsert.slug = fallbackSlug;
            mutateDataset((prev) => ({
              ...prev,
              projects: prev.projects.map((p) =>
                p.id === project.id ? { ...p, slug: fallbackSlug } : p
              ),
            }));
            ({ error: insertErr } = await supabase
              .from("projects")
              .insert(payloadToInsert));
          }

          if (insertErr) {
            reportSupabaseError("Gagal menyimpan proyek", insertErr);
          }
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
    [dataset.projects, logActivity, mode, mutateDataset, reportSupabaseError]
  );

  const updateProject = useCallback(
    async (projectId: string, patch: Partial<Project>) => {
      const now = new Date().toISOString();
      if (
        patch.show_preview_in_portal !== undefined ||
        patch.portal_preview_url !== undefined ||
        patch.allow_client_revisions !== undefined ||
        patch.revision_limit !== undefined
      ) {
        const fallback = readPortalPreviewFallback();
        const existing = dataset.projects.find((p) => p.id === projectId);
        fallback[projectId] = {
          show_preview_in_portal:
            patch.show_preview_in_portal ??
            fallback[projectId]?.show_preview_in_portal ??
            existing?.show_preview_in_portal ??
            false,
          portal_preview_url:
            patch.portal_preview_url !== undefined
              ? patch.portal_preview_url
              : (fallback[projectId]?.portal_preview_url ??
                existing?.portal_preview_url ??
                null),
          allow_client_revisions:
            patch.allow_client_revisions ??
            fallback[projectId]?.allow_client_revisions ??
            existing?.allow_client_revisions ??
            true,
          revision_limit:
            patch.revision_limit ??
            fallback[projectId]?.revision_limit ??
            existing?.revision_limit ??
            3,
        };
        writePortalPreviewFallback(fallback);
      }

      if (patch.discovery_brief !== undefined) {
        const discoveryFallback = readProjectDiscoveryFallback();
        if (patch.discovery_brief) {
          discoveryFallback[projectId] = patch.discovery_brief;
        } else {
          delete discoveryFallback[projectId];
        }
        writeProjectDiscoveryFallback(discoveryFallback);
      }

      mutateDataset((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId ? { ...p, ...patch, updated_at: now } : p
        ),
      }));

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          let { error: updateErr } = await supabase
            .from("projects")
            .update(patch)
            .eq("id", projectId);

          if (updateErr && isMissingPortalPreviewColumnError(updateErr)) {
            const {
              show_preview_in_portal: _ignoreShow,
              portal_preview_url: _ignoreUrl,
              allow_client_revisions: _ignoreRev,
              revision_limit: _ignoreLimit,
              discovery_brief: _ignoreDiscovery,
              ...basePatch
            } = patch;
            if (Object.keys(basePatch).length > 0) {
              ({ error: updateErr } = await supabase
                .from("projects")
                .update(basePatch)
                .eq("id", projectId));
            } else {
              updateErr = null;
            }
          }

          if (updateErr) {
            reportSupabaseError("Gagal memperbarui proyek", updateErr);
          }
        }
      }
    },
    [dataset.projects, mode, mutateDataset, reportSupabaseError]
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
          events: prev.events.filter((ev) => ev.project_id !== projectId),
          revisions: prev.revisions.filter((r) => r.project_id !== projectId),
          assetRequests: prev.assetRequests.filter(
            (a) => a.project_id !== projectId
          ),
          transactions: prev.transactions.map((trx) =>
            trx.project_id === projectId ? { ...trx, project_id: null } : trx
          ),
          activities: prev.activities.filter((a) => a.project_id !== projectId),
        };
      });

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const { error: deleteErr } = await supabase
            .from("projects")
            .delete()
            .eq("id", projectId);
          if (deleteErr) {
            reportSupabaseError("Gagal menghapus proyek", deleteErr);
          }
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
    [dataset.projects, logActivity, mode, mutateDataset, reportSupabaseError]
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

      const safeAssigneeId =
        mode === "supabase"
          ? isValidUuid(input.assignee_id)
            ? input.assignee_id!.trim()
            : null
          : input.assignee_id || null;
      const safeCreatedBy =
        mode === "supabase"
          ? resolveSupabaseUserId(activeProfile.id)
          : activeProfile.id;

      const task: Task = {
        id: generateId(),
        project_id: input.project_id,
        milestone_id: input.milestone_id || null,
        assignee_id: safeAssigneeId,
        created_by: safeCreatedBy,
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
          const { error: insertErr } = await supabase.from("tasks").insert(task);
          if (insertErr) {
            reportSupabaseError("Gagal menyimpan task", insertErr);
          }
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
    [
      activeProfile.id,
      dataset.tasks,
      logActivity,
      mode,
      mutateDataset,
      reportSupabaseError,
      resolveSupabaseUserId,
    ]
  );

  const updateTask = useCallback(
    async (taskId: string, patch: Partial<Task>) => {
      const now = new Date().toISOString();
      const existing = dataset.tasks.find((t) => t.id === taskId);
      const computedPatch: Partial<Task> = { ...patch, updated_at: now };

      if (mode === "supabase" && patch.assignee_id !== undefined) {
        computedPatch.assignee_id = isValidUuid(patch.assignee_id)
          ? patch.assignee_id!.trim()
          : null;
      }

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
          const { error: updateErr } = await supabase
            .from("tasks")
            .update(computedPatch)
            .eq("id", taskId);
          if (updateErr) {
            reportSupabaseError("Gagal memperbarui task", updateErr);
          }
        }
      }
    },
    [dataset.tasks, mode, mutateDataset, reportSupabaseError]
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
      const safeAuthorId =
        mode === "supabase"
          ? resolveSupabaseUserId(activeProfile.id)
          : activeProfile.id;

      if (mode === "supabase" && !safeAuthorId) {
        reportSupabaseError("Gagal mengirim komentar", {
          message: "Sesi pengguna belum siap.",
        });
        return;
      }

      const comment: TaskComment = {
        id: generateId(),
        task_id: taskId,
        author_id: safeAuthorId || activeProfile.id,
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
          const { error: insertErr } = await supabase
            .from("task_comments")
            .insert(comment);
          if (insertErr) {
            reportSupabaseError("Gagal mengirim komentar", insertErr);
          }
        }
      }
    },
    [
      activeProfile.id,
      mode,
      mutateDataset,
      reportSupabaseError,
      resolveSupabaseUserId,
    ]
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
          const { error: delErr } = await supabase
            .from("task_comments")
            .delete()
            .eq("id", commentId);
          if (delErr) {
            reportSupabaseError("Gagal menghapus komentar", delErr);
          }
        }
      }
    },
    [mode, mutateDataset, reportSupabaseError]
  );

  const createLink = useCallback(
    async (input: CreateLinkInput) => {
      const safeCreatedBy =
        mode === "supabase"
          ? resolveSupabaseUserId(activeProfile.id)
          : activeProfile.id;

      const link: ProjectLink = {
        id: generateId(),
        project_id: input.project_id,
        category: input.category,
        label: input.label.trim(),
        url: input.url.trim(),
        notes: input.notes?.trim() || null,
        created_by: safeCreatedBy,
        created_at: new Date().toISOString(),
      };

      mutateDataset((prev) => ({
        ...prev,
        links: [link, ...prev.links],
      }));

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const { error: insertErr } = await supabase
            .from("project_links")
            .insert(link);
          if (insertErr) {
            reportSupabaseError("Gagal menyimpan tautan", insertErr);
          }
        }
      }

      await logActivity(
        input.project_id,
        "link",
        link.id,
        `Menyimpan tautan "${link.label}" di Vault`
      );
    },
    [
      activeProfile.id,
      logActivity,
      mode,
      mutateDataset,
      reportSupabaseError,
      resolveSupabaseUserId,
    ]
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
      const cleanLineItems = sanitizeInvoiceLineItems(input.line_items ?? []);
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
        invoice_number: input.invoice_number?.trim() || null,
        line_items: cleanLineItems,
        discount_amount: Math.max(0, Number(input.discount_amount) || 0),
        tax_percent: Math.min(100, Math.max(0, Number(input.tax_percent) || 0)),
        payment_instructions: input.payment_instructions?.trim() || null,
        created_at: now,
        updated_at: now,
      };

      const invoiceFallback = readInvoiceDetailsFallback();
      invoiceFallback[payment.id] = {
        invoice_number: payment.invoice_number,
        line_items: payment.line_items,
        discount_amount: payment.discount_amount,
        tax_percent: payment.tax_percent,
        payment_instructions: payment.payment_instructions,
      };
      writeInvoiceDetailsFallback(invoiceFallback);

      mutateDataset((prev) => ({
        ...prev,
        payments: [...prev.payments, payment],
      }));

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const { error: insertErr } = await supabase
            .from("project_payments")
            .insert(payment);
          if (insertErr && isMissingInvoiceColumnError(insertErr)) {
            const {
              invoice_number: _invNum,
              line_items: _items,
              discount_amount: _disc,
              tax_percent: _tax,
              payment_instructions: _instr,
              transfer_proof_url: _proof,
              transfer_sender_name: _sender,
              transfer_note: _tnote,
              transfer_submitted_at: _tsub,
              ...basePayment
            } = payment;
            await supabase.from("project_payments").insert(basePayment);
          }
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

      if (patch.line_items !== undefined) {
        computedPatch.line_items = sanitizeInvoiceLineItems(patch.line_items);
      }

      if (patch.status === "paid" && existing?.status !== "paid") {
        computedPatch.paid_at = now;
      } else if (patch.status && patch.status !== "paid") {
        computedPatch.paid_at = null;
      }

      if (
        patch.invoice_number !== undefined ||
        patch.line_items !== undefined ||
        patch.discount_amount !== undefined ||
        patch.tax_percent !== undefined ||
        patch.payment_instructions !== undefined ||
        patch.transfer_proof_url !== undefined ||
        patch.transfer_sender_name !== undefined ||
        patch.transfer_note !== undefined ||
        patch.transfer_submitted_at !== undefined
      ) {
        const fallback = readInvoiceDetailsFallback();
        fallback[paymentId] = {
          invoice_number:
            patch.invoice_number !== undefined
              ? patch.invoice_number
              : (fallback[paymentId]?.invoice_number ??
                existing?.invoice_number ??
                null),
          line_items:
            computedPatch.line_items !== undefined
              ? computedPatch.line_items
              : (fallback[paymentId]?.line_items ?? existing?.line_items ?? []),
          discount_amount:
            patch.discount_amount !== undefined
              ? patch.discount_amount
              : (fallback[paymentId]?.discount_amount ??
                existing?.discount_amount ??
                0),
          tax_percent:
            patch.tax_percent !== undefined
              ? patch.tax_percent
              : (fallback[paymentId]?.tax_percent ??
                existing?.tax_percent ??
                0),
          payment_instructions:
            patch.payment_instructions !== undefined
              ? patch.payment_instructions
              : (fallback[paymentId]?.payment_instructions ??
                existing?.payment_instructions ??
                null),
          transfer_proof_url:
            patch.transfer_proof_url !== undefined
              ? patch.transfer_proof_url
              : (fallback[paymentId]?.transfer_proof_url ??
                existing?.transfer_proof_url ??
                null),
          transfer_sender_name:
            patch.transfer_sender_name !== undefined
              ? patch.transfer_sender_name
              : (fallback[paymentId]?.transfer_sender_name ??
                existing?.transfer_sender_name ??
                null),
          transfer_note:
            patch.transfer_note !== undefined
              ? patch.transfer_note
              : (fallback[paymentId]?.transfer_note ??
                existing?.transfer_note ??
                null),
          transfer_submitted_at:
            patch.transfer_submitted_at !== undefined
              ? patch.transfer_submitted_at
              : (fallback[paymentId]?.transfer_submitted_at ??
                existing?.transfer_submitted_at ??
                null),
        };
        writeInvoiceDetailsFallback(fallback);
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
          const { error: updateErr } = await supabase
            .from("project_payments")
            .update(computedPatch)
            .eq("id", paymentId);
          if (updateErr && isMissingInvoiceColumnError(updateErr)) {
            const {
              invoice_number: _invNum,
              line_items: _items,
              discount_amount: _disc,
              tax_percent: _tax,
              payment_instructions: _instr,
              transfer_proof_url: _proof,
              transfer_sender_name: _sender,
              transfer_note: _tnote,
              transfer_submitted_at: _tsub,
              ...basePatch
            } = computedPatch;
            if (Object.keys(basePatch).length > 0) {
              await supabase
                .from("project_payments")
                .update(basePatch)
                .eq("id", paymentId);
            }
          }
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

  const persistFallbackEvents = useCallback((nextEvents: CalendarEvent[]) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        LOCAL_EVENTS_FALLBACK_KEY,
        JSON.stringify(nextEvents)
      );
    } catch {
      // Abaikan jika storage penuh
    }
  }, []);

  const createCalendarEvent = useCallback(
    async (input: CreateCalendarEventInput): Promise<CalendarEvent> => {
      const now = new Date().toISOString();
      const startDate = input.start_date;
      const endDate =
        input.end_date && input.end_date >= startDate
          ? input.end_date
          : startDate;

      const entry: CalendarEvent = {
        id: generateId(),
        project_id: input.project_id || null,
        title: input.title.trim(),
        level: input.level,
        start_date: startDate,
        end_date: endDate,
        start_time: input.start_time?.trim() || null,
        end_time: input.end_time?.trim() || null,
        notes: input.notes?.trim() || null,
        created_by:
          mode === "supabase"
            ? resolveSupabaseUserId(activeProfile.id)
            : activeProfile.id,
        created_at: now,
        updated_at: now,
      };

      mutateDataset((prev) => {
        const nextEvents = [...prev.events, entry];
        if (mode === "supabase" && !eventsTableReadyRef.current) {
          persistFallbackEvents(nextEvents);
        }
        return {
          ...prev,
          events: nextEvents,
        };
      });

      if (mode === "supabase" && eventsTableReadyRef.current) {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("calendar_events").insert(entry);
        }
      }

      await logActivity(
        entry.project_id,
        "project",
        entry.project_id ?? entry.id,
        `Menjadwalkan "${entry.title}" di kalender (${entry.start_date})`
      );
      return entry;
    },
    [activeProfile.id, logActivity, mode, mutateDataset, persistFallbackEvents]
  );

  const updateCalendarEvent = useCallback(
    async (eventId: string, patch: Partial<CalendarEvent>) => {
      const now = new Date().toISOString();
      const computedPatch: Partial<CalendarEvent> = {
        ...patch,
        updated_at: now,
      };

      mutateDataset((prev) => {
        const nextEvents = prev.events.map((ev) =>
          ev.id === eventId ? { ...ev, ...computedPatch } : ev
        );
        if (mode === "supabase" && !eventsTableReadyRef.current) {
          persistFallbackEvents(nextEvents);
        }
        return {
          ...prev,
          events: nextEvents,
        };
      });

      if (mode === "supabase" && eventsTableReadyRef.current) {
        const supabase = createClient();
        if (supabase) {
          await supabase
            .from("calendar_events")
            .update(computedPatch)
            .eq("id", eventId);
        }
      }
    },
    [mode, mutateDataset, persistFallbackEvents]
  );

  const deleteCalendarEvent = useCallback(
    async (eventId: string) => {
      const target = dataset.events.find((ev) => ev.id === eventId);

      mutateDataset((prev) => {
        const nextEvents = prev.events.filter((ev) => ev.id !== eventId);
        if (mode === "supabase" && !eventsTableReadyRef.current) {
          persistFallbackEvents(nextEvents);
        }
        return {
          ...prev,
          events: nextEvents,
        };
      });

      if (mode === "supabase" && eventsTableReadyRef.current) {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("calendar_events").delete().eq("id", eventId);
        }
      }

      if (target) {
        await logActivity(
          target.project_id,
          "project",
          target.project_id ?? eventId,
          `Menghapus jadwal "${target.title}" dari kalender`
        );
      }
    },
    [dataset.events, logActivity, mode, mutateDataset, persistFallbackEvents]
  );

  const persistFallbackTransactions = useCallback(
    (nextTransactions: FinanceTransaction[]) => {
      if (typeof window === "undefined") return;
      try {
        window.localStorage.setItem(
          LOCAL_TRANSACTIONS_FALLBACK_KEY,
          JSON.stringify(nextTransactions)
        );
      } catch {
        // Abaikan jika storage penuh
      }
    },
    []
  );

  const createTransaction = useCallback(
    async (
      input: CreateFinanceTransactionInput
    ): Promise<FinanceTransaction> => {
      const now = new Date().toISOString();
      const safeFounderId =
        mode === "supabase"
          ? isValidUuid(input.founder_id)
            ? input.founder_id!.trim()
            : null
          : input.founder_id || null;
      const safeCreatedBy =
        mode === "supabase"
          ? resolveSupabaseUserId(activeProfile.id)
          : activeProfile.id;

      const entry: FinanceTransaction = {
        id: generateId(),
        project_id: input.project_id || null,
        founder_id: safeFounderId,
        type: input.type,
        category: input.category,
        title: input.title.trim(),
        amount: Math.max(0, Number(input.amount) || 0),
        currency: input.currency || "IDR",
        transaction_date: input.transaction_date,
        status: input.status || "completed",
        notes: input.notes?.trim() || null,
        created_by: safeCreatedBy,
        created_at: now,
        updated_at: now,
      };

      mutateDataset((prev) => {
        const nextTransactions = [entry, ...prev.transactions];
        if (mode === "supabase" && !transactionsTableReadyRef.current) {
          persistFallbackTransactions(nextTransactions);
        }
        return {
          ...prev,
          transactions: nextTransactions,
        };
      });

      if (mode === "supabase" && transactionsTableReadyRef.current) {
        const supabase = createClient();
        if (supabase) {
          const { error: insertErr } = await supabase
            .from("finance_transactions")
            .insert(entry);
          if (insertErr) {
            reportSupabaseError("Gagal mencatat mutasi keuangan", insertErr);
          }
        }
      }

      await logActivity(
        entry.project_id,
        "payment",
        entry.id,
        `Mencatat ${entry.type === "income" ? "pemasukan" : "pengeluaran"} "${entry.title}"`
      );
      return entry;
    },
    [
      activeProfile.id,
      logActivity,
      mode,
      mutateDataset,
      persistFallbackTransactions,
      reportSupabaseError,
      resolveSupabaseUserId,
    ]
  );

  const updateTransaction = useCallback(
    async (transactionId: string, patch: Partial<FinanceTransaction>) => {
      const now = new Date().toISOString();
      const computedPatch: Partial<FinanceTransaction> = {
        ...patch,
        updated_at: now,
      };

      if (mode === "supabase" && patch.founder_id !== undefined) {
        computedPatch.founder_id = isValidUuid(patch.founder_id)
          ? patch.founder_id!.trim()
          : null;
      }

      mutateDataset((prev) => {
        const nextTransactions = prev.transactions.map((trx) =>
          trx.id === transactionId ? { ...trx, ...computedPatch } : trx
        );
        if (mode === "supabase" && !transactionsTableReadyRef.current) {
          persistFallbackTransactions(nextTransactions);
        }
        return {
          ...prev,
          transactions: nextTransactions,
        };
      });

      if (mode === "supabase" && transactionsTableReadyRef.current) {
        const supabase = createClient();
        if (supabase) {
          const { error: updateErr } = await supabase
            .from("finance_transactions")
            .update(computedPatch)
            .eq("id", transactionId);
          if (updateErr) {
            reportSupabaseError("Gagal memperbarui mutasi keuangan", updateErr);
          }
        }
      }
    },
    [mode, mutateDataset, persistFallbackTransactions, reportSupabaseError]
  );

  const deleteTransaction = useCallback(
    async (transactionId: string) => {
      mutateDataset((prev) => {
        const nextTransactions = prev.transactions.filter(
          (trx) => trx.id !== transactionId
        );
        if (mode === "supabase" && !transactionsTableReadyRef.current) {
          persistFallbackTransactions(nextTransactions);
        }
        return {
          ...prev,
          transactions: nextTransactions,
        };
      });

      if (mode === "supabase" && transactionsTableReadyRef.current) {
        const supabase = createClient();
        if (supabase) {
          await supabase
            .from("finance_transactions")
            .delete()
            .eq("id", transactionId);
        }
      }
    },
    [mode, mutateDataset, persistFallbackTransactions]
  );

  const persistFallbackRevisions = useCallback(
    (nextRevisions: ClientRevision[]) => {
      if (typeof window === "undefined") return;
      try {
        window.localStorage.setItem(
          LOCAL_REVISIONS_FALLBACK_KEY,
          JSON.stringify(nextRevisions)
        );
      } catch {
        // Abaikan jika storage penuh
      }
    },
    []
  );

  const createRevision = useCallback(
    async (input: CreateRevisionInput): Promise<ClientRevision> => {
      const now = new Date().toISOString();
      const revision: ClientRevision = {
        id: generateId(),
        project_id: input.project_id,
        task_id: null,
        title: input.title.trim(),
        page_section: input.page_section?.trim() || null,
        description: input.description.trim(),
        reference_url: input.reference_url?.trim() || null,
        status: input.status || "open",
        admin_note: null,
        submitted_by_name: input.submitted_by_name?.trim() || null,
        created_at: now,
        updated_at: now,
      };

      mutateDataset((prev) => {
        const nextRevisions = [revision, ...prev.revisions];
        if (mode === "supabase" && !revisionsTableReadyRef.current) {
          persistFallbackRevisions(nextRevisions);
        }
        return {
          ...prev,
          revisions: nextRevisions,
        };
      });

      if (mode === "supabase" && revisionsTableReadyRef.current) {
        const supabase = createClient();
        if (supabase) {
          const { error: insertErr } = await supabase
            .from("client_revisions")
            .insert(revision);
          if (insertErr) {
            reportSupabaseError("Gagal menyimpan revisi client", insertErr);
          }
        }
      }

      await logActivity(
        input.project_id,
        "project",
        input.project_id,
        `Mencatat permintaan revisi "${revision.title}"`
      );
      return revision;
    },
    [logActivity, mode, mutateDataset, persistFallbackRevisions, reportSupabaseError]
  );

  const updateRevision = useCallback(
    async (revisionId: string, patch: Partial<ClientRevision>) => {
      const now = new Date().toISOString();
      const computedPatch: Partial<ClientRevision> = {
        ...patch,
        updated_at: now,
      };

      mutateDataset((prev) => {
        const nextRevisions = prev.revisions.map((r) =>
          r.id === revisionId ? { ...r, ...computedPatch } : r
        );
        if (mode === "supabase" && !revisionsTableReadyRef.current) {
          persistFallbackRevisions(nextRevisions);
        }
        return {
          ...prev,
          revisions: nextRevisions,
        };
      });

      if (mode === "supabase" && revisionsTableReadyRef.current) {
        const supabase = createClient();
        if (supabase) {
          const { error: updateErr } = await supabase
            .from("client_revisions")
            .update(computedPatch)
            .eq("id", revisionId);
          if (updateErr) {
            reportSupabaseError("Gagal memperbarui revisi", updateErr);
          }
        }
      }
    },
    [mode, mutateDataset, persistFallbackRevisions, reportSupabaseError]
  );

  const deleteRevision = useCallback(
    async (revisionId: string) => {
      mutateDataset((prev) => {
        const nextRevisions = prev.revisions.filter((r) => r.id !== revisionId);
        if (mode === "supabase" && !revisionsTableReadyRef.current) {
          persistFallbackRevisions(nextRevisions);
        }
        return {
          ...prev,
          revisions: nextRevisions,
        };
      });

      if (mode === "supabase" && revisionsTableReadyRef.current) {
        const supabase = createClient();
        if (supabase) {
          await supabase.from("client_revisions").delete().eq("id", revisionId);
        }
      }
    },
    [mode, mutateDataset, persistFallbackRevisions]
  );

  const convertRevisionToTask = useCallback(
    async (revisionId: string) => {
      const rev = dataset.revisions.find((r) => r.id === revisionId);
      if (!rev || rev.task_id) return;

      const createdTask = await createTask({
        project_id: rev.project_id,
        title: `[Revisi] ${rev.title}`,
        description: [
          rev.page_section ? `Bagian: ${rev.page_section}` : null,
          rev.description,
          rev.reference_url ? `Referensi: ${rev.reference_url}` : null,
        ]
          .filter(Boolean)
          .join("\n\n"),
        status: "todo",
        priority: "high",
        tags: ["Revisi"],
        effort_points: 2,
        due_date: null,
        is_client_visible: true,
      });

      await updateRevision(revisionId, {
        task_id: createdTask.id,
        status: "in_progress",
      });
    },
    [createTask, dataset.revisions, updateRevision]
  );

  const persistFallbackAssets = useCallback(
    (nextAssets: ClientAssetRequest[]) => {
      if (typeof window === "undefined") return;
      try {
        window.localStorage.setItem(
          LOCAL_ASSETS_FALLBACK_KEY,
          JSON.stringify(nextAssets)
        );
      } catch {
        // Abaikan jika storage penuh
      }
    },
    []
  );

  const createAssetRequest = useCallback(
    async (input: CreateAssetRequestInput): Promise<ClientAssetRequest> => {
      const now = new Date().toISOString();
      const asset: ClientAssetRequest = {
        id: generateId(),
        project_id: input.project_id,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        status: "waiting_client",
        client_link: null,
        client_notes: null,
        submitted_at: null,
        created_at: now,
        updated_at: now,
      };

      mutateDataset((prev) => {
        const nextAssets = [...prev.assetRequests, asset];
        if (mode === "supabase" && !assetsTableReadyRef.current) {
          persistFallbackAssets(nextAssets);
        }
        return {
          ...prev,
          assetRequests: nextAssets,
        };
      });

      if (mode === "supabase" && assetsTableReadyRef.current) {
        const supabase = createClient();
        if (supabase) {
          const { error: insertErr } = await supabase
            .from("client_asset_requests")
            .insert(asset);
          if (insertErr) {
            reportSupabaseError("Gagal menambah kebutuhan materi", insertErr);
          }
        }
      }

      return asset;
    },
    [mode, mutateDataset, persistFallbackAssets, reportSupabaseError]
  );

  const updateAssetRequest = useCallback(
    async (assetId: string, patch: Partial<ClientAssetRequest>) => {
      const now = new Date().toISOString();
      const computedPatch: Partial<ClientAssetRequest> = {
        ...patch,
        updated_at: now,
      };

      mutateDataset((prev) => {
        const nextAssets = prev.assetRequests.map((a) =>
          a.id === assetId ? { ...a, ...computedPatch } : a
        );
        if (mode === "supabase" && !assetsTableReadyRef.current) {
          persistFallbackAssets(nextAssets);
        }
        return {
          ...prev,
          assetRequests: nextAssets,
        };
      });

      if (mode === "supabase" && assetsTableReadyRef.current) {
        const supabase = createClient();
        if (supabase) {
          const { error: updateErr } = await supabase
            .from("client_asset_requests")
            .update(computedPatch)
            .eq("id", assetId);
          if (updateErr) {
            reportSupabaseError("Gagal memperbarui materi client", updateErr);
          }
        }
      }
    },
    [mode, mutateDataset, persistFallbackAssets, reportSupabaseError]
  );

  const deleteAssetRequest = useCallback(
    async (assetId: string) => {
      mutateDataset((prev) => {
        const nextAssets = prev.assetRequests.filter((a) => a.id !== assetId);
        if (mode === "supabase" && !assetsTableReadyRef.current) {
          persistFallbackAssets(nextAssets);
        }
        return {
          ...prev,
          assetRequests: nextAssets,
        };
      });

      if (mode === "supabase" && assetsTableReadyRef.current) {
        const supabase = createClient();
        if (supabase) {
          await supabase
            .from("client_asset_requests")
            .delete()
            .eq("id", assetId);
        }
      }
    },
    [mode, mutateDataset, persistFallbackAssets]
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
    mutationError,
    clearMutationError,
    retryLoad: () => void loadWorkspace({ silent: false }),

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
    transactions: dataset.transactions,
    events: dataset.events,
    revisions: dataset.revisions,
    assetRequests: dataset.assetRequests,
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

    createTransaction,
    updateTransaction,
    deleteTransaction,

    createCalendarEvent,
    updateCalendarEvent,
    deleteCalendarEvent,

    createRevision,
    updateRevision,
    deleteRevision,
    convertRevisionToTask,

    createAssetRequest,
    updateAssetRequest,
    deleteAssetRequest,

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
