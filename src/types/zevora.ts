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

export type ClientRevisionStatus =
  | "open"
  | "in_progress"
  | "resolved"
  | "declined";

export type ClientAssetStatus = "waiting_client" | "submitted" | "approved";

export type FinanceTransactionType = "income" | "expense";

export type FinanceCategory =
  | "server_cloud"
  | "tools_saas"
  | "team_payout"
  | "operations"
  | "marketing"
  | "client_payment"
  | "other";

export type FinanceTransactionStatus = "completed" | "pending";

export type CalendarEventLevel =
  | "primary"
  | "danger"
  | "success"
  | "warning"
  | "info";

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

export type DiscoveryBriefStatus = "draft" | "submitted" | "approved";

export type DiscoveryColorRole =
  | "primary"
  | "secondary"
  | "accent"
  | "background"
  | "text";

export interface DiscoveryColorSwatch {
  id: string;
  name: string;
  hex: string;
  role: DiscoveryColorRole;
}

export interface DiscoveryReferenceSite {
  id: string;
  url: string;
  note: string;
}

export interface ProjectDiscoveryBrief {
  status: DiscoveryBriefStatus;
  business_overview: string;
  target_audience: string;
  website_goals: string[];
  key_usp: string;
  design_styles: string[];
  brand_tone: string;
  color_palette: DiscoveryColorSwatch[];
  typography_preference: string;
  pages_sitemap: string[];
  must_have_features: string[];
  reference_sites: DiscoveryReferenceSite[];
  competitors: string;
  moodboard_url: string | null;
  avoid_notes: string;
  additional_notes: string;
  submitted_by_name: string | null;
  submitted_at: string | null;
  updated_at: string | null;
  team_direction_notes?: string;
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
  show_preview_in_portal: boolean;
  portal_preview_url: string | null;
  allow_client_revisions?: boolean;
  revision_limit?: number;
  discovery_brief?: ProjectDiscoveryBrief | null;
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

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unit_price: number;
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
  invoice_number?: string | null;
  line_items?: InvoiceLineItem[];
  discount_amount?: number;
  tax_percent?: number;
  payment_instructions?: string | null;
  transfer_proof_url?: string | null;
  transfer_sender_name?: string | null;
  transfer_note?: string | null;
  transfer_submitted_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClientRevision {
  id: string;
  project_id: string;
  task_id: string | null;
  title: string;
  page_section: string | null;
  description: string;
  reference_url: string | null;
  status: ClientRevisionStatus;
  admin_note: string | null;
  submitted_by_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClientAssetRequest {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  status: ClientAssetStatus;
  client_link: string | null;
  client_notes: string | null;
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface FinanceTransaction {
  id: string;
  project_id: string | null;
  founder_id: string | null;
  type: FinanceTransactionType;
  category: FinanceCategory;
  title: string;
  amount: number;
  currency: string;
  transaction_date: string;
  status: FinanceTransactionStatus;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CalendarEvent {
  id: string;
  project_id: string | null;
  title: string;
  level: CalendarEventLevel;
  start_date: string;
  end_date: string;
  start_time: string | null;
  end_time: string | null;
  notes: string | null;
  created_by: string | null;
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
  transactions: FinanceTransaction[];
  events: CalendarEvent[];
  revisions: ClientRevision[];
  assetRequests: ClientAssetRequest[];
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

export const CALENDAR_LEVEL_MAP: Record<
  CalendarEventLevel,
  {
    label: string;
    barClass: string;
    chipClass: string;
    dotClass: string;
    textClass: string;
  }
> = {
  primary: {
    label: "Meeting / Utama",
    barClass: "bg-[#0071E3] dark:bg-[#0A84FF]",
    chipClass:
      "border border-blue-200/80 bg-blue-50/90 hover:bg-blue-100/80 dark:border-blue-500/25 dark:bg-blue-500/15 dark:hover:bg-blue-500/25",
    dotClass: "bg-[#0071E3] dark:bg-[#0A84FF]",
    textClass: "text-blue-800 dark:text-blue-300",
  },
  danger: {
    label: "Deadline / Kritis",
    barClass: "bg-red-600 dark:bg-red-500",
    chipClass:
      "border border-red-200/80 bg-red-50/90 hover:bg-red-100/80 dark:border-red-500/25 dark:bg-red-500/15 dark:hover:bg-red-500/25",
    dotClass: "bg-red-600 dark:bg-red-400",
    textClass: "text-red-800 dark:text-red-300",
  },
  success: {
    label: "Demo / Rilis",
    barClass: "bg-emerald-600 dark:bg-emerald-500",
    chipClass:
      "border border-emerald-200/80 bg-emerald-50/90 hover:bg-emerald-100/80 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25",
    dotClass: "bg-emerald-600 dark:bg-emerald-400",
    textClass: "text-emerald-800 dark:text-emerald-300",
  },
  warning: {
    label: "Review / Sprint",
    barClass: "bg-amber-500 dark:bg-amber-400",
    chipClass:
      "border border-amber-200/80 bg-amber-50/90 hover:bg-amber-100/80 dark:border-amber-500/25 dark:bg-amber-500/15 dark:hover:bg-amber-500/25",
    dotClass: "bg-amber-500 dark:bg-amber-400",
    textClass: "text-amber-900 dark:text-amber-300",
  },
  info: {
    label: "Internal / Catatan",
    barClass: "bg-purple-600 dark:bg-purple-400",
    chipClass:
      "border border-purple-200/80 bg-purple-50/90 hover:bg-purple-100/80 dark:border-purple-500/25 dark:bg-purple-500/15 dark:hover:bg-purple-500/25",
    dotClass: "bg-purple-600 dark:bg-purple-400",
    textClass: "text-purple-800 dark:text-purple-300",
  },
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

export const FINANCE_CATEGORY_MAP: Record<
  FinanceCategory,
  {
    label: string;
    dotClass: string;
    barClass: string;
    badgeClass: string;
  }
> = {
  server_cloud: {
    label: "Server & Cloud",
    dotClass: "bg-[#0071E3] dark:bg-[#0A84FF]",
    barClass: "bg-[#0071E3] dark:bg-[#0A84FF]",
    badgeClass:
      "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
  },
  tools_saas: {
    label: "Tools & SaaS",
    dotClass: "bg-sky-500 dark:bg-sky-400",
    barClass: "bg-sky-500 dark:bg-sky-400",
    badgeClass:
      "bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
  },
  team_payout: {
    label: "Alokasi Tim",
    dotClass: "bg-purple-600 dark:bg-purple-400",
    barClass: "bg-purple-600 dark:bg-purple-400",
    badgeClass:
      "bg-purple-50 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300",
  },
  operations: {
    label: "Operasional",
    dotClass: "bg-amber-500 dark:bg-amber-400",
    barClass: "bg-amber-500 dark:bg-amber-400",
    badgeClass:
      "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
  marketing: {
    label: "Marketing",
    dotClass: "bg-pink-500 dark:bg-pink-400",
    barClass: "bg-pink-500 dark:bg-pink-400",
    badgeClass:
      "bg-pink-50 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300",
  },
  client_payment: {
    label: "Pembayaran Client",
    dotClass: "bg-emerald-600 dark:bg-emerald-400",
    barClass: "bg-emerald-600 dark:bg-emerald-400",
    badgeClass:
      "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  other: {
    label: "Lainnya",
    dotClass: "bg-zinc-400 dark:bg-zinc-500",
    barClass: "bg-zinc-400 dark:bg-zinc-500",
    badgeClass:
      "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  },
};

export const CLIENT_REVISION_STATUS_MAP: Record<
  ClientRevisionStatus,
  { label: string; badgeClass: string }
> = {
  open: {
    label: "Baru Masuk",
    badgeClass:
      "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
  in_progress: {
    label: "Sedang Dikerjakan",
    badgeClass:
      "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
  },
  resolved: {
    label: "Selesai",
    badgeClass:
      "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  declined: {
    label: "Di Luar Scope",
    badgeClass:
      "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  },
};

export const CLIENT_ASSET_STATUS_MAP: Record<
  ClientAssetStatus,
  { label: string; badgeClass: string }
> = {
  waiting_client: {
    label: "Menunggu Client",
    badgeClass:
      "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
  submitted: {
    label: "Dikirim Client",
    badgeClass:
      "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
  },
  approved: {
    label: "Diterima",
    badgeClass:
      "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
};
