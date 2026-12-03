"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  ListChecks,
  MessageSquareText,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import type {
  CreateAssetRequestInput,
} from "@/context/workspace-context";
import { CustomSelect } from "@/components/ui/custom-select";
import { SpringButton, SurfaceCard } from "@/components/ui/motion-primitives";
import { EmptyState } from "@/components/ui/state-views";
import { useToast } from "@/components/ui/toast";
import { SPRING_SNAPPY, TAP_TACTILE } from "@/lib/motion";
import {
  CLIENT_ASSET_STATUS_MAP,
  CLIENT_REVISION_STATUS_MAP,
  type ClientAssetRequest,
  type ClientRevision,
  type ClientRevisionStatus,
  type Project,
} from "@/types/zevora";
import { cn, formatShortDate } from "@/lib/utils";

const ASSET_PRESETS: { title: string; description: string }[] = [
  {
    title: "Logo & Brand Kit",
    description: "File logo SVG/PNG resolusi tinggi beserta warna utama brand.",
  },
  {
    title: "Copywriting & Teks Halaman",
    description:
      "Profil singkat perusahaan, deskripsi layanan, dan daftar pertanyaan FAQ.",
  },
  {
    title: "Foto Produk & Tim",
    description: "Dokumentasi foto asli agar tidak memakai gambar placeholder.",
  },
  {
    title: "Akses Domain & Hosting",
    description: "Kredensial registrar domain untuk persiapan go-live website.",
  },
  {
    title: "Kontak & Sosial Media",
    description: "Nomor WhatsApp bisnis, email resmi, lokasi maps, dan link sosmed.",
  },
];

