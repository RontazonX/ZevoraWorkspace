"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Trash2 } from "lucide-react";
import { AdaptiveSheet } from "@/components/ui/adaptive-sheet";
import { SpringButton } from "@/components/ui/motion-primitives";
import { useWorkspace } from "@/context/workspace-context";
import { SPRING_SNAPPY, TAP_TACTILE } from "@/lib/motion";
import {
  FINANCE_CATEGORY_MAP,
  type FinanceCategory,
  type FinanceTransaction,
  type FinanceTransactionStatus,
  type FinanceTransactionType,
} from "@/types/zevora";
import { cn } from "@/lib/utils";

const EXPENSE_CATEGORIES: FinanceCategory[] = [
  "server_cloud",
  "tools_saas",
  "team_payout",
  "operations",
  "marketing",
  "other",
];

const INCOME_CATEGORIES: FinanceCategory[] = ["client_payment", "other"];

interface FinanceTransactionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedTransaction: FinanceTransaction | null;
  defaultType?: FinanceTransactionType;
}

export function FinanceTransactionModal({
  open,
  onOpenChange,
  selectedTransaction,
  defaultType = "expense",
}: FinanceTransactionModalProps) {
  const {
    projects,
    profiles,
    activeProfile,
    createTransaction,
    updateTransaction,
    deleteTransaction,
  } = useWorkspace();

  const [type, setType] = useState<FinanceTransactionType>(defaultType);
  const [category, setCategory] = useState<FinanceCategory>("server_cloud");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [projectId, setProjectId] = useState("");
  const [founderId, setFounderId] = useState("");
  const [transactionDate, setTransactionDate] = useState("");
  const [status, setStatus] = useState<FinanceTransactionStatus>("completed");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setConfirmDelete(false);

    const now = new Date();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    if (selectedTransaction) {
      setType(selectedTransaction.type);
      setCategory(selectedTransaction.category);
      setTitle(selectedTransaction.title);
      setAmount(String(selectedTransaction.amount));
      setProjectId(selectedTransaction.project_id || "");
      setFounderId(selectedTransaction.founder_id || "");
      setTransactionDate(selectedTransaction.transaction_date);
      setStatus(selectedTransaction.status);
      setNotes(selectedTransaction.notes || "");
    } else {
      setType(defaultType);
      setCategory(
        defaultType === "income" ? "client_payment" : "server_cloud"
      );
      setTitle("");
      setAmount("");
      setProjectId("");
      setFounderId(activeProfile.id);
      setTransactionDate(todayKey);
      setStatus("completed");
      setNotes("");
    }
  }, [open, selectedTransaction, defaultType, activeProfile.id]);

  const categoryChoices =
    type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setFormError("Keterangan transaksi wajib diisi.");
      return;
    }
    const numericAmount = Number(amount.replace(/[^0-9.]/g, "")) || 0;
    if (numericAmount <= 0) {
      setFormError("Nominal harus lebih dari 0.");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      if (selectedTransaction) {
        await updateTransaction(selectedTransaction.id, {
          type,
          category,
          title: title.trim(),
          amount: numericAmount,
          project_id: projectId || null,
          founder_id: founderId || null,
          transaction_date: transactionDate,
          status,
          notes: notes.trim() || null,
        });
      } else {
        await createTransaction({
          type,
          category,
          title: title.trim(),
          amount: numericAmount,
          currency: "IDR",
          project_id: projectId || null,
          founder_id: founderId || null,
          transaction_date: transactionDate,
          status,
          notes: notes.trim() || undefined,
        });
      }
      onOpenChange(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal menyimpan transaksi."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedTransaction) return;
    setSubmitting(true);
    try {
      await deleteTransaction(selectedTransaction.id);
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdaptiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={selectedTransaction ? "Sunting Transaksi" : "Catat Transaksi Kas"}
      description="Catat pemasukan tambahan, biaya server, tools SaaS, atau alokasi tim Zevora."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <p
            role="alert"
            className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900/60 px-3.5 py-2.5 rounded-lg"
          >
            {formError}
          </p>
        )}

        <fieldset className="space-y-1.5">
          <legend className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Jenis Mutasi
          </legend>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { value: "expense", label: "Pengeluaran" },
                { value: "income", label: "Pemasukan" },
              ] as const
            ).map((opt) => {
              const active = type === opt.value;
              return (
                <motion.button
                  key={opt.value}
                  type="button"
                  whileTap={TAP_TACTILE}
                  transition={SPRING_SNAPPY}
                  aria-pressed={active}
                  onClick={() => {
                    setType(opt.value);
                    setCategory(
                      opt.value === "income" ? "client_payment" : "server_cloud"
                    );
                  }}
                  className={cn(
                    "min-h-[42px] px-3 rounded-lg text-xs font-semibold border",
                    active
                      ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white"
                      : "bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-black/10 dark:border-white/15"
                  )}
                >
                  {opt.label}
                </motion.button>
              );
            })}
          </div>
        </fieldset>

        <div className="space-y-1.5">
          <label
            htmlFor="trx-title"
            className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Keterangan Transaksi
          </label>
          <input
            id="trx-title"
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Biaya VPS Production atau Fee Setup Tambahan"
            className="w-full min-h-[44px] px-3.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="trx-amount"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Nominal (IDR)
            </label>
            <input
              id="trx-amount"
              type="number"
              min={0}
              step={10000}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="500000"
              className="w-full min-h-[44px] px-3.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm tabular-nums text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="trx-category"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Kategori
            </label>
            <select
              id="trx-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as FinanceCategory)}
              className="w-full min-h-[44px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
            >
              {categoryChoices.map((cat) => (
                <option key={cat} value={cat}>
                  {FINANCE_CATEGORY_MAP[cat].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="trx-date"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Tanggal Transaksi
            </label>
            <input
              id="trx-date"
              type="date"
              required
              value={transactionDate}
              onChange={(e) => setTransactionDate(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm tabular-nums text-zinc-950 dark:text-zinc-50"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="trx-status"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Status
            </label>
            <select
              id="trx-status"
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as FinanceTransactionStatus)
              }
              className="w-full min-h-[44px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
            >
              <option value="completed">Selesai</option>
              <option value="pending">Tertunda</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="trx-project"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Proyek (Opsional)
            </label>
            <select
              id="trx-project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
            >
              <option value="">Operasional Studio</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.client_name} ({p.name})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="trx-founder"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Terkait Founder (Opsional)
            </label>
            <select
              id="trx-founder"
              value={founderId}
              onChange={(e) => setFounderId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50"
            >
              <option value="">Kas Bersama Studio</option>
              {profiles.map((founder) => (
                <option key={founder.id} value={founder.id}>
                  {founder.full_name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="trx-notes"
            className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Catatan (Opsional)
          </label>
          <input
            id="trx-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Nomor referensi transfer atau keterangan tambahan..."
            className="w-full min-h-[44px] px-3.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-black/5 dark:border-white/10">
          {selectedTransaction ? (
            confirmDelete ? (
              <div className="flex items-center gap-2">
                <SpringButton
                  size="sm"
                  variant="danger"
                  disabled={submitting}
                  onClick={() => void handleDelete()}
                >
                  Ya, Hapus
                </SpringButton>
                <SpringButton
                  size="sm"
                  variant="ghost"
                  onClick={() => setConfirmDelete(false)}
                >
                  Batal
                </SpringButton>
              </div>
            ) : (
              <SpringButton
                size="sm"
                variant="ghost"
                onClick={() => setConfirmDelete(true)}
                className="text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
              >
                <Trash2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                Hapus
              </SpringButton>
            )
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2 ml-auto">
            <SpringButton variant="ghost" onClick={() => onOpenChange(false)}>
              Tutup
            </SpringButton>
            <SpringButton type="submit" variant="primary" disabled={submitting}>
              {submitting
                ? "Menyimpan..."
                : selectedTransaction
                  ? "Simpan Perubahan"
                  : "Simpan Transaksi"}
            </SpringButton>
          </div>
        </div>
      </form>
    </AdaptiveSheet>
  );
}
