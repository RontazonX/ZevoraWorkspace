import type {
  DiscoveryBriefStatus,
  DiscoveryColorRole,
  DiscoveryColorSwatch,
  DiscoveryReferenceSite,
  ProjectDiscoveryBrief,
} from "@/types/zevora";

export const DISCOVERY_STATUS_MAP: Record<
  DiscoveryBriefStatus,
  { label: string; badgeClass: string; portalBadgeClass: string }
> = {
  draft: {
    label: "Belum Diisi / Draft",
    badgeClass:
      "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
    portalBadgeClass: "bg-zinc-100 text-zinc-700",
  },
  submitted: {
    label: "Dikirim Client",
    badgeClass:
      "bg-blue-50 text-[#0071E3] dark:bg-blue-950/60 dark:text-blue-300",
    portalBadgeClass: "bg-blue-50 text-[#0071E3]",
  },
  approved: {
    label: "Disetujui & Final",
    badgeClass:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
    portalBadgeClass: "bg-emerald-50 text-emerald-700",
  },
};

export const DISCOVERY_COLOR_ROLE_MAP: Record<
  DiscoveryColorRole,
  { label: string }
> = {
  primary: { label: "Primary" },
  secondary: { label: "Secondary" },
  accent: { label: "Accent / CTA" },
  background: { label: "Background" },
  text: { label: "Text / Ink" },
};

export const DISCOVERY_GOAL_PRESETS: string[] = [
  "Tingkatkan Penjualan / Order",
  "Company Profile Kredibel",
  "Kumpulkan Leads WhatsApp",
  "Katalog Produk / Portfolio",
  "Booking / Reservasi Online",
  "Sistem / Web App Internal",
];

export const DISCOVERY_STYLE_PRESETS: string[] = [
  "Minimalis Modern",
  "Clean Corporate",
  "Bold & Dinamis",
  "Luxury / Premium",
  "Playful & Kreatif",
  "Tech / Futuristik",
  "Editorial / Majalah",
  "Warm & Ramah",
];

export const DISCOVERY_TONE_PRESETS: string[] = [
  "Profesional & Terpercaya",
  "Ramah & Dekat dengan Pelanggan",
  "Elegan & Eksklusif",
  "Energik & Anak Muda",
  "Lugas & To-The-Point",
];

export const DISCOVERY_PAGE_PRESETS: string[] = [
  "Beranda (Home)",
  "Tentang Kami",
  "Layanan / Produk",
  "Portfolio / Studi Kasus",
  "Harga / Paket",
  "Blog / Artikel",
  "FAQ",
  "Kontak & Lokasi",
];

export const DISCOVERY_FEATURE_PRESETS: string[] = [
  "Tombol WhatsApp Floating",
  "Formulir Kontak / Penawaran",
  "Katalog Filter & Pencarian",
  "Integrasi Payment Gateway",
  "Optimasi SEO Dasar",
  "Multi-Bahasa (ID / EN)",
  "CMS / Admin Update Konten",
  "Google Analytics & Pixel",
];

export const DISCOVERY_PALETTE_PRESETS: {
  id: string;
  label: string;
  swatches: Omit<DiscoveryColorSwatch, "id">[];
}[] = [
  {
    id: "ocean-tech",
    label: "Ocean Tech (Clean)",
    swatches: [
      { name: "Cobalt Blue", hex: "#0071E3", role: "primary" },
      { name: "Deep Navy", hex: "#0F172A", role: "text" },
      { name: "Sky Cyan", hex: "#0EA5E9", role: "accent" },
      { name: "Cool Mist", hex: "#F5F5F7", role: "background" },
    ],
  },
  {
    id: "luxury-gold",
    label: "Obsidian & Gold",
    swatches: [
      { name: "Charcoal Black", hex: "#18181B", role: "primary" },
      { name: "Champagne Gold", hex: "#C89B3C", role: "accent" },
      { name: "Warm Slate", hex: "#52525B", role: "secondary" },
      { name: "Ivory Paper", hex: "#FAFAF9", role: "background" },
    ],
  },
  {
    id: "emerald-nature",
    label: "Emerald Organic",
    swatches: [
      { name: "Forest Emerald", hex: "#059669", role: "primary" },
      { name: "Sage Mint", hex: "#10B981", role: "accent" },
      { name: "Pine Ink", hex: "#064E3B", role: "text" },
      { name: "Soft Cream", hex: "#F8FAF8", role: "background" },
    ],
  },
  {
    id: "sunset-bold",
    label: "Bold Terracotta",
    swatches: [
      { name: "Vibrant Coral", hex: "#E11D48", role: "primary" },
      { name: "Amber Spark", hex: "#F59E0B", role: "accent" },
      { name: "Graphite", hex: "#1F2937", role: "text" },
      { name: "Warm White", hex: "#FFFBF7", role: "background" },
    ],
  },
  {
    id: "royal-violet",
    label: "Modern Studio Violet",
    swatches: [
      { name: "Electric Indigo", hex: "#4F46E5", role: "primary" },
      { name: "Soft Violet", hex: "#8B5CF6", role: "secondary" },
      { name: "Mint Pop", hex: "#14B8A6", role: "accent" },
      { name: "Alabaster", hex: "#F8FAFC", role: "background" },
    ],
  },
];