export function ClientHubTab({
  project,
  projectRevisions,
  projectAssets,
  updateProject,
  updateRevision,
  deleteRevision,
  convertRevisionToTask,
  createAssetRequest,
  updateAssetRequest,
  deleteAssetRequest,
  openTaskDetail,
}: {
  project: Project;
  projectRevisions: ClientRevision[];
  projectAssets: ClientAssetRequest[];
  updateProject: (projectId: string, patch: Partial<Project>) => Promise<void>;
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
  openTaskDetail: (taskId: string) => void;
}) {
  const { showToast } = useToast();
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [savedReplyId, setSavedReplyId] = useState<string | null>(null);
  const [convertingId, setConvertingId] = useState<string | null>(null);

  // Form kebutuhan materi custom
  const [assetTitle, setAssetTitle] = useState("");
  const [assetDesc, setAssetDesc] = useState("");
  const [assetSubmitting, setAssetSubmitting] = useState(false);
  const [addingPresetTitle, setAddingPresetTitle] = useState<string | null>(
    null
  );
  const [addingAllPresets, setAddingAllPresets] = useState(false);

  const allowRevisions = project.allow_client_revisions !== false;
  const revisionLimit =
    typeof project.revision_limit === "number" ? project.revision_limit : 3;
  const usedRevisions = projectRevisions.filter(
    (r) => r.status !== "declined"
  ).length;
  const approvedAssets = projectAssets.filter(
    (a) => a.status === "approved"
  ).length;

  const handleSaveReply = async (rev: ClientRevision) => {
    const draft =
      replyDrafts[rev.id] !== undefined
        ? replyDrafts[rev.id]
        : (rev.admin_note ?? "");
    await updateRevision(rev.id, {
      admin_note: draft.trim() || null,
    });
    setSavedReplyId(rev.id);
    setTimeout(() => setSavedReplyId(null), 1600);
  };

  const handleConvert = async (revisionId: string) => {
    setConvertingId(revisionId);
    try {
      await convertRevisionToTask(revisionId);
    } finally {
      setConvertingId(null);
    }
  };

  const handleAddAsset = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!assetTitle.trim()) return;
    setAssetSubmitting(true);
    try {
      await createAssetRequest({
        project_id: project.id,
        title: assetTitle.trim(),
        description: assetDesc.trim() || undefined,
      });
      setAssetTitle("");
      setAssetDesc("");
      showToast("Materi ditambahkan ke checklist client");
    } finally {
      setAssetSubmitting(false);
    }
  };

  const isPresetAdded = (title: string) =>
    projectAssets.some(
      (a) => a.title.trim().toLowerCase() === title.trim().toLowerCase()
    );

  const unaddedPresets = ASSET_PRESETS.filter(
    (preset) => !isPresetAdded(preset.title)
  );

  const handleAddPreset = async (preset: {
    title: string;
    description: string;
  }) => {
    if (addingPresetTitle || addingAllPresets || isPresetAdded(preset.title)) {
      return;
    }
    setAddingPresetTitle(preset.title);
    try {
      await createAssetRequest({
        project_id: project.id,
        title: preset.title,
        description: preset.description,
      });
      showToast(`${preset.title} ditambahkan ke checklist`);
    } finally {
      setAddingPresetTitle(null);
    }
  };

  const handleAddAllPresets = async () => {
    if (addingAllPresets || unaddedPresets.length === 0) return;
    setAddingAllPresets(true);
    try {
      for (const preset of unaddedPresets) {
        await createAssetRequest({
          project_id: project.id,
          title: preset.title,
          description: preset.description,
        });
      }
      showToast(
        `${unaddedPresets.length} materi standar ditambahkan ke checklist`
      );
    } finally {
      setAddingAllPresets(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Kiri: Revisi & Feedback Client (6 cols) */}
      <div className="lg:col-span-6 space-y-4">
        <SurfaceCard className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                <MessageSquareText
                  className="w-4 h-4 text-[#0071E3] dark:text-[#0A84FF]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                Revisi & Feedback Client
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Pantau pengajuan revisi dari portal dan ubah langsung menjadi
                task di Kanban tim.
              </p>
            </div>

            <span
              className={cn(
                "px-2.5 py-1 rounded-md text-xs font-semibold tabular-nums self-start shrink-0",
                revisionLimit > 0 && usedRevisions >= revisionLimit
                  ? "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                  : "bg-black/[0.04] dark:bg-white/[0.08] text-zinc-800 dark:text-zinc-200"
              )}
            >
              {revisionLimit > 0
                ? `${usedRevisions} / ${revisionLimit} Kuota Terpakai`
                : `${usedRevisions} Revisi (Tanpa Batas)`}
            </span>
          </div>

          {/* Pengaturan Kuota & Izin Revisi */}
          <div className="p-3.5 rounded-lg bg-black/[0.025] dark:bg-white/[0.035] border border-black/5 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="flex items-center gap-2.5 text-xs font-medium text-zinc-800 dark:text-zinc-200">
              <input
                type="checkbox"
                checked={allowRevisions}
                onChange={(e) =>
                  void updateProject(project.id, {
                    allow_client_revisions: e.target.checked,
                  })
                }
                className="w-4 h-4 accent-[#0071E3]"
              />
              Izinkan client ajukan revisi dari portal
            </label>

            <div className="flex items-center gap-2 text-xs">
              <label
                htmlFor="hub-revision-limit"
                className="text-zinc-600 dark:text-zinc-400 whitespace-nowrap"
              >
                Kuota (0 = Tanpa Batas):
              </label>
              <input
                id="hub-revision-limit"
                type="number"
                min={0}
                max={99}
                value={revisionLimit}
                onChange={(e) =>
                  void updateProject(project.id, {
                    revision_limit: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-20 min-h-[34px] px-2.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-xs tabular-nums text-zinc-950 dark:text-zinc-50"
              />
            </div>
          </div>
        </SurfaceCard>

        {projectRevisions.length === 0 ? (
          <EmptyState
            title="Belum ada permintaan revisi dari client"
            description="Saat client menekan Ajukan Revisi di Client Portal, catatannya akan muncul otomatis di sini."
          />
        ) : (
          <div className="space-y-3">
            {projectRevisions.map((rev) => {
              const statusMeta = CLIENT_REVISION_STATUS_MAP[rev.status];
              const currentReply =
                replyDrafts[rev.id] !== undefined
                  ? replyDrafts[rev.id]
                  : (rev.admin_note ?? "");

              return (
                <SurfaceCard key={rev.id} className="p-4 sm:p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={cn(
                            "px-2.5 py-0.5 rounded-md text-[11px] font-medium",
                            statusMeta.badgeClass
                          )}
                        >
                          {statusMeta.label}
                        </span>
                        {rev.page_section && (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-black/[0.04] dark:bg-white/[0.07] text-zinc-700 dark:text-zinc-300">
                            {rev.page_section}
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                        {rev.title}
                      </h3>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {rev.submitted_by_name
                          ? `Diajukan oleh ${rev.submitted_by_name}`
                          : "Diajukan dari Portal Client"}{" "}
                        · {formatShortDate(rev.created_at)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <label htmlFor={`rev-stat-${rev.id}`} className="sr-only">
                        Status revisi {rev.title}
                      </label>
                      <CustomSelect
                        id={`rev-stat-${rev.id}`}
                        ariaLabel={`Status revisi ${rev.title}`}
                        value={rev.status}
                        onChange={(val) =>
                          void updateRevision(rev.id, {
                            status: val as ClientRevisionStatus,
                          })
                        }
                        align="right"
                        options={[
                          { value: "open", label: "Baru Masuk" },
                          { value: "in_progress", label: "Sedang Dikerjakan" },
                          { value: "resolved", label: "Selesai" },
                          { value: "declined", label: "Di Luar Scope" },
                        ]}
                        className="h-[34px] min-w-[148px]"
                      />

                      <motion.button
                        type="button"
                        aria-label={`Hapus revisi ${rev.title}`}
                        whileTap={TAP_TACTILE}
                        transition={SPRING_SNAPPY}
                        onClick={() => void deleteRevision(rev.id)}
                        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-zinc-500 hover:text-red-600 dark:hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </motion.button>
                    </div>
                  </div>

                  <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                    {rev.description}
                  </p>

                  {rev.reference_url && /^https?:\/\//i.test(rev.reference_url) && (
                    <a
                      href={rev.reference_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0071E3] hover:underline dark:text-[#0A84FF]"
                    >
                      Lihat Referensi / Screenshot
                      <ExternalLink className="w-3 h-3" strokeWidth={1.75} />
                    </a>
                  )}

                  {/* Balasan Admin ke Portal */}
                  <div className="pt-2 border-t border-black/5 dark:border-white/10 space-y-2">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={currentReply}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [rev.id]: e.target.value,
                          }))
                        }
                        placeholder="Tulis balasan / catatan progres untuk client (tampil di portal)..."
                        className="flex-1 min-h-[36px] px-3 rounded-lg bg-black/[0.025] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 text-xs text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
                      />
                      <SpringButton
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => void handleSaveReply(rev)}
                        className="min-h-[36px] shrink-0"
                      >
                        {savedReplyId === rev.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            Tersimpan
                          </>
                        ) : (
                          "Simpan Balasan"
                        )}
                      </SpringButton>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      {rev.task_id ? (
                        <button
                          type="button"
                          onClick={() => openTaskDetail(rev.task_id!)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" />
                          Sudah di Task Board (Buka Task)
                        </button>
                      ) : (
                        <SpringButton
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={convertingId === rev.id}
                          onClick={() => void handleConvert(rev.id)}
                          className="text-[#0071E3] dark:text-[#0A84FF]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          {convertingId === rev.id
                            ? "Membuat Task..."
                            : "Jadikan Task Board"}
                        </SpringButton>
                      )}
                    </div>
                  </div>
                </SurfaceCard>
              );
            })}
          </div>
        )}
      </div>

      {/* Kanan: Checklist Kebutuhan Materi Client (6 cols) */}
      <div className="lg:col-span-6 space-y-4">
        <SurfaceCard className="p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#0071E3]/10 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF] flex items-center justify-center shrink-0">
                <ListChecks
                  className="w-4 h-4"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </div>
              <div className="space-y-1 min-w-0">
                <h2 className="text-base sm:text-lg font-semibold text-zinc-950 dark:text-zinc-50 leading-snug">
                  Checklist Materi Client
                </h2>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  Agar client tahu materi apa saja yang perlu dikirim via portal.
                </p>
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-lg text-xs font-semibold tabular-nums bg-[#0071E3]/10 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF] border border-[#0071E3]/15 dark:border-[#0A84FF]/20 shrink-0">
              {approvedAssets}/{projectAssets.length} Diterima
            </span>
          </div>

          {/* Preset Materi Standar */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Materi Standar
              </p>
              {unaddedPresets.length > 0 && (
                <button
                  type="button"
                  disabled={addingAllPresets || addingPresetTitle !== null}
                  onClick={() => void handleAddAllPresets()}
                  className="text-xs font-semibold text-[#0071E3] dark:text-[#0A84FF] hover:underline disabled:opacity-50"
                >
                  {addingAllPresets ? "Menambahkan..." : "Tambah Semua"}
                </button>
              )}
            </div>
            <div className="space-y-2">
              {ASSET_PRESETS.map((preset) => {
                const isAdded = isPresetAdded(preset.title);
                const isAddingThis = addingPresetTitle === preset.title;
                return (
                  <button
                    key={preset.title}
                    type="button"
                    disabled={isAdded || isAddingThis || addingAllPresets}
                    onClick={() => void handleAddPreset(preset)}
                    className={cn(
                      "min-h-[56px] w-full px-4 py-3 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]/40",
                      isAdded
                        ? "bg-black/[0.02] dark:bg-white/[0.02] border-black/5 dark:border-white/5 cursor-default"
                        : "bg-black/[0.02] hover:bg-[#0071E3]/[0.05] dark:bg-white/[0.03] dark:hover:bg-[#0A84FF]/[0.08] border-black/10 hover:border-[#0071E3]/30 dark:border-white/10 dark:hover:border-[#0A84FF]/35 group cursor-pointer"
                    )}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-zinc-950 dark:text-zinc-50 truncate">
                        {preset.title}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                        {preset.description}
                      </p>
                    </div>

                    {isAdded ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[#0071E3]/10 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF] shrink-0">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        Ditambahkan
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#0071E3]/10 text-[#0071E3] group-hover:bg-[#0071E3] group-hover:text-white dark:bg-[#0A84FF]/15 dark:text-[#0A84FF] dark:group-hover:bg-[#0A84FF] dark:group-hover:text-white transition-colors shrink-0">
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        {isAddingThis ? "Menambahkan..." : "Tambah"}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Form Materi Kustom */}
          <form
            onSubmit={handleAddAsset}
            className="pt-5 border-t border-black/5 dark:border-white/10 space-y-3.5"
          >
            <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Tambah Materi Kustom
            </p>
            <div className="space-y-1.5">
              <label
                htmlFor="asset-title-input"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Nama Materi
              </label>
              <input
                id="asset-title-input"
                type="text"
                required
                value={assetTitle}
                onChange={(e) => setAssetTitle(e.target.value)}
                placeholder="Nama materi yang dibutuhkan dari client..."
                className="w-full min-h-[44px] px-3.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/30 focus:border-[#0071E3]"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="asset-desc-input"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Keterangan Format / Isi (Opsional)
              </label>
              <input
                id="asset-desc-input"
                type="text"
                value={assetDesc}
                onChange={(e) => setAssetDesc(e.target.value)}
                placeholder="Contoh: Format SVG/PNG transparan atau link Google Drive"
                className="w-full min-h-[44px] px-3.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/30 focus:border-[#0071E3]"
              />
            </div>
            <SpringButton
              type="submit"
              variant="primary"
              disabled={assetSubmitting}
              className="w-full min-h-[44px]"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Tambah ke Checklist Client
            </SpringButton>
          </form>
        </SurfaceCard>

        {projectAssets.length === 0 ? (
          <EmptyState
            title="Checklist materi masih kosong"
            description="Klik tombol preset di atas atau tulis daftar materi yang Anda butuhkan dari client."
          />
        ) : (
          <div className="space-y-2.5">
            {projectAssets.map((asset) => {
              const meta = CLIENT_ASSET_STATUS_MAP[asset.status];
              return (
                <SurfaceCard key={asset.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <span
                        className={cn(
                          "inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold",
                          meta.badgeClass
                        )}
                      >
                        {meta.label}
                      </span>
                      <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                        {asset.title}
                      </h3>
                      {asset.description && (
                        <p className="text-xs text-zinc-600 dark:text-zinc-400">
                          {asset.description}
                        </p>
                      )}
                    </div>

                    <motion.button
                      type="button"
                      aria-label={`Hapus item ${asset.title}`}
                      whileTap={TAP_TACTILE}
                      transition={SPRING_SNAPPY}
                      onClick={() => void deleteAssetRequest(asset.id)}
                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-zinc-500 hover:text-red-600 dark:hover:text-red-400 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </motion.button>
                  </div>

                  {(asset.client_link || asset.client_notes) && (
                    <div className="p-2.5 rounded-lg bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/60 dark:border-blue-900/50 space-y-1 text-xs">
                      <p className="text-[11px] font-semibold text-blue-800 dark:text-blue-300">
                        Kiriman dari Client:
                      </p>
                      {asset.client_notes && (
                        <p className="text-zinc-800 dark:text-zinc-200 whitespace-pre-line">
                          {asset.client_notes}
                        </p>
                      )}
                      {asset.client_link &&
                        /^https?:\/\//i.test(asset.client_link) && (
                          <a
                            href={asset.client_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-[#0071E3] hover:underline dark:text-[#0A84FF]"
                          >
                            Buka Tautan Materi
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                    </div>
                  )}

                  <div className="flex items-center gap-2 flex-wrap pt-1">
                    {asset.status !== "approved" && (
                      <SpringButton
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          void updateAssetRequest(asset.id, {
                            status: "approved",
                          })
                        }
                        className="text-[#0071E3] dark:text-[#0A84FF]"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Tandai Diterima
                      </SpringButton>
                    )}
                    {asset.status !== "waiting_client" && (
                      <SpringButton
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          void updateAssetRequest(asset.id, {
                            status: "waiting_client",
                          })
                        }
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Minta Ulang
                      </SpringButton>
                    )}
                  </div>
                </SurfaceCard>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
