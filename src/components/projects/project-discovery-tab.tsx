"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Compass,
  Copy,
  ExternalLink,
  Globe,
  Layers,
  ListPlus,
  Lock,
  Palette,
  Pencil,
  Sparkles,
  Unlock,
} from "lucide-react";
import type { CreateTaskInput } from "@/context/workspace-context";
import { DiscoveryBriefForm } from "@/components/projects/discovery-brief-form";
import { SpringButton, SurfaceCard } from "@/components/ui/motion-primitives";
import {
  DISCOVERY_COLOR_ROLE_MAP,
  DISCOVERY_STATUS_MAP,
  formatDiscoveryBriefMarkdown,
  isDiscoveryBriefFilled,
} from "@/lib/discovery-presets";
import type { Project, ProjectDiscoveryBrief, Task } from "@/types/zevora";
import { cn, formatShortDate } from "@/lib/utils";

export function ProjectDiscoveryTab({
  project,
  projectTasks,
  updateProject,
  createTask,
  onGoToPortalTab,
}: {
  project: Project;
  projectTasks: Task[];
  updateProject: (projectId: string, patch: Partial<Project>) => Promise<void>;
  createTask: (input: CreateTaskInput) => Promise<Task>;
  onGoToPortalTab: () => void;
}) {
  const brief = project.discovery_brief ?? null;
  const filled = isDiscoveryBriefFilled(brief);

  const [isEditing, setIsEditing] = useState(false);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [copiedMd, setCopiedMd] = useState(false);
  const [teamNotesDraft, setTeamNotesDraft] = useState(
    brief?.team_direction_notes ?? ""
  );
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);
  const [togglingLock, setTogglingLock] = useState(false);
  const [generatingTasks, setGeneratingTasks] = useState(false);
  const [sitemapMessage, setSitemapMessage] = useState<string | null>(null);

  useEffect(() => {
    setTeamNotesDraft(project.discovery_brief?.team_direction_notes ?? "");
  }, [project.id, project.discovery_brief?.team_direction_notes]);

  const handleCopyHex = (hex: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(hex);
      setCopiedHex(hex);
      setTimeout(() => setCopiedHex(null), 1400);
    }
  };

  const handleCopyMarkdown = () => {
    if (!brief || typeof navigator === "undefined" || !navigator.clipboard) {
      return;
    }
    const md = formatDiscoveryBriefMarkdown(
      project.name,
      project.client_name,
      brief
    );
    void navigator.clipboard.writeText(md);
    setCopiedMd(true);
    setTimeout(() => setCopiedMd(false), 1800);
  };

  const handleSaveBrief = async (nextBrief: ProjectDiscoveryBrief) => {
    await updateProject(project.id, {
      discovery_brief: nextBrief,
    });
    setIsEditing(false);
  };

  const handleToggleApproveLock = async () => {
    if (!brief) return;
    setTogglingLock(true);
    try {
      const nextStatus = brief.status === "approved" ? "submitted" : "approved";
      await updateProject(project.id, {
        discovery_brief: {
          ...brief,
          status: nextStatus,
          updated_at: new Date().toISOString(),
        },
      });
    } finally {
      setTogglingLock(false);
    }
  };

  const handleSaveTeamNotes = async () => {
    if (!brief) return;
    setSavingNotes(true);
    try {
      await updateProject(project.id, {
        discovery_brief: {
          ...brief,
          team_direction_notes: teamNotesDraft.trim(),
          updated_at: new Date().toISOString(),
        },
      });
      setNotesSaved(true);
      setTimeout(() => setNotesSaved(false), 1600);
    } finally {
      setSavingNotes(false);
    }
  };

  const handleGenerateSitemapTasks = async () => {
    if (!brief || brief.pages_sitemap.length === 0) return;
    setGeneratingTasks(true);
    setSitemapMessage(null);
    try {
      const existingTitles = new Set(
        projectTasks.map((t) => t.title.trim().toLowerCase())
      );
      let createdCount = 0;

      for (const page of brief.pages_sitemap) {
        const candidateTitle = `Halaman: ${page}`;
        const normalizedCandidate = candidateTitle.toLowerCase();
        const normalizedRaw = page.trim().toLowerCase();
        if (
          existingTitles.has(normalizedCandidate) ||
          existingTitles.has(normalizedRaw)
        ) {
          continue;
        }
        await createTask({
          project_id: project.id,
          title: candidateTitle,
          description: `Desain & implementasi halaman ${page} sesuai brief discovery ${project.client_name}.`,
          status: "todo",
          priority: "medium",
          tags: ["Sitemap", "Discovery"],
          effort_points: 2,
          is_client_visible: true,
        });
        existingTitles.add(normalizedCandidate);
        createdCount += 1;
      }

      if (createdCount > 0) {
        setSitemapMessage(
          `${createdCount} task halaman berhasil ditambahkan ke Task Board.`
        );
      } else {
        setSitemapMessage(
          "Semua halaman dari sitemap sudah memiliki task di Task Board."
        );
      }
    } finally {
      setGeneratingTasks(false);
    }
  };

  if (isEditing) {
    return (
      <SurfaceCard className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-black/5 dark:border-white/10">
          <div>
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              Edit Konsep & Discovery Brief
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Lengkapi atau perbarui arahan visual, palet warna, sitemap, dan
              catatan internal tim.
            </p>
          </div>
        </div>
        <DiscoveryBriefForm
          mode="admin"
          initialBrief={brief}
          defaultSubmitterName={project.client_name}
          onSubmit={handleSaveBrief}
          onCancel={() => setIsEditing(false)}
        />
      </SurfaceCard>
    );
  }

  if (!brief || !filled) {
    return (
      <SurfaceCard className="p-8 sm:p-10 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-xl bg-[#0071E3]/10 text-[#0071E3] flex items-center justify-center">
          <Compass className="w-5 h-5" strokeWidth={1.75} />
        </div>
        <div className="space-y-1.5 max-w-md mx-auto">
          <h2 className="text-lg font-bold tracking-[-0.02em] text-zinc-950 dark:text-zinc-50">
            Konsep & Discovery Belum Diisi
          </h2>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
            Client dapat mengisi langsung gambaran website, gaya desain, color
            palette, struktur halaman, dan referensi melalui Client Portal, atau
            tim dapat mengisinya secara manual sekarang.
          </p>
        </div>
        <div className="flex items-center justify-center gap-2.5 flex-wrap pt-1">
          <SpringButton
            type="button"
            variant="primary"
            onClick={() => setIsEditing(true)}
          >
            <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
            Isi Konsep Sekarang
          </SpringButton>
          <SpringButton
            type="button"
            variant="secondary"
            onClick={onGoToPortalTab}
          >
            <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} />
            Buka Pengaturan Portal Client
          </SpringButton>
        </div>
      </SurfaceCard>
    );
  }

  const statusMeta = DISCOVERY_STATUS_MAP[brief.status];

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <SurfaceCard className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#0071E3]" strokeWidth={1.75} />
              Konsep & Discovery Brief
            </h2>
            <span
              className={cn(
                "px-2.5 py-0.5 rounded-md text-[11px] font-semibold",
                statusMeta.badgeClass
              )}
            >
              {statusMeta.label}
            </span>
          </div>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            {brief.submitted_by_name
              ? `Diisi oleh ${brief.submitted_by_name}`
              : `Client: ${project.client_name}`}
            {brief.updated_at
              ? ` · Diperbarui ${formatShortDate(brief.updated_at)}`
              : ""}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <SpringButton
            type="button"
            size="sm"
            variant="secondary"
            onClick={handleCopyMarkdown}
          >
            {copiedMd ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" strokeWidth={1.75} />
            ) : (
              <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
            )}
            {copiedMd ? "Brief Tersalin!" : "Salin Brief (MD)"}
          </SpringButton>

          <SpringButton
            type="button"
            size="sm"
            variant={brief.status === "approved" ? "secondary" : "primary"}
            disabled={togglingLock}
            onClick={() => void handleToggleApproveLock()}
          >
            {brief.status === "approved" ? (
              <Unlock className="w-3.5 h-3.5" strokeWidth={1.75} />
            ) : (
              <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />
            )}
            {brief.status === "approved"
              ? "Buka Kunci Brief"
              : "Setujui & Kunci Brief"}
          </SpringButton>

          <SpringButton
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setIsEditing(true)}
          >
            <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
            Edit Brief
          </SpringButton>
        </div>
      </SurfaceCard>

      {/* Hero Visual Direction & Color Palette */}
      <SurfaceCard className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
              <Palette className="w-4 h-4 text-[#0071E3]" strokeWidth={1.75} />
              Arahan Visual, Color Palette & Tipografi
            </h3>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Klik kotak warna untuk menyalin kode HEX ke clipboard saat
              mendesain di Figma atau kode.
            </p>
          </div>
          {brief.brand_tone && (
            <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-black/[0.04] dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-200 self-start">
              Tone: {brief.brand_tone}
            </span>
          )}
        </div>

        {brief.color_palette.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {brief.color_palette.map((sw) => {
              const isCopied = copiedHex === sw.hex;
              return (
                <button
                  key={sw.id}
                  type="button"
                  onClick={() => handleCopyHex(sw.hex)}
                  className="text-left rounded-xl border border-black/10 dark:border-white/10 overflow-hidden bg-white dark:bg-zinc-900 hover:border-[#0071E3]/50 transition-colors group"
                >
                  <div
                    className="h-16 w-full relative border-b border-black/5 dark:border-white/10"
                    style={{ backgroundColor: sw.hex }}
                  >
                    <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-white/90 text-zinc-900 shadow-sm opacity-90 group-hover:opacity-100 inline-flex items-center gap-1">
                      {isCopied ? (
                        <>
                          <Check className="w-2.5 h-2.5 text-emerald-600" />
                          Tersalin
                        </>
                      ) : (
                        <>
                          <Copy className="w-2.5 h-2.5" />
                          Copy
                        </>
                      )}
                    </span>
                  </div>
                  <div className="p-2.5 space-y-0.5">
                    <p className="text-xs font-semibold text-zinc-950 dark:text-zinc-50 truncate">
                      {sw.name}
                    </p>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono text-zinc-600 dark:text-zinc-300">
                        {sw.hex}
                      </span>
                      <span className="text-zinc-500 dark:text-zinc-400">
                        {DISCOVERY_COLOR_ROLE_MAP[sw.role]?.label ?? sw.role}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Gaya Desain
            </p>
            {brief.design_styles.length === 0 ? (
              <p className="text-xs text-zinc-500">Belum dipilih.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {brief.design_styles.map((style) => (
                  <span
                    key={style}
                    className="px-2.5 py-1 rounded-md text-xs font-medium bg-[#0071E3]/10 text-[#0071E3] dark:text-blue-300"
                  >
                    {style}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Preferensi Tipografi / Font
            </p>
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              {brief.typography_preference || "Menyerahkan rekomendasi ke tim Zevora"}
            </p>
          </div>
        </div>
      </SurfaceCard>

      {/* 2-Column Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Kiri (7 cols): Overview Bisnis & Sitemap */}
        <div className="lg:col-span-7 space-y-5">
          <SurfaceCard className="p-5 sm:p-6 space-y-4">
            <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              Overview Bisnis & Tujuan Website
            </h3>

            {brief.business_overview && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Gambaran Konsep & Bisnis
                </p>
                <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed whitespace-pre-line">
                  {brief.business_overview}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-lg bg-black/[0.025] dark:bg-white/[0.03] border border-black/5 dark:border-white/10 space-y-1">
                <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  Target Audiens
                </p>
                <p className="text-xs text-zinc-900 dark:text-zinc-100 leading-relaxed">
                  {brief.target_audience || "-"}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-black/[0.025] dark:bg-white/[0.03] border border-black/5 dark:border-white/10 space-y-1">
                <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  Keunggulan Utama (USP)
                </p>
                <p className="text-xs text-zinc-900 dark:text-zinc-100 leading-relaxed">
                  {brief.key_usp || "-"}
                </p>
              </div>
            </div>

            {brief.website_goals.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Tujuan Website
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {brief.website_goals.map((goal) => (
                    <span
                      key={goal}
                      className="px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300"
                    >
                      {goal}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </SurfaceCard>

          <SurfaceCard className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#0071E3]" strokeWidth={1.75} />
                Struktur Halaman (Sitemap) & Fitur Wajib
              </h3>
              {brief.pages_sitemap.length > 0 && (
                <SpringButton
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={generatingTasks}
                  onClick={() => void handleGenerateSitemapTasks()}
                >
                  <ListPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                  {generatingTasks
                    ? "Membuat Task..."
                    : "Generate Task Sitemap"}
                </SpringButton>
              )}
            </div>

            {sitemapMessage && (
              <div className="px-3 py-2 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 text-xs text-blue-800 dark:text-blue-200">
                {sitemapMessage}
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Daftar Halaman ({brief.pages_sitemap.length})
              </p>
              {brief.pages_sitemap.length === 0 ? (
                <p className="text-xs text-zinc-500">Belum ada halaman dipilih.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {brief.pages_sitemap.map((page, index) => (
                    <span
                      key={page}
                      className="px-2.5 py-1 rounded-md text-xs font-medium bg-black/[0.04] dark:bg-white/[0.08] text-zinc-800 dark:text-zinc-100"
                    >
                      {index + 1}. {page}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Fitur Wajib ({brief.must_have_features.length})
              </p>
              {brief.must_have_features.length === 0 ? (
                <p className="text-xs text-zinc-500">Belum ada fitur wajib dicatat.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {brief.must_have_features.map((feat) => (
                    <span
                      key={feat}
                      className="px-2.5 py-1 rounded-md text-xs font-medium bg-black/[0.04] dark:bg-white/[0.08] text-zinc-800 dark:text-zinc-100"
                    >
                      {feat}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </SurfaceCard>
        </div>

        {/* Kanan (5 cols): Referensi, Catatan & Arahan Internal */}
        <div className="lg:col-span-5 space-y-5">
          <SurfaceCard className="p-5 space-y-3.5">
            <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#0071E3]" strokeWidth={1.75} />
              Referensi Website & Moodboard
            </h3>

            {brief.reference_sites.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Belum ada tautan website referensi dari client.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {brief.reference_sites.map((ref) => (
                  <li
                    key={ref.id}
                    className="p-3 rounded-lg bg-black/[0.025] dark:bg-white/[0.03] border border-black/5 dark:border-white/10 space-y-1"
                  >
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0071E3] hover:underline break-all"
                    >
                      {ref.url}
                      <ExternalLink
                        className="w-3 h-3 shrink-0"
                        strokeWidth={1.75}
                      />
                    </a>
                    {ref.note && (
                      <p className="text-xs text-zinc-600 dark:text-zinc-300">
                        {ref.note}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {brief.moodboard_url && (
              <div className="pt-1">
                <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Moodboard / Brand Kit
                </p>
                <a
                  href={brief.moodboard_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0071E3]/10 text-[#0071E3] text-xs font-medium hover:bg-[#0071E3]/15 break-all"
                >
                  Buka Moodboard
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                </a>
              </div>
            )}
          </SurfaceCard>

          <SurfaceCard className="p-5 space-y-3.5">
            <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              Kompetitor & Catatan Pantangan
            </h3>

            {brief.competitors && (
              <div className="space-y-1">
                <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  Kompetitor
                </p>
                <p className="text-xs text-zinc-800 dark:text-zinc-200">
                  {brief.competitors}
                </p>
              </div>
            )}

            {brief.avoid_notes && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/60 space-y-1">
                <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Hal yang Dihindari
                </p>
                <p className="text-xs text-amber-900 dark:text-amber-200">
                  {brief.avoid_notes}
                </p>
              </div>
            )}

            {brief.additional_notes && (
              <div className="space-y-1">
                <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  Catatan Tambahan Client
                </p>
                <p className="text-xs text-zinc-800 dark:text-zinc-200 whitespace-pre-line">
                  {brief.additional_notes}
                </p>
              </div>
            )}

            {!brief.competitors &&
              !brief.avoid_notes &&
              !brief.additional_notes && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Tidak ada catatan tambahan atau pantangan khusus.
                </p>
              )}
          </SurfaceCard>

          <SurfaceCard className="p-5 space-y-3 border-[#0071E3]/20 dark:border-blue-900/40">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#0071E3]" strokeWidth={1.75} />
                Arahan Internal Tim
              </h3>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-black/[0.05] dark:bg-white/[0.08] text-zinc-600 dark:text-zinc-300">
                Internal Tim
              </span>
            </div>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Catatan ini hanya terlihat oleh tim Zevora dan tidak ditampilkan di
              Client Portal.
            </p>
            <textarea
              rows={3}
              value={teamNotesDraft}
              onChange={(e) => setTeamNotesDraft(e.target.value)}
              placeholder="Catat arahan arsitektur layout, pembagian komponen, atau catatan desain internal..."
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-xs text-zinc-950 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/30"
            />
            <div className="flex items-center justify-end">
              <SpringButton
                type="button"
                size="sm"
                variant="secondary"
                disabled={savingNotes}
                onClick={() => void handleSaveTeamNotes()}
              >
                {notesSaved ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" strokeWidth={1.75} />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />
                )}
                {savingNotes
                  ? "Menyimpan..."
                  : notesSaved
                    ? "Tersimpan!"
                    : "Simpan Arahan Tim"}
              </SpringButton>
            </div>
          </SurfaceCard>
        </div>
      </div>
    </div>
  );
}