export function createEmptyDiscoveryBrief(): ProjectDiscoveryBrief {
  return {
    status: "draft",
    business_overview: "",
    target_audience: "",
    website_goals: [],
    key_usp: "",
    design_styles: [],
    brand_tone: "",
    color_palette: [
      { id: "sw-1", name: "Warna Utama", hex: "#0071E3", role: "primary" },
      { id: "sw-2", name: "Aksen / Tombol", hex: "#0EA5E9", role: "accent" },
      { id: "sw-3", name: "Latar Belakang", hex: "#F5F5F7", role: "background" },
    ],
    typography_preference: "",
    pages_sitemap: ["Beranda (Home)", "Tentang Kami", "Kontak & Lokasi"],
    must_have_features: [],
    reference_sites: [],
    competitors: "",
    moodboard_url: null,
    avoid_notes: "",
    additional_notes: "",
    submitted_by_name: null,
    submitted_at: null,
    updated_at: null,
  };
}

export function normalizeHexColor(value: string | null | undefined): string {
  if (!value) return "#0071E3";
  const raw = value.trim();
  const match3 = /^#?([0-9a-fA-F]{3})$/.exec(raw);
  if (match3) {
    const [r, g, b] = match3[1].split("");
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  const match6 = /^#?([0-9a-fA-F]{6})$/.exec(raw);
  if (match6) {
    return `#${match6[1]}`.toUpperCase();
  }
  return "#0071E3";
}

function sanitizeHttpUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  const normalized = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function sanitizeStringList(raw: unknown, maxItems = 20, maxLen = 80): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const clean = item.trim().slice(0, maxLen);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= maxItems) break;
  }
  return out;
}

const VALID_COLOR_ROLES = new Set<DiscoveryColorRole>([
  "primary",
  "secondary",
  "accent",
  "background",
  "text",
]);

function sanitizeColorPalette(raw: unknown): DiscoveryColorSwatch[] {
  if (!Array.isArray(raw)) return [];
  const out: DiscoveryColorSwatch[] = [];
  for (let i = 0; i < raw.length && out.length < 8; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const rawHex = typeof obj.hex === "string" ? obj.hex : "#0071E3";
    const name =
      typeof obj.name === "string" && obj.name.trim()
        ? obj.name.trim().slice(0, 48)
        : `Warna ${out.length + 1}`;
    const role: DiscoveryColorRole =
      typeof obj.role === "string" &&
      VALID_COLOR_ROLES.has(obj.role as DiscoveryColorRole)
        ? (obj.role as DiscoveryColorRole)
        : "primary";
    out.push({
      id:
        typeof obj.id === "string" && obj.id.trim()
          ? obj.id.trim().slice(0, 40)
          : `sw-${out.length + 1}`,
      name,
      hex: normalizeHexColor(rawHex),
      role,
    });
  }
  return out;
}

function sanitizeReferenceSites(raw: unknown): DiscoveryReferenceSite[] {
  if (!Array.isArray(raw)) return [];
  const out: DiscoveryReferenceSite[] = [];
  for (let i = 0; i < raw.length && out.length < 8; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const url = sanitizeHttpUrl(typeof obj.url === "string" ? obj.url : null);
    if (!url) continue;
    const note =
      typeof obj.note === "string" ? obj.note.trim().slice(0, 280) : "";
    out.push({
      id:
        typeof obj.id === "string" && obj.id.trim()
          ? obj.id.trim().slice(0, 40)
          : `ref-${out.length + 1}`,
      url,
      note,
    });
  }
  return out;
}

export function sanitizeDiscoveryBrief(
  raw: unknown,
  options?: { includeTeamNotes?: boolean }
): ProjectDiscoveryBrief | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  const rawStatus = obj.status;
  const status: DiscoveryBriefStatus =
    rawStatus === "submitted" || rawStatus === "approved" || rawStatus === "draft"
      ? rawStatus
      : "draft";

  const str = (val: unknown, maxLen: number) =>
    typeof val === "string" ? val.trim().slice(0, maxLen) : "";

  const sanitized: ProjectDiscoveryBrief = {
    status,
    business_overview: str(obj.business_overview, 3000),
    target_audience: str(obj.target_audience, 1000),
    website_goals: sanitizeStringList(obj.website_goals, 16, 80),
    key_usp: str(obj.key_usp, 1000),
    design_styles: sanitizeStringList(obj.design_styles, 12, 60),
    brand_tone: str(obj.brand_tone, 120),
    color_palette: sanitizeColorPalette(obj.color_palette),
    typography_preference: str(obj.typography_preference, 200),
    pages_sitemap: sanitizeStringList(obj.pages_sitemap, 24, 80),
    must_have_features: sanitizeStringList(obj.must_have_features, 24, 80),
    reference_sites: sanitizeReferenceSites(obj.reference_sites),
    competitors: str(obj.competitors, 1000),
    moodboard_url: sanitizeHttpUrl(
      typeof obj.moodboard_url === "string" ? obj.moodboard_url : null
    ),
    avoid_notes: str(obj.avoid_notes, 1500),
    additional_notes: str(obj.additional_notes, 2000),
    submitted_by_name: str(obj.submitted_by_name, 100) || null,
    submitted_at: typeof obj.submitted_at === "string" ? obj.submitted_at : null,
    updated_at: typeof obj.updated_at === "string" ? obj.updated_at : null,
  };

  if (options?.includeTeamNotes) {
    sanitized.team_direction_notes = str(obj.team_direction_notes, 3000);
  }

  return sanitized;
}

