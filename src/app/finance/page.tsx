"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Plus, Trash2 } from "lucide-react";
import { useWorkspace } from "@/context/workspace-context";
import { AdaptiveSheet } from "@/components/ui/adaptive-sheet";
import {
  SegmentedControl,
  SpringButton,
  SurfaceCard,
} from "@/components/ui/motion-primitives";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/ui/state-views";
import { SPRING_SNAPPY, TAP_TACTILE } from "@/lib/motion";
import {
  ACCENT_DOT_MAP,
  PAYMENT_STATUS_MAP,
  type PaymentStatus,
} from "@/types/zevora";
import { cn, formatCurrency, formatShortDate } from "@/lib/utils";

export default function FinancePage() {
  const {
    isLoading,
    error,
    retryLoad,
    projects,
    payments,
    createPayment,
    updatePayment,
    deletePayment,
    openCreateProject,
  } = useWorkspace();

  const [statusFilter, setStatusFilter] = useState<"all" | PaymentStatus>("all");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [modalOpen, setModalOpen] = useState(false);

  // Form tambah termin
  const [formProjectId, setFormProjectId] = useState("");
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<PaymentStatus>("unpaid");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (projectFilter !== "all" && p.project_id !== projectFilter)
        return false;
      return true;
    });
  }, [payments, statusFilter, projectFilter]);

  const summary = useMemo(() => {
    const total = payments.reduce((sum, p) => sum + p.amount, 0);
    const paid = payments
      .filter((p) => p.status === "paid")
      .reduce((sum, p) => sum + p.amount, 0);
    const invoiced = payments
      .filter((p) => p.status === "invoiced")
      .reduce((sum, p) => sum + p.amount, 0);
    const unpaid = payments
      .filter((p) => p.status === "unpaid")
      .reduce((sum, p) => sum + p.amount, 0);
    return { total, paid, invoiced, unpaid };
  }, [payments]);

  const openModal = () => {
    setFormError(null);
    setFormProjectId(projects[0]?.id || "");
    setLabel("");
    setAmount("");
    setStatus("unpaid");
    setDueDate("");
    setNotes("");
    setModalOpen(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!formProjectId) {
      setFormError("Pilih proyek client terlebih dahulu.");
      return;
    }
    if (!label.trim()) {
      setFormError("Nama termin wajib diisi.");
      return;
    }
    const numericAmount = Number(amount.replace(/[^0-9.]/g, "")) || 0;
    await createPayment({
      project_id: formProjectId,
      label: label.trim(),
      amount: numericAmount,
      currency: "IDR",
      status,
      due_date: dueDate || null,
      notes: notes.trim() || undefined,
    });
    setModalOpen(false);
  };

  if (isLoading) {
    return <LoadingState label="Menghitung ringkasan termin dan kas..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={retryLoad} />;
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-zinc-950 dark:text-white">
          Finance & Termin
        </h1>

        <SpringButton variant="primary" onClick={openModal}>
          <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          Tambah Termin
        </SpringButton>
      </section>

      {/* Ringkasan Arus Kas Nyata */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        <SurfaceCard className="h-full p-5 flex flex-col justify-between gap-1">
          <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
            Total Termin
          </p>
          <p className="text-xl font-bold tabular-nums tracking-[-0.02em] text-zinc-950 dark:text-white">
            {formatCurrency(summary.total)}
          </p>
        </SurfaceCard>

        <SurfaceCard className="h-full p-5 flex flex-col justify-between gap-1">
          <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
            Sudah Lunas
          </p>
          <p className="text-xl font-bold tabular-nums tracking-[-0.02em] text-emerald-700 dark:text-emerald-400">
            {formatCurrency(summary.paid)}
          </p>
        </SurfaceCard>

        <SurfaceCard className="h-full p-5 flex flex-col justify-between gap-1">
          <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
            Menunggu Transfer
          </p>
          <p className="text-xl font-bold tabular-nums tracking-[-0.02em] text-amber-700 dark:text-amber-400">
            {formatCurrency(summary.invoiced)}
          </p>
        </SurfaceCard>

        <SurfaceCard className="h-full p-5 flex flex-col justify-between gap-1">
          <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
            Belum Ditagih
          </p>
          <p className="text-xl font-bold tabular-nums tracking-[-0.02em] text-zinc-950 dark:text-white">
            {formatCurrency(summary.unpaid)}
          </p>
        </SurfaceCard>
      </section>

      {/* Filter Bar */}
      <SurfaceCard className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <SegmentedControl
          layoutId="finance-status-tabs"
          ariaLabel="Filter status pembayaran"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: "all", label: "Semua", count: payments.length },
            {
              value: "unpaid",
              label: "Belum Ditagih",
              count: payments.filter((p) => p.status === "unpaid").length,
            },
            {
              value: "invoiced",
              label: "Menunggu Transfer",
              count: payments.filter((p) => p.status === "invoiced").length,
            },
            {
              value: "paid",
              label: "Lunas",
              count: payments.filter((p) => p.status === "paid").length,
            },
          ]}
        />

        <div>
          <label htmlFor="finance-project-filter" className="sr-only">
            Filter berdasarkan client
          </label>
          <select
            id="finance-project-filter"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="min-h-[40px] px-3.5 rounded-full bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-xs font-medium text-zinc-900 dark:text-zinc-100"
          >
            <option value="all">Semua Client</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.client_name}
              </option>
            ))}
          </select>
        </div>
      </SurfaceCard>

      {/* Daftar Termin */}
      {filteredPayments.length === 0 ? (
        <EmptyState
          title="Belum ada data termin"
          description={
            payments.length === 0
              ? "Catat DP, termin, dan pelunasan proyek client agar arus kas Zevora selalu transparan bagi ketiga founder."
              : "Tidak ada termin yang sesuai dengan filter yang dipilih."
          }
          actionLabel={
            payments.length === 0 ? "Tambah Termin Pertama" : "Reset Filter"
          }
          onAction={
            payments.length === 0
              ? openModal
              : () => {
                  setStatusFilter("all");
                  setProjectFilter("all");
                }
          }
        />
      ) : (
        <SurfaceCard className="overflow-hidden">
          <div className="divide-y divide-black/5 dark:divide-white/10">
            {filteredPayments.map((pay) => {
              const proj = projects.find((p) => p.id === pay.project_id);
              return (
                <div
                  key={pay.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {proj && (
                        <Link
                          href={`/projects/${proj.slug}`}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 hover:text-[#0071E3] dark:text-zinc-300 dark:hover:text-[#0A84FF]"
                        >
                          <span
                            className={cn(
                              "w-2 h-2 rounded-full",
                              ACCENT_DOT_MAP[proj.accent_color]
                            )}
                            aria-hidden="true"
                          />
                          {proj.client_name}
                        </Link>
                      )}
                      <span
                        className={cn(
                          "px-2.5 py-0.5 rounded-full text-[11px] font-medium",
                          PAYMENT_STATUS_MAP[pay.status].badgeClass
                        )}
                      >
                        {PAYMENT_STATUS_MAP[pay.status].label}
                      </span>
                    </div>

                    <h2 className="text-sm sm:text-base font-semibold text-zinc-950 dark:text-zinc-50">
                      {pay.label}
                    </h2>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      Jatuh tempo: {formatShortDate(pay.due_date)}
                      {pay.notes ? ` · ${pay.notes}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <span className="text-base font-bold tabular-nums text-zinc-950 dark:text-white">
                      {formatCurrency(pay.amount, pay.currency)}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <label htmlFor={`fin-status-${pay.id}`} className="sr-only">
                        Status termin {pay.label}
                      </label>
                      <select
                        id={`fin-status-${pay.id}`}
                        value={pay.status}
                        onChange={(e) =>
                          void updatePayment(pay.id, {
                            status: e.target.value as PaymentStatus,
                          })
                        }
                        className="min-h-[38px] px-3 rounded-full text-xs font-medium bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-zinc-900 dark:text-zinc-100"
                      >
                        <option value="unpaid">Belum Ditagih</option>
                        <option value="invoiced">Menunggu Transfer</option>
                        <option value="paid">Lunas</option>
                      </select>

                      <motion.button
                        type="button"
                        aria-label={`Hapus termin ${pay.label}`}
                        whileTap={TAP_TACTILE}
                        transition={SPRING_SNAPPY}
                        onClick={() => void deletePayment(pay.id)}
                        className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-full text-zinc-500 hover:text-red-600 dark:hover:text-red-400"
                      >
                        <Trash2
                          className="w-4 h-4"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </motion.button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </SurfaceCard>
      )}

      {/* Modal / Vaul Sheet Tambah Termin */}
      <AdaptiveSheet
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Tambah Jadwal Termin"
        description="Catat DP, termin milestone, atau pelunasan proyek client."
      >
        {projects.length === 0 ? (
          <div className="py-6 text-center space-y-3">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Belum ada proyek client yang tersedia. Buat proyek terlebih dahulu.
            </p>
            <SpringButton
              variant="primary"
              onClick={() => {
                setModalOpen(false);
                openCreateProject(null);
              }}
            >
              Buat Proyek Pertama
            </SpringButton>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <p
                role="alert"
                className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 px-3.5 py-2.5 rounded-2xl"
              >
                {formError}
              </p>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="modal-pay-project"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Proyek Client
              </label>
              <select
                id="modal-pay-project"
                value={formProjectId}
                onChange={(e) => setFormProjectId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.client_name} ({p.name})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="modal-pay-label"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Nama Termin
              </label>
              <input
                id="modal-pay-label"
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Contoh: DP 30% atau Pelunasan Akhir"
                className="w-full min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="modal-pay-amount"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Nominal (IDR)
                </label>
                <input
                  id="modal-pay-amount"
                  type="number"
                  min={0}
                  step={50000}
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="5000000"
                  className="w-full min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm tabular-nums text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="modal-pay-status"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Status
                </label>
                <select
                  id="modal-pay-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as PaymentStatus)}
                  className="w-full min-h-[44px] px-3 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
                >
                  <option value="unpaid">Belum Ditagih</option>
                  <option value="invoiced">Menunggu Transfer</option>
                  <option value="paid">Lunas</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="modal-pay-due"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Jatuh Tempo
              </label>
              <input
                id="modal-pay-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="modal-pay-notes"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Catatan (Opsional)
              </label>
              <input
                id="modal-pay-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Syarat pencairan atau nomor invoice..."
                className="w-full min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-black/5 dark:border-white/10">
              <SpringButton variant="ghost" onClick={() => setModalOpen(false)}>
                Batal
              </SpringButton>
              <SpringButton type="submit" variant="primary">
                Simpan Termin
              </SpringButton>
            </div>
          </form>
        )}
      </AdaptiveSheet>
    </div>
  );
}
