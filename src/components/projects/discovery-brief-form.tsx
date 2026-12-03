"use client";

import React, { useState } from "react";
import {
  Check,
  Compass,
  Globe,
  Layers,
  Palette,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import { CustomSelect } from "@/components/ui/custom-select";
import { SpringButton } from "@/components/ui/motion-primitives";
import {
  createEmptyDiscoveryBrief,
  DISCOVERY_COLOR_ROLE_MAP,
  DISCOVERY_FEATURE_PRESETS,
  DISCOVERY_GOAL_PRESETS,
  DISCOVERY_PAGE_PRESETS,
  DISCOVERY_PALETTE_PRESETS,
  DISCOVERY_STYLE_PRESETS,
  DISCOVERY_TONE_PRESETS,
  isDiscoveryBriefFilled,
  normalizeHexColor,
  sanitizeDiscoveryBrief,
} from "@/lib/discovery-presets";
import type {
  DiscoveryColorRole,
  DiscoveryColorSwatch,
  DiscoveryReferenceSite,
  ProjectDiscoveryBrief,
} from "@/types/zevora";
import { cn } from "@/lib/utils";

interface DiscoveryBriefFormProps {
  mode: "client" | "admin";
  initialBrief: ProjectDiscoveryBrief | null;
  defaultSubmitterName?: string;
  onSubmit: (brief: ProjectDiscoveryBrief) => Promise<void>;
  onCancel?: () => void;
  submitLabel?: string;
}

export function DiscoveryBriefForm({
  mode,
  initialBrief,
  defaultSubmitterName = "",
  onSubmit,
  onCancel,
  submitLabel,
}: DiscoveryBriefFormProps) {
  const isAdmin = mode === "admin";
  const base = initialBrief
    ? {
        ...createEmptyDiscoveryBrief(),
        ...initialBrief,
        color_palette:
          initialBrief.color_palette?.length > 0
            ? initialBrief.color_palette
            : [],
      }
    : createEmptyDiscoveryBrief();

  const [submittedByName, setSubmittedByName] = useState(
    base.submitted_by_name || defaultSubmitterName
  );
  const [businessOverview, setBusinessOverview] = useState(
    base.business_overview
  );
  const [targetAudience, setTargetAudience] = useState(base.target_audience);
  const [keyUsp, setKeyUsp] = useState(base.key_usp);
  const [websiteGoals, setWebsiteGoals] = useState<string[]>(
    base.website_goals
  );
  const [customGoal, setCustomGoal] = useState("");

  const [designStyles, setDesignStyles] = useState<string[]>(
    base.design_styles
  );
  const [customStyle, setCustomStyle] = useState("");
  const [brandTone, setBrandTone] = useState(base.brand_tone);
  const [colorPalette, setColorPalette] = useState<DiscoveryColorSwatch[]>(
    base.color_palette
  );
  const [typographyPreference, setTypographyPreference] = useState(
    base.typography_preference
  );

  const [pagesSitemap, setPagesSitemap] = useState<string[]>(
    base.pages_sitemap
  );
  const [customPage, setCustomPage] = useState("");
  const [mustHaveFeatures, setMustHaveFeatures] = useState<string[]>(
    base.must_have_features
  );
  const [customFeature, setCustomFeature] = useState("");

  const [referenceSites, setReferenceSites] = useState<
    DiscoveryReferenceSite[]
  >(base.reference_sites);
  const [moodboardUrl, setMoodboardUrl] = useState(base.moodboard_url || "");
  const [competitors, setCompetitors] = useState(base.competitors);
  const [avoidNotes, setAvoidNotes] = useState(base.avoid_notes);
  const [additionalNotes, setAdditionalNotes] = useState(base.additional_notes);
  const [teamDirectionNotes, setTeamDirectionNotes] = useState(
    base.team_direction_notes || ""
  );

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const cardSurface = isAdmin
    ? "p-4 rounded-xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/10 dark:border-white/10 space-y-3.5"
    : "p-4 rounded-xl bg-black/[0.02] border border-black/10 space-y-3.5";

  const headingCls = isAdmin
    ? "text-sm font-semibold text-zinc-950 dark:text-zinc-50 flex items-center gap-2"
    : "text-sm font-semibold text-zinc-950 flex items-center gap-2";

  const labelTextCls = isAdmin
    ? "text-xs font-medium text-zinc-700 dark:text-zinc-300"
    : "text-xs font-medium text-zinc-700";

  const mutedTextCls = isAdmin
    ? "text-[11px] text-zinc-500 dark:text-zinc-400"
    : "text-[11px] text-zinc-500";

  const inputCls = isAdmin
    ? "w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-xs text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/30"
    : "w-full px-3 py-2 rounded-lg bg-white border border-black/10 text-xs text-zinc-950 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/30";

  const chipActiveCls = isAdmin
    ? "bg-[#0071E3] border-[#0071E3] text-white"
    : "bg-[#0071E3] border-[#0071E3] text-white";

  const chipInactiveCls = isAdmin
    ? "bg-white dark:bg-zinc-900 border-black/10 dark:border-white/10 text-zinc-700 dark:text-zinc-300 hover:bg-black/[0.04]"
    : "bg-white border-black/10 text-zinc-700 hover:bg-black/[0.04]";

  const secondaryBtnCls = isAdmin
    ? "bg-black/[0.06] dark:bg-white/[0.1] text-zinc-800 dark:text-zinc-100 hover:bg-black/[0.1] dark:hover:bg-white/[0.14]"
    : "bg-black/[0.06] text-zinc-800 hover:bg-black/[0.1]";

  const toggleChip = (
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    value: string
  ) => {
    setList((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]
    );
  };

  const addCustomChip = (
    raw: string,
    clear: () => void,
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    const clean = raw.trim();
    if (!clean) return;
    if (!list.some((item) => item.toLowerCase() === clean.toLowerCase())) {
      setList((prev) => [...prev, clean]);
    }
    clear();
  };

  const applyPalettePreset = (
    presetSwatches: { name: string; hex: string; role: DiscoveryColorRole }[]
  ) => {
    const stamp = Date.now().toString(36);
    setColorPalette(
      presetSwatches.map((sw, idx) => ({
        id: `sw-${stamp}-${idx}`,
        name: sw.name,
        hex: normalizeHexColor(sw.hex),
        role: sw.role,
      }))
    );
  };

  const addColorSwatch = () => {
    if (colorPalette.length >= 8) return;
    setColorPalette((prev) => [
      ...prev,
      {
        id: `sw-${Date.now().toString(36)}-${prev.length}`,
        name: `Warna ${prev.length + 1}`,
        hex: "#0071E3",
        role: prev.length === 0 ? "primary" : "accent",
      },
    ]);
  };

  const updateColorSwatch = (
    id: string,
    patch: Partial<DiscoveryColorSwatch>
  ) => {
    setColorPalette((prev) =>
      prev.map((sw) => (sw.id === id ? { ...sw, ...patch } : sw))
    );
  };

  const removeColorSwatch = (id: string) => {
    setColorPalette((prev) => prev.filter((sw) => sw.id !== id));
  };

  const addReferenceSite = () => {
    if (referenceSites.length >= 8) return;
    setReferenceSites((prev) => [
      ...prev,
      {
        id: `ref-${Date.now().toString(36)}-${prev.length}`,
        url: "",
        note: "",
      },
    ]);
  };

  const updateReferenceSite = (
    id: string,
    patch: Partial<DiscoveryReferenceSite>
  ) => {
    setReferenceSites((prev) =>
      prev.map((ref) => (ref.id === id ? { ...ref, ...patch } : ref))
    );
  };

  const removeReferenceSite = (id: string) => {
    setReferenceSites((prev) => prev.filter((ref) => ref.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const nowIso = new Date().toISOString();
    const draftPayload = {
      status: isAdmin
        ? initialBrief?.status || "submitted"
        : ("submitted" as const),
      business_overview: businessOverview,
      target_audience: targetAudience,
      website_goals: websiteGoals,
      key_usp: keyUsp,
      design_styles: designStyles,
      brand_tone: brandTone,
      color_palette: colorPalette.map((sw) => ({
        ...sw,
        hex: normalizeHexColor(sw.hex),
      })),
      typography_preference: typographyPreference,
      pages_sitemap: pagesSitemap,
      must_have_features: mustHaveFeatures,
      reference_sites: referenceSites.filter((r) => r.url.trim().length > 0),
      competitors,
      moodboard_url: moodboardUrl || null,
      avoid_notes: avoidNotes,
      additional_notes: additionalNotes,
      submitted_by_name: submittedByName.trim() || defaultSubmitterName || null,
      submitted_at: initialBrief?.submitted_at || nowIso,
      updated_at: nowIso,
      ...(isAdmin ? { team_direction_notes: teamDirectionNotes } : {}),
    };

    const sanitized = sanitizeDiscoveryBrief(draftPayload, {
      includeTeamNotes: isAdmin,
    });

    if (!sanitized || !isDiscoveryBriefFilled(sanitized)) {
      setFormError(
        "Isi minimal salah satu informasi konsep (gambaran bisnis, tujuan, gaya visual, warna, atau struktur halaman)."
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(sanitized);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan konsep discovery."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {formError && (
        <div
          className={cn(
            "px-3.5 py-2.5 rounded-lg border text-xs font-medium",
            isAdmin
              ? "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300"
              : "bg-rose-50 border-rose-200 text-rose-700"
          )}
        >
          {formError}
        </div>
      )}

      {/* 1. Overview & Tujuan Website */}
      <div className={cardSurface}>
        <h3 className={headingCls}>
          <Compass className="w-4 h-4 text-[#0071E3]" strokeWidth={1.75} />
          1. Overview Bisnis & Tujuan Website
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className={labelTextCls}>Nama Pengisi / PIC</span>
            <input
              type="text"
              value={submittedByName}
              onChange={(e) => setSubmittedByName(e.target.value)}
              placeholder="Nama Anda / PIC Proyek"
              className={inputCls}
            />
          </label>
          <label className="block space-y-1">
            <span className={labelTextCls}>Target Audiens / Calon Pembeli</span>
            <input
              type="text"
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              placeholder="Misal: Pemilik bisnis UMKM, usia 25-45 th"
              className={inputCls}
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className={labelTextCls}>
            Kita Mau Buat Website Seperti Apa? (Gambaran & Arah Bisnis)
          </span>
          <textarea
            rows={3}
            value={businessOverview}
            onChange={(e) => setBusinessOverview(e.target.value)}
            placeholder="Ceritakan produk/jasa Anda dan kesan utama yang ingin dirasakan pengunjung saat membuka website..."
            className={inputCls}
          />
        </label>

        <label className="block space-y-1">
          <span className={labelTextCls}>
            Nilai Jual Utama / Keunggulan Produk (USP)
          </span>
          <input
            type="text"
            value={keyUsp}
            onChange={(e) => setKeyUsp(e.target.value)}
            placeholder="Misal: Garansi 100%, pengerjaan ekspres 3 hari, harga transparan"
            className={inputCls}
          />
        </label>

        <div className="space-y-2">
          <span className={labelTextCls}>Tujuan Utama Website</span>
          <div className="flex flex-wrap gap-1.5">
            {Array.from(new Set([...DISCOVERY_GOAL_PRESETS, ...websiteGoals])).map(
              (goal) => {
                const active = websiteGoals.includes(goal);
                return (
                  <button
                    key={goal}
                    type="button"
                    onClick={() =>
                      toggleChip(websiteGoals, setWebsiteGoals, goal)
                    }
                    className={cn(
                      "px-2.5 py-1 rounded-md text-xs font-medium border transition-colors",
                      active ? chipActiveCls : chipInactiveCls
                    )}
                  >
                    {goal}
                  </button>
                );
              }
            )}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={customGoal}
              onChange={(e) => setCustomGoal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustomChip(
                    customGoal,
                    () => setCustomGoal(""),
                    websiteGoals,
                    setWebsiteGoals
                  );
                }
              }}
              placeholder="Tambah tujuan lain..."
              className={inputCls}
            />
            <button
              type="button"
              onClick={() =>
                addCustomChip(
                  customGoal,
                  () => setCustomGoal(""),
                  websiteGoals,
                  setWebsiteGoals
                )
              }
              className={cn(
                "px-3 py-2 rounded-lg text-xs font-medium shrink-0 inline-flex items-center gap-1",
                secondaryBtnCls
              )}
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
              Tambah
            </button>
          </div>
        </div>
      </div>

      {/* 2. Arahan Visual, Color Palette & Tipografi */}
      <div className={cardSurface}>
        <h3 className={headingCls}>
          <Palette className="w-4 h-4 text-[#0071E3]" strokeWidth={1.75} />
          2. Arahan Desain, Color Palette & Tipografi
        </h3>

        <div className="space-y-2">
          <span className={labelTextCls}>Gaya Desain yang Diinginkan</span>
          <div className="flex flex-wrap gap-1.5">
            {Array.from(new Set([...DISCOVERY_STYLE_PRESETS, ...designStyles])).map(
              (style) => {
                const active = designStyles.includes(style);
                return (
                  <button
                    key={style}
                    type="button"
                    onClick={() =>
                      toggleChip(designStyles, setDesignStyles, style)
                    }
                    className={cn(
                      "px-2.5 py-1 rounded-md text-xs font-medium border transition-colors",
                      active ? chipActiveCls : chipInactiveCls
                    )}
                  >
                    {style}
                  </button>
                );
              }
            )}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={customStyle}
              onChange={(e) => setCustomStyle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustomChip(
                    customStyle,
                    () => setCustomStyle(""),
                    designStyles,
                    setDesignStyles
                  );
                }
              }}
              placeholder="Gaya visual khusus lainnya..."
              className={inputCls}
            />
            <button
              type="button"
              onClick={() =>
                addCustomChip(
                  customStyle,
                  () => setCustomStyle(""),
                  designStyles,
                  setDesignStyles
                )
              }
              className={cn(
                "px-3 py-2 rounded-lg text-xs font-medium shrink-0 inline-flex items-center gap-1",
                secondaryBtnCls
              )}
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
              Tambah
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <span className={labelTextCls}>Tone Komunikasi / Copywriting</span>
            <CustomSelect
              ariaLabel="Tone Komunikasi / Copywriting"
              forceLight={!isAdmin}
              value={
                DISCOVERY_TONE_PRESETS.includes(brandTone)
                  ? brandTone
                  : brandTone
                    ? "__custom__"
                    : ""
              }
              onChange={(v) => {
                if (v !== "__custom__") setBrandTone(v);
              }}
              options={[
                { value: "", label: "Pilih tone brand..." },
                ...DISCOVERY_TONE_PRESETS.map((tone) => ({
                  value: tone,
                  label: tone,
                })),
                ...(brandTone && !DISCOVERY_TONE_PRESETS.includes(brandTone)
                  ? [{ value: "__custom__", label: brandTone }]
                  : []),
              ]}
              className="w-full h-[34px]"
            />
          </div>

          <label className="block space-y-1.5">
            <span className={labelTextCls}>Preferensi Font / Tipografi</span>
            <input
              type="text"
              value={typographyPreference}
              onChange={(e) => setTypographyPreference(e.target.value)}
              placeholder="Misal: Sans-serif modern (Plus Jakarta / Inter)"
              className={inputCls}
            />
          </label>
        </div>

        {/* Color Palette Builder */}
        <div className="space-y-2.5 pt-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className={labelTextCls}>Color Palette Brand / Website</span>
              <p className={mutedTextCls}>
                Pilih preset cepat di bawah atau atur warna hex satu per satu.
              </p>
            </div>
            {colorPalette.length < 8 && (
              <button
                type="button"
                onClick={addColorSwatch}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#0071E3]/10 text-[#0071E3] hover:bg-[#0071E3]/15 inline-flex items-center gap-1 self-start"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                Tambah Warna
              </button>
            )}
          </div>

          {/* Preset Palettes */}
          <div className="flex flex-wrap gap-1.5">
            {DISCOVERY_PALETTE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPalettePreset(preset.swatches)}
                className={cn(
                  "px-2.5 py-1.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-2 transition-colors",
                  isAdmin
                    ? "bg-white dark:bg-zinc-900 border-black/10 dark:border-white/10 text-zinc-700 dark:text-zinc-200 hover:border-[#0071E3]/40"
                    : "bg-white border-black/10 text-zinc-700 hover:border-[#0071E3]/40"
                )}
              >
                <span className="inline-flex items-center -space-x-1">
                  {preset.swatches.map((s, idx) => (
                    <span
                      key={idx}
                      className="w-3 h-3 rounded-full border border-black/15"
                      style={{ backgroundColor: s.hex }}
                    />
                  ))}
                </span>
                {preset.label}
              </button>
            ))}
          </div>

          {colorPalette.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {colorPalette.map((swatch) => (
                <div
                  key={swatch.id}
                  className={cn(
                    "p-2.5 rounded-lg border flex items-center gap-2.5",
                    isAdmin
                      ? "bg-white dark:bg-zinc-900 border-black/10 dark:border-white/10"
                      : "bg-white border-black/10"
                  )}
                >
                  <label className="relative shrink-0 cursor-pointer">
                    <input
                      type="color"
                      aria-label={`Pilih warna ${swatch.name}`}
                      value={normalizeHexColor(swatch.hex)}
                      onChange={(e) =>
                        updateColorSwatch(swatch.id, {
                          hex: e.target.value.toUpperCase(),
                        })
                      }
                      className="w-9 h-9 rounded-lg border border-black/15 cursor-pointer bg-transparent p-0"
                    />
                  </label>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={swatch.name}
                        onChange={(e) =>
                          updateColorSwatch(swatch.id, { name: e.target.value })
                        }
                        placeholder="Nama warna"
                        className={cn(inputCls, "py-1 px-2 text-[11px]")}
                      />
                      <CustomSelect
                        ariaLabel={`Peran warna ${swatch.name}`}
                        forceLight={!isAdmin}
                        value={swatch.role}
                        onChange={(val) =>
                          updateColorSwatch(swatch.id, {
                            role: val as DiscoveryColorRole,
                          })
                        }
                        align="right"
                        options={Object.entries(DISCOVERY_COLOR_ROLE_MAP).map(
                          ([key, meta]) => ({
                            value: key,
                            label: meta.label,
                          })
                        )}
                        className="h-[28px] w-28 shrink-0 text-[11px] px-2"
                      />
                    </div>
                    <input
                      type="text"
                      value={swatch.hex}
                      onChange={(e) =>
                        updateColorSwatch(swatch.id, {
                          hex: e.target.value.toUpperCase(),
                        })
                      }
                      onBlur={(e) =>
                        updateColorSwatch(swatch.id, {
                          hex: normalizeHexColor(e.target.value),
                        })
                      }
                      placeholder="#0071E3"
                      className={cn(
                        inputCls,
                        "py-1 px-2 font-mono text-[11px] uppercase"
                      )}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeColorSwatch(swatch.id)}
                    aria-label={`Hapus warna ${swatch.name}`}
                    className="p-1.5 rounded-md text-zinc-400 hover:text-rose-600 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 3. Struktur Halaman & Fitur Wajib */}
      <div className={cardSurface}>
        <h3 className={headingCls}>
          <Layers className="w-4 h-4 text-[#0071E3]" strokeWidth={1.75} />
          3. Struktur Halaman (Sitemap) & Fitur Wajib
        </h3>

        <div className="space-y-2">
          <span className={labelTextCls}>Halaman yang Dibutuhkan</span>
          <div className="flex flex-wrap gap-1.5">
            {Array.from(
              new Set([...DISCOVERY_PAGE_PRESETS, ...pagesSitemap])
            ).map((page) => {
              const active = pagesSitemap.includes(page);
              return (
                <button
                  key={page}
                  type="button"
                  onClick={() =>
                    toggleChip(pagesSitemap, setPagesSitemap, page)
                  }
                  className={cn(
                    "px-2.5 py-1 rounded-md text-xs font-medium border transition-colors",
                    active ? chipActiveCls : chipInactiveCls
                  )}
                >
                  {page}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={customPage}
              onChange={(e) => setCustomPage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustomChip(
                    customPage,
                    () => setCustomPage(""),
                    pagesSitemap,
                    setPagesSitemap
                  );
                }
              }}
              placeholder="Tambah halaman khusus (misal: Katalog Custom, Karir)..."
              className={inputCls}
            />
            <button
              type="button"
              onClick={() =>
                addCustomChip(
                  customPage,
                  () => setCustomPage(""),
                  pagesSitemap,
                  setPagesSitemap
                )
              }
              className={cn(
                "px-3 py-2 rounded-lg text-xs font-medium shrink-0 inline-flex items-center gap-1",
                secondaryBtnCls
              )}
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
              Tambah
            </button>
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <span className={labelTextCls}>Fitur / Integrasi Wajib</span>
          <div className="flex flex-wrap gap-1.5">
            {Array.from(
              new Set([...DISCOVERY_FEATURE_PRESETS, ...mustHaveFeatures])
            ).map((feat) => {
              const active = mustHaveFeatures.includes(feat);
              return (
                <button
                  key={feat}
                  type="button"
                  onClick={() =>
                    toggleChip(mustHaveFeatures, setMustHaveFeatures, feat)
                  }
                  className={cn(
                    "px-2.5 py-1 rounded-md text-xs font-medium border transition-colors",
                    active ? chipActiveCls : chipInactiveCls
                  )}
                >
                  {feat}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={customFeature}
              onChange={(e) => setCustomFeature(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustomChip(
                    customFeature,
                    () => setCustomFeature(""),
                    mustHaveFeatures,
                    setMustHaveFeatures
                  );
                }
              }}
              placeholder="Tambah fitur khusus lainnya..."
              className={inputCls}
            />
            <button
              type="button"
              onClick={() =>
                addCustomChip(
                  customFeature,
                  () => setCustomFeature(""),
                  mustHaveFeatures,
                  setMustHaveFeatures
                )
              }
              className={cn(
                "px-3 py-2 rounded-lg text-xs font-medium shrink-0 inline-flex items-center gap-1",
                secondaryBtnCls
              )}
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
              Tambah
            </button>
          </div>
        </div>
      </div>

      {/* 4. Referensi Website, Kompetitor & Catatan */}
      <div className={cardSurface}>
        <div className="flex items-center justify-between gap-2">
          <h3 className={headingCls}>
            <Globe className="w-4 h-4 text-[#0071E3]" strokeWidth={1.75} />
            4. Referensi Website & Catatan Tambahan
          </h3>
          {referenceSites.length < 8 && (
            <button
              type="button"
              onClick={addReferenceSite}
              className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#0071E3]/10 text-[#0071E3] hover:bg-[#0071E3]/15 inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
              Tambah Referensi
            </button>
          )}
        </div>

        {referenceSites.length === 0 ? (
          <p className={mutedTextCls}>
            Tambahkan tautan website yang Anda sukai tampilannya (opsional).
          </p>
        ) : (
          <div className="space-y-2">
            {referenceSites.map((ref) => (
              <div
                key={ref.id}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
              >
                <input
                  type="url"
                  value={ref.url}
                  onChange={(e) =>
                    updateReferenceSite(ref.id, { url: e.target.value })
                  }
                  placeholder="https://contoh-referensi.com"
                  className={cn(inputCls, "sm:col-span-5")}
                />
                <input
                  type="text"
                  value={ref.note}
                  onChange={(e) =>
                    updateReferenceSite(ref.id, { note: e.target.value })
                  }
                  placeholder="Suka bagian apanya? (layout, warna, animasi...)"
                  className={cn(inputCls, "sm:col-span-6")}
                />
                <button
                  type="button"
                  onClick={() => removeReferenceSite(ref.id)}
                  aria-label="Hapus referensi"
                  className="sm:col-span-1 p-2 rounded-lg text-zinc-400 hover:text-rose-600 justify-self-end"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className={labelTextCls}>
              Tautan Moodboard / Brand Kit (Figma, Canva, Pinterest, Drive)
            </span>
            <input
              type="url"
              value={moodboardUrl}
              onChange={(e) => setMoodboardUrl(e.target.value)}
              placeholder="https://..."
              className={inputCls}
            />
          </label>
          <label className="block space-y-1">
            <span className={labelTextCls}>Kompetitor Utama</span>
            <input
              type="text"
              value={competitors}
              onChange={(e) => setCompetitors(e.target.value)}
              placeholder="Sebutkan nama/web kompetitor agar tampil lebih unggul"
              className={inputCls}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className={labelTextCls}>
              Hal yang Dihindari / Tidak Disukai
            </span>
            <textarea
              rows={2}
              value={avoidNotes}
              onChange={(e) => setAvoidNotes(e.target.value)}
              placeholder="Misal: Jangan terlalu gelap, hindari popup mengganggu..."
              className={inputCls}
            />
          </label>
          <label className="block space-y-1">
            <span className={labelTextCls}>Catatan Tambahan</span>
            <textarea
              rows={2}
              value={additionalNotes}
              onChange={(e) => setAdditionalNotes(e.target.value)}
              placeholder="Deadline event launch atau permintaan khusus lainnya..."
              className={inputCls}
            />
          </label>
        </div>
      </div>

      {isAdmin && (
        <div className={cardSurface}>
          <h3 className={headingCls}>
            <Sparkles className="w-4 h-4 text-[#0071E3]" strokeWidth={1.75} />
            Arahan Internal Tim Zevora (Tersembunyi dari Client)
          </h3>
          <textarea
            rows={2}
            value={teamDirectionNotes}
            onChange={(e) => setTeamDirectionNotes(e.target.value)}
            placeholder="Catat arahan arsitektur UI, referensi komponen internal, atau fokus konversi tim..."
            className={inputCls}
          />
        </div>
      )}

      <div className="flex items-center justify-end gap-2 pt-1">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className={cn(
              "px-3.5 py-2 rounded-lg text-xs font-medium",
              secondaryBtnCls
            )}
          >
            Batal
          </button>
        )}
        <SpringButton type="submit" disabled={submitting}>
          {isAdmin ? (
            <Check className="w-4 h-4" strokeWidth={1.75} />
          ) : (
            <Send className="w-4 h-4" strokeWidth={1.75} />
          )}
          {submitting
            ? "Menyimpan..."
            : submitLabel ||
              (isAdmin
                ? "Simpan Konsep & Discovery"
                : "Kirim Konsep ke Tim Zevora")}
        </SpringButton>
      </div>
    </form>
  );
}