export function isDiscoveryBriefFilled(
  brief: ProjectDiscoveryBrief | null | undefined
): boolean {
  if (!brief) return false;
  return Boolean(
    brief.business_overview.trim() ||
      brief.target_audience.trim() ||
      brief.key_usp.trim() ||
      brief.website_goals.length > 0 ||
      brief.design_styles.length > 0 ||
      brief.brand_tone.trim() ||
      brief.color_palette.length > 0 ||
      brief.typography_preference.trim() ||
      brief.pages_sitemap.length > 0 ||
      brief.must_have_features.length > 0 ||
      brief.reference_sites.length > 0 ||
      brief.competitors.trim() ||
      brief.moodboard_url ||
      brief.avoid_notes.trim() ||
      brief.additional_notes.trim()
  );
}

export function formatDiscoveryBriefMarkdown(
  projectName: string,
  clientName: string,
  brief: ProjectDiscoveryBrief
): string {
  const lines: string[] = [
    `# Konsep & Discovery Brief - ${projectName}`,
    `Client: ${clientName}`,
    `Status: ${DISCOVERY_STATUS_MAP[brief.status].label}`,
  ];

  if (brief.submitted_by_name) {
    lines.push(`Diisi oleh: ${brief.submitted_by_name}`);
  }

  lines.push("", "## 1. Overview & Tujuan Website");
  if (brief.business_overview) {
    lines.push(`- Gambaran Bisnis / Konsep: ${brief.business_overview}`);
  }
  if (brief.target_audience) {
    lines.push(`- Target Audiens: ${brief.target_audience}`);
  }
  if (brief.key_usp) {
    lines.push(`- Keunggulan Utama (USP): ${brief.key_usp}`);
  }
  if (brief.website_goals.length > 0) {
    lines.push(`- Tujuan Website: ${brief.website_goals.join(", ")}`);
  }

  lines.push("", "## 2. Arahan Visual, Color Palette & Tipografi");
  if (brief.design_styles.length > 0) {
    lines.push(`- Gaya Desain: ${brief.design_styles.join(", ")}`);
  }
  if (brief.brand_tone) {
    lines.push(`- Tone Komunikasi: ${brief.brand_tone}`);
  }
  if (brief.typography_preference) {
    lines.push(`- Preferensi Font / Tipografi: ${brief.typography_preference}`);
  }
  if (brief.color_palette.length > 0) {
    lines.push("- Color Palette:");
    for (const sw of brief.color_palette) {
      lines.push(
        `  - ${sw.name} (${DISCOVERY_COLOR_ROLE_MAP[sw.role].label}): ${sw.hex}`
      );
    }
  }

  lines.push("", "## 3. Struktur Halaman (Sitemap) & Fitur Wajib");
  if (brief.pages_sitemap.length > 0) {
    lines.push(`- Halaman: ${brief.pages_sitemap.join(" | ")}`);
  }
  if (brief.must_have_features.length > 0) {
    lines.push(`- Fitur Wajib: ${brief.must_have_features.join(", ")}`);
  }

  lines.push("", "## 4. Referensi & Catatan");
  if (brief.reference_sites.length > 0) {
    lines.push("- Referensi Website:");
    for (const ref of brief.reference_sites) {
      lines.push(`  - ${ref.url}${ref.note ? ` (${ref.note})` : ""}`);
    }
  }
  if (brief.moodboard_url) {
    lines.push(`- Moodboard / Brand Kit: ${brief.moodboard_url}`);
  }
  if (brief.competitors) {
    lines.push(`- Kompetitor: ${brief.competitors}`);
  }
  if (brief.avoid_notes) {
    lines.push(`- Hal yang Dihindari: ${brief.avoid_notes}`);
  }
  if (brief.additional_notes) {
    lines.push(`- Catatan Tambahan: ${brief.additional_notes}`);
  }
  if (brief.team_direction_notes) {
    lines.push("", "## Catatan Arahan Internal Tim");
    lines.push(brief.team_direction_notes);
  }

  return lines.join("\n");
}
