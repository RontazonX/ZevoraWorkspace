export type TaskStatus =
  | "backlog"
  | "todo"
  | "in_progress"
  | "client_review"
  | "done";

export type TaskPriority = "low" | "medium" | "high" | "urgent";

export type ProjectPhase =
  | "discovery"
  | "design"
  | "development"
  | "qa"
  | "handover"
  | "completed"
  | "paused";

export type AccentColor =
  | "blue"
  | "indigo"
  | "purple"
  | "pink"
  | "red"
  | "orange"
  | "amber"
  | "emerald"
  | "teal"
  | "zinc";

export type MilestoneStatus = "upcoming" | "active" | "completed";

export type LinkCategory =
  | "github"
  | "figma"
  | "staging"
  | "production"
  | "docs"
  | "other";

export type PaymentStatus = "unpaid" | "invoiced" | "paid";

export type ActivityEntityType =
  | "project"
  | "milestone"
  | "task"
  | "payment"
  | "link";

export interface Profile {
  id: string;
  full_name: string;
  avatar_url: string | null;
  specialties: string[];
  daily_status: string | null;
  weekly_capacity_points: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: string;
  slug: string;
  name: string;
  client_name: string;
  description: string | null;
  accent_color: AccentColor;
  phase: ProjectPhase;
  start_date: string | null;
  target_date: string | null;
  portal_token: string;
  portal_enabled: boolean;
  show_payments_in_portal: boolean;
  created_at: string;
  updated_at: string;
}

export interface Milestone {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  status: MilestoneStatus;
  due_date: string | null;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  project_id: string;
  milestone_id: string | null;
  assignee_id: string | null;
  created_by: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  tags: string[];
  effort_points: number;
  due_date: string | null;
  position: number;
  is_client_visible: boolean;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskSubtask {
  id: string;
  task_id: string;
  title: string;
  is_done: boolean;
  position: number;
  created_at: string;
}

export interface TaskComment {
  id: string;
  task_id: string;
  author_id: string;
  body: string;
  created_at: string;
  updated_at: string;
}

export interface ProjectLink {
  id: string;
  project_id: string;
  category: LinkCategory;
  label: string;
  url: string;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

export interface ProjectPayment {
  id: string;
  project_id: string;
  label: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  due_date: string | null;
  paid_at: string | null;
  invoice_url: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ActivityLog {
  id: string;
  project_id: string | null;
  actor_id: string | null;
  entity_type: ActivityEntityType;
  entity_id: string;
  action: string;
  metadata: Record<string, string | number | boolean | null>;
  created_at: string;
}

export interface WorkspaceDataset {
  profiles: Profile[];
  projects: Project[];
  milestones: Milestone[];
  tasks: Task[];
  subtasks: TaskSubtask[];
  comments: TaskComment[];
  links: ProjectLink[];
  payments: ProjectPayment[];
  activities: ActivityLog[];
}

export const TASK_STATUS_LIST: {
  value: TaskStatus;
  label: string;
  shortLabel: string;
  dotClass: string;
  badgeClass: string;
}[] = [
  {
    value: "backlog",
    label: "Backlog",
    shortLabel: "Backlog",
    dotClass: "bg-zinc-400 dark:bg-zinc-500",
    badgeClass:
      "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  },
  {
    value: "todo",
    label: "Todo",
    shortLabel: "Todo",
    dotClass: "bg-[#0071E3] dark:bg-[#0A84FF]",
    badgeClass:
      "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
  },
  {
    value: "in_progress",
    label: "In Progress",
    shortLabel: "Progress",
    dotClass: "bg-amber-500",
    badgeClass:
      "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
  {
    value: "client_review",
    label: "Client Review",
    shortLabel: "Review",
    dotClass: "bg-purple-600 dark:bg-purple-400",
    badgeClass:
      "bg-purple-50 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300",
  },
  {
    value: "done",
    label: "Done",
    shortLabel: "Done",
    dotClass: "bg-emerald-600 dark:bg-emerald-400",
    badgeClass:
      "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
];

export const PRIORITY_MAP: Record<
  TaskPriority,
  { label: string; badgeClass: string }
> = {
  low: {
    label: "Rendah",
    badgeClass:
      "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  },
  medium: {
    label: "Sedang",
    badgeClass:
      "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
  },
  high: {
    label: "Tinggi",
    badgeClass:
      "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
  urgent: {
    label: "Mendesak",
    badgeClass:
      "bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300",
  },
};

export const PHASE_MAP: Record<
  ProjectPhase,
  { label: string; badgeClass: string }
> = {
  discovery: {
    label: "Discovery",
    badgeClass:
      "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  },
  design: {
    label: "UI/UX Design",
    badgeClass:
      "bg-purple-50 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300",
  },
  development: {
    label: "Development",
    badgeClass:
      "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
  },
  qa: {
    label: "QA & Testing",
    badgeClass:
      "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
  handover: {
    label: "Handover",
    badgeClass:
      "bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300",
  },
  completed: {
    label: "Selesai",
    badgeClass:
      "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  paused: {
    label: "Dijeda",
    badgeClass:
      "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400",
  },
};

export const ACCENT_DOT_MAP: Record<AccentColor, string> = {
  blue: "bg-[#0071E3] dark:bg-[#0A84FF]",
  indigo: "bg-indigo-600 dark:bg-indigo-400",
  purple: "bg-purple-600 dark:bg-purple-400",
  pink: "bg-pink-600 dark:bg-pink-400",
  red: "bg-red-600 dark:bg-red-400",
  orange: "bg-orange-600 dark:bg-orange-400",
  amber: "bg-amber-500 dark:bg-amber-400",
  emerald: "bg-emerald-600 dark:bg-emerald-400",
  teal: "bg-teal-600 dark:bg-teal-400",
  zinc: "bg-zinc-600 dark:bg-zinc-400",
};

export const PAYMENT_STATUS_MAP: Record<
  PaymentStatus,
  { label: string; badgeClass: string }
> = {
  unpaid: {
    label: "Belum Ditagih",
    badgeClass:
      "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  },
  invoiced: {
    label: "Menunggu Transfer",
    badgeClass:
      "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
  paid: {
    label: "Lunas",
    badgeClass:
      "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
};

export const LINK_CATEGORY_MAP: Record<LinkCategory, string> = {
  github: "GitHub",
  figma: "Figma",
  staging: "Staging",
  production: "Production",
  docs: "Dokumen",
  other: "Lainnya",
};

export const COMMON_TAGS = [
  "Frontend",
  "Backend",
  "UI/UX",
  "Database",
  "API",
  "DevOps",
  "Bug",
  "Auth",
];

export const COMMON_SPECIALTIES = [
  "Fullstack",
  "Frontend",
  "Backend",
  "UI/UX",
  "Database",
  "DevOps",
  "Client Lead",
];
