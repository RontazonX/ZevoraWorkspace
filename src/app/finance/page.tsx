"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useWorkspace } from "@/context/workspace-context";
import { AdaptiveSheet } from "@/components/ui/adaptive-sheet";
import { CurrencyInput } from "@/components/ui/currency-input";
import { CustomDatePicker } from "@/components/ui/custom-date-picker";
import { CustomSelect } from "@/components/ui/custom-select";
import { useToast } from "@/components/ui/toast";
import {
  AvatarInitials,
  SegmentedControl,
  SpringButton,
  SurfaceCard,
} from "@/components/ui/motion-primitives";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/ui/state-views";
import {
  BalanceSparkline,
  CashflowOverviewChart,
  SavingRateRing,
  SpendingBreakdownCard,
} from "@/components/finance/cashflow-charts";
import { FinanceTransactionModal } from "@/components/finance/finance-transaction-modal";
import { SPRING_SNAPPY, TAP_TACTILE } from "@/lib/motion";
import {
  ACCENT_DOT_MAP,
  FINANCE_CATEGORY_MAP,
  PAYMENT_STATUS_MAP,
  type FinanceCategory,
  type FinanceTransaction,
  type FinanceTransactionType,
  type PaymentStatus,
} from "@/types/zevora";
import {
  cn,
  formatCurrency,
  formatShortDate,
  getFirstName,
} from "@/lib/utils";

interface LedgerEntry {
  id: string;
  refCode: string;
  kind: "transaction" | "payment";
  type: FinanceTransactionType;
  title: string;
  subtitle: string;
  projectId: string | null;
  projectSlug?: string;
  clientName?: string;
  amount: number;
  currency: string;
  date: string;
  statusLabel: string;
  statusClass: string;
  isCompleted: boolean;
  rawTransaction?: FinanceTransaction;
}

const QUICK_EXPENSE_CATS: FinanceCategory[] = [
  "team_payout",
  "server_cloud",
  "tools_saas",
  "operations",
  "marketing",
  "other",
];

const QUICK_INCOME_CATS: FinanceCategory[] = ["client_payment", "other"];

export default function FinancePage() {
  const {
    isLoading,
    error,
    retryLoad,
    profiles,
    activeProfile,
    projects,
    payments,
    transactions,
    createPayment,
    updatePayment,
    deletePayment,
    createTransaction,
    openCreateProject,
  } = useWorkspace();

  const ledgerRef = useRef<HTMLElement | null>(null);
  const { showToast } = useToast();
  const [confirmDeletePayId, setConfirmDeletePayId] = useState<string | null>(
    null
  );

  // Treasury card slide index (0 = Kas Utama Studio, 1 = Piutang Menunggu Transfer)
  const [cardSlide, setCardSlide] = useState<0 | 1>(0);

  // Ledger tabs & filters
  const [ledgerTab, setLedgerTab] = useState<"all" | "payments">("all");
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState<
    "all" | "income" | "expense"
  >("all");
  const [ledgerStatusFilter, setLedgerStatusFilter] = useState<
    "all" | "completed" | "pending"
  >("all");

  // Termin tab filters
  const [statusFilter, setStatusFilter] = useState<"all" | PaymentStatus>("all");
  const [projectFilter, setProjectFilter] = useState<string>("all");

  // Modals
  const [terminModalOpen, setTerminModalOpen] = useState(false);
  const [trxModalOpen, setTrxModalOpen] = useState(false);
  const [trxModalType, setTrxModalType] =
    useState<FinanceTransactionType>("expense");
  const [editingTrx, setEditingTrx] = useState<FinanceTransaction | null>(null);

  // Form tambah termin
  const [formProjectId, setFormProjectId] = useState("");
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<PaymentStatus>("unpaid");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  // Quick Record / Alokasi Tim inline form
  const [quickFounderId, setQuickFounderId] = useState<string>(
    activeProfile.id
  );
  const [quickType, setQuickType] = useState<FinanceTransactionType>("expense");
  const [quickCategory, setQuickCategory] =
    useState<FinanceCategory>("team_payout");
  const [quickProjectId, setQuickProjectId] = useState<string>("");
  const [quickTitle, setQuickTitle] = useState("");
  const [quickAmount, setQuickAmount] = useState("");
  const [quickMsg, setQuickMsg] = useState<string | null>(null);
  const [quickErr, setQuickErr] = useState<string | null>(null);
  const [quickSubmitting, setQuickSubmitting] = useState(false);

  useEffect(() => {
    if (
      profiles.length > 0 &&
      !profiles.some((p) => p.id === quickFounderId)
    ) {
      setQuickFounderId(activeProfile.id);
    }
  }, [profiles, quickFounderId, activeProfile.id]);

  const projectById = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );

  // Metrik kas nyata dari termin lunas + transaksi
  const metrics = useMemo(() => {
    const contractTotal = payments.reduce((sum, p) => sum + p.amount, 0);
    const paidTermins = payments.filter((p) => p.status === "paid");
    const paidTerminTotal = paidTermins.reduce((sum, p) => sum + p.amount, 0);
    const invoicedTotal = payments
      .filter((p) => p.status === "invoiced")
      .reduce((sum, p) => sum + p.amount, 0);
    const unpaidTotal = payments
      .filter((p) => p.status === "unpaid")
      .reduce((sum, p) => sum + p.amount, 0);

    const completedIncomes = transactions.filter(
      (t) => t.type === "income" && t.status === "completed"
    );
    const completedExpenses = transactions.filter(
      (t) => t.type === "expense" && t.status === "completed"
    );

    const extraIncomeTotal = completedIncomes.reduce(
      (sum, t) => sum + t.amount,
      0
    );
    const expenseTotal = completedExpenses.reduce(
      (sum, t) => sum + t.amount,
      0
    );

    const totalInflow = paidTerminTotal + extraIncomeTotal;
    const netBalance = totalInflow - expenseTotal;
    const receivableTotal = invoicedTotal + unpaidTotal;
    const savingRatePct =
      totalInflow > 0
        ? Math.max(0, Math.round(((totalInflow - expenseTotal) / totalInflow) * 1000) / 10)
        : 0;

    return {
      contractTotal,
      paidTerminCount: paidTermins.length,
      paidTerminTotal,
      invoicedTotal,
      unpaidTotal,
      receivableTotal,
      totalInflow,
      expenseTotal,
      expenseCount: completedExpenses.length,
      netBalance,
      savingRatePct,
    };
  }, [payments, transactions]);

  // Sparkline 6 bulan terakhir (kumulatif saldo kas)
  const sparklinePoints = useMemo(() => {
    const now = new Date();
    const months: { key: string; label: string; delta: number }[] = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = new Intl.DateTimeFormat("id-ID", { month: "short" }).format(
        d
      );
      months.push({ key, label, delta: 0 });
    }

    const monthMap = new Map(months.map((m) => [m.key, m]));
    for (const pay of payments) {
      if (pay.status !== "paid") continue;
      const dateStr = (
        pay.paid_at ||
        pay.due_date ||
        pay.created_at
      ).slice(0, 7);
      const bucket = monthMap.get(dateStr);
      if (bucket) bucket.delta += pay.amount;
    }
    for (const trx of transactions) {
      if (trx.status !== "completed") continue;
      const dateStr = trx.transaction_date.slice(0, 7);
      const bucket = monthMap.get(dateStr);
      if (bucket) {
        bucket.delta += trx.type === "income" ? trx.amount : -trx.amount;
      }
    }

    let running = 0;
    return months.map((m) => {
      running += m.delta;
      return { label: m.label, value: running };
    });
  }, [payments, transactions]);

  // Gabungan semua mutasi untuk tabel & sidebar Mutasi Terbaru
  const allLedgerEntries = useMemo<LedgerEntry[]>(() => {
    const rows: LedgerEntry[] = [];

    for (const trx of transactions) {
      const proj = trx.project_id ? projectById.get(trx.project_id) : undefined;
      const catMeta =
        FINANCE_CATEGORY_MAP[trx.category] ?? FINANCE_CATEGORY_MAP.other;
      rows.push({
        id: `trx-${trx.id}`,
        refCode: `TRX-${trx.id.slice(0, 6).toUpperCase()}`,
        kind: "transaction",
        type: trx.type,
        title: trx.title,
        subtitle: proj
          ? `${proj.client_name} · ${catMeta.label}`
          : catMeta.label,
        projectId: trx.project_id,
        projectSlug: proj?.slug,
        clientName: proj?.client_name,
        amount: trx.amount,
        currency: trx.currency,
        date: trx.transaction_date,
        statusLabel: trx.status === "completed" ? "Selesai" : "Tertunda",
        statusClass:
          trx.status === "completed"
            ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
            : "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
        isCompleted: trx.status === "completed",
        rawTransaction: trx,
      });
    }

    for (const pay of payments) {
      const proj = projectById.get(pay.project_id);
      const dateStr = (
        pay.paid_at ||
        pay.due_date ||
        pay.created_at
      ).slice(0, 10);
      rows.push({
        id: `pay-${pay.id}`,
        refCode:
          pay.invoice_number?.trim() ||
          `INV-${pay.id.slice(0, 6).toUpperCase()}`,
        kind: "payment",
        type: "income",
        title: pay.label,
        subtitle: proj ? `${proj.client_name} · Termin` : "Termin Proyek",
        projectId: pay.project_id,
        projectSlug: proj?.slug,
        clientName: proj?.client_name,
        amount: pay.amount,
        currency: pay.currency,
        date: dateStr,
        statusLabel: PAYMENT_STATUS_MAP[pay.status].label,
        statusClass: PAYMENT_STATUS_MAP[pay.status].badgeClass,
        isCompleted: pay.status === "paid",
      });
    }

    return rows.sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, payments, projectById]);

  const recentMutations = useMemo(
    () => allLedgerEntries.filter((r) => r.isCompleted).slice(0, 5),
    [allLedgerEntries]
  );

  const filteredLedgerEntries = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    return allLedgerEntries.filter((row) => {
      if (ledgerTypeFilter !== "all" && row.type !== ledgerTypeFilter) {
        return false;
      }
      if (ledgerStatusFilter === "completed" && !row.isCompleted) {
        return false;
      }
      if (ledgerStatusFilter === "pending" && row.isCompleted) {
        return false;
      }
      if (!q) return true;
      return (
        row.title.toLowerCase().includes(q) ||
        row.subtitle.toLowerCase().includes(q) ||
        row.refCode.toLowerCase().includes(q)
      );
    });
  }, [allLedgerEntries, ledgerSearch, ledgerTypeFilter, ledgerStatusFilter]);

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (projectFilter !== "all" && p.project_id !== projectFilter)
        return false;
      return true;
    });
  }, [payments, statusFilter, projectFilter]);

  const openTransactionModal = (
    type: FinanceTransactionType,
    existing: FinanceTransaction | null = null
  ) => {
    setEditingTrx(existing);
    setTrxModalType(existing ? existing.type : type);
    setTrxModalOpen(true);
  };

  const openTerminModal = () => {
    setFormError(null);
    setFormProjectId(projects[0]?.id || "");
    setLabel("");
    setAmount("");
    setStatus("unpaid");
    setDueDate("");
    setNotes("");
    setTerminModalOpen(true);
  };

  const handleSubmitTermin = async (event: React.FormEvent) => {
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
    setTerminModalOpen(false);
    showToast("Jadwal termin baru ditambahkan");
  };

  const handleExportLedgerCsv = () => {
    if (filteredLedgerEntries.length === 0) {
      showToast("Tidak ada data mutasi untuk diekspor", "info");
      return;
    }
    const escapeCsv = (val: string | number) =>
      `"${String(val).replace(/"/g, '""')}"`;
    const headers = [
      "Ref",
      "Tipe",
      "Aktivitas",
      "Detail",
      "Nominal",
      "Mata Uang",
      "Tanggal",
      "Status",
    ];
    const rows = filteredLedgerEntries.map((row) =>
      [
        row.refCode,
        row.type === "income" ? "Pemasukan" : "Pengeluaran",
        row.title,
        row.subtitle,
        row.amount,
        row.currency,
        row.date,
        row.statusLabel,
      ]
        .map(escapeCsv)
        .join(",")
    );
    const csvContent = "\uFEFF" + [headers.map(escapeCsv).join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const today = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `zevora-finance-${today}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`${filteredLedgerEntries.length} baris mutasi diekspor ke CSV`);
  };

  const handleQuickRecord = async (event: React.FormEvent) => {
    event.preventDefault();
    setQuickErr(null);
    setQuickMsg(null);

    if (!quickTitle.trim()) {
      setQuickErr("Keterangan transaksi wajib diisi.");
      return;
    }
    const numericAmount = Number(quickAmount.replace(/[^0-9.]/g, "")) || 0;
    if (numericAmount <= 0) {
      setQuickErr("Masukkan nominal lebih dari 0.");
      return;
    }

    const now = new Date();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    setQuickSubmitting(true);
    try {
      await createTransaction({
        project_id: quickProjectId || null,
        founder_id: quickFounderId || null,
        type: quickType,
        category: quickCategory,
        title: quickTitle.trim(),
        amount: numericAmount,
        currency: "IDR",
        transaction_date: todayKey,
        status: "completed",
      });
      setQuickTitle("");
      setQuickAmount("");
      setQuickMsg("Transaksi berhasil dicatat.");
      showToast("Transaksi kas berhasil dicatat");
    } catch (err) {
      setQuickErr(
        err instanceof Error ? err.message : "Gagal mencatat transaksi."
      );
    } finally {
      setQuickSubmitting(false);
    }
  };

  if (isLoading) {
    return <LoadingState label="Menghitung ringkasan keuangan dan kas..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={retryLoad} />;
  }

  const quickCategories =
    quickType === "income" ? QUICK_INCOME_CATS : QUICK_EXPENSE_CATS;

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-zinc-950 dark:text-white">
            Finance & Kas Studio
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Pantau arus kas masuk, pengeluaran operasional, dan jadwal termin
            proyek Zevora.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <SpringButton
            variant="secondary"
            onClick={() => openTransactionModal("expense")}
          >
            <ArrowUpRight
              className="w-4 h-4"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            Catat Transaksi
          </SpringButton>
          <SpringButton variant="primary" onClick={openTerminModal}>
            <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            Tambah Termin
          </SpringButton>
        </div>
      </section>

      {/* ROW 1: Hero Saldo Kas + 2x2 KPI Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Hero Balance Card */}
        <SurfaceCard className="lg:col-span-5 h-full p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
                Saldo Kas Studio
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Kas bersih dari termin lunas & mutasi tercatat
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-black/[0.04] dark:bg-white/[0.07] text-zinc-700 dark:text-zinc-300 tabular-nums shrink-0">
              {projects.length} proyek
            </span>
          </div>

          <div className="flex items-end justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <p className="text-2xl sm:text-3xl font-bold tabular-nums tracking-[-0.02em] text-zinc-950 dark:text-white truncate">
                {formatCurrency(metrics.netBalance)}
              </p>
              <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400 tabular-nums">
                {metrics.paidTerminCount} dari {payments.length} termin sudah
                lunas
              </p>
            </div>
            <BalanceSparkline points={sparklinePoints} />
          </div>

          <div className="flex items-center justify-between gap-2 pt-3 border-t border-black/5 dark:border-white/10 text-xs">
            <span className="text-zinc-600 dark:text-zinc-400 truncate">
              Piutang termin:{" "}
              <strong className="font-semibold tabular-nums text-zinc-950 dark:text-zinc-100">
                {formatCurrency(metrics.receivableTotal)}
              </strong>
            </span>
            <SpringButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setLedgerTab("all");
                ledgerRef.current?.scrollIntoView({ behavior: "smooth" });
              }}
              className="min-h-[32px] px-2.5 text-xs shrink-0"
            >
              Lihat Detail
            </SpringButton>
          </div>

          <div className="flex items-center gap-2">
            <SpringButton
              variant="primary"
              onClick={() => openTransactionModal("expense")}
              className="flex-1"
            >
              <ArrowUpRight
                className="w-4 h-4"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              Catat Keluar
            </SpringButton>
            <SpringButton
              variant="secondary"
              onClick={() => openTransactionModal("income")}
              className="flex-1"
            >
              <ArrowDownLeft
                className="w-4 h-4"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              Catat Masuk
            </SpringButton>
            <SpringButton
              size="icon"
              variant="secondary"
              aria-label="Tambah jadwal termin baru"
              onClick={openTerminModal}
            >
              <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </SpringButton>
          </div>
        </SurfaceCard>

        {/* 2x2 KPI Grid */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
          <SurfaceCard className="h-full p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Total Nilai Kontrak
              </p>
              <span className="w-9 h-9 rounded-lg bg-[#0071E3]/10 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF] inline-flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </span>
            </div>
            <div className="space-y-1">
              <p className="text-xl sm:text-2xl font-bold tabular-nums tracking-[-0.02em] text-zinc-950 dark:text-white">
                {formatCurrency(metrics.contractTotal)}
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
                {payments.length} jadwal termin terdaftar
              </p>
            </div>
          </SurfaceCard>

          <SurfaceCard className="h-full p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Pemasukan Lunas
              </p>
              <span className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 inline-flex items-center justify-center shrink-0">
                <TrendingUp
                  className="w-4 h-4"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </span>
            </div>
            <div className="space-y-1">
              <p className="text-xl sm:text-2xl font-bold tabular-nums tracking-[-0.02em] text-emerald-700 dark:text-emerald-400">
                {formatCurrency(metrics.totalInflow)}
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
                Termin lunas + pemasukan tambahan
              </p>
            </div>
          </SurfaceCard>

          <SurfaceCard className="h-full p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Total Pengeluaran
              </p>
              <span className="w-9 h-9 rounded-lg bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 inline-flex items-center justify-center shrink-0">
                <CreditCard
                  className="w-4 h-4"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </span>
            </div>
            <div className="space-y-1">
              <p className="text-xl sm:text-2xl font-bold tabular-nums tracking-[-0.02em] text-zinc-950 dark:text-white">
                {formatCurrency(metrics.expenseTotal)}
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
                {metrics.expenseCount} mutasi pengeluaran selesai
              </p>
            </div>
          </SurfaceCard>

          <SurfaceCard className="h-full p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Rasio Kas Bersih
              </p>
              <span className="w-9 h-9 rounded-lg bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 inline-flex items-center justify-center shrink-0">
                <ShieldCheck
                  className="w-4 h-4"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </span>
            </div>
            <div className="space-y-2">
              <p className="text-xl sm:text-2xl font-bold tabular-nums tracking-[-0.02em] text-zinc-950 dark:text-white">
                {metrics.savingRatePct}%
              </p>
              <div className="flex items-center gap-2.5">
                <SavingRateRing percentage={metrics.savingRatePct} goal={30} />
                <span className="text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
                  {metrics.savingRatePct >= 30
                    ? "Target cadangan 30% tercapai"
                    : `Target: 30% (${Math.max(0, Math.round((30 - metrics.savingRatePct) * 10) / 10)}% lagi)`}
                </span>
              </div>
            </div>
          </SurfaceCard>
        </div>
      </section>

      {/* ROW 2: Cashflow Overview Chart + Kas Studio & Mutasi Terbaru */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8">
          <CashflowOverviewChart
            payments={payments}
            transactions={transactions}
          />
        </div>

        <SurfaceCard className="lg:col-span-4 h-full p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              Kas Studio
            </h2>
            <SpringButton size="sm" variant="secondary" onClick={openTerminModal}>
              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              Termin
            </SpringButton>
          </div>

          {/* Interactive Dark Studio Treasury Card */}
          <div className="rounded-xl bg-zinc-950 dark:bg-zinc-950 border border-white/10 p-4 text-white space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span
                className={cn(
                  "inline-flex items-center justify-center h-[24px] px-2.5 rounded-md text-[11px] font-semibold leading-none border",
                  cardSlide === 0
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/25"
                    : "bg-amber-500/15 text-amber-300 border-amber-400/25"
                )}
              >
                {cardSlide === 0 ? "Kas Aktif" : "Piutang"}
              </span>
              <span className="text-[11px] font-medium text-zinc-400">
                Zevora Studio
              </span>
            </div>

            <div className="space-y-1">
              <p className="text-xs text-zinc-400">
                {cardSlide === 0
                  ? "Saldo Kas Utama Studio"
                  : "Tagihan & Belum Ditagih"}
              </p>
              <p className="text-xl font-bold tabular-nums tracking-[-0.02em] text-white">
                {formatCurrency(
                  cardSlide === 0
                    ? metrics.netBalance
                    : metrics.receivableTotal
                )}
              </p>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px] text-zinc-400">
              <span>
                {cardSlide === 0
                  ? `Masuk: ${formatCurrency(metrics.totalInflow)}`
                  : `Menunggu: ${formatCurrency(metrics.invoicedTotal)}`}
              </span>
              <span className="tabular-nums">
                {cardSlide === 0 ? "01 / 02" : "02 / 02"}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              {cardSlide === 0 ? "Kas Utama" : "Piutang Termin"}
            </span>
            <div className="inline-flex items-center gap-1">
              <motion.button
                type="button"
                aria-label="Kartu kas sebelumnya"
                whileTap={TAP_TACTILE}
                transition={SPRING_SNAPPY}
                onClick={() => setCardSlide((prev) => (prev === 0 ? 1 : 0))}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-black/10 dark:border-white/15 text-zinc-600 hover:bg-black/5 dark:text-zinc-400 dark:hover:bg-white/10"
              >
                <ChevronLeft
                  className="w-4 h-4"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </motion.button>
              <motion.button
                type="button"
                aria-label="Kartu kas berikutnya"
                whileTap={TAP_TACTILE}
                transition={SPRING_SNAPPY}
                onClick={() => setCardSlide((prev) => (prev === 0 ? 1 : 0))}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-black/10 dark:border-white/15 text-zinc-600 hover:bg-black/5 dark:text-zinc-400 dark:hover:bg-white/10"
              >
                <ChevronRight
                  className="w-4 h-4"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </motion.button>
            </div>
          </div>

          {/* Mutasi Terbaru */}
          <div className="pt-3 border-t border-black/5 dark:border-white/10 space-y-2.5 flex-1">
            <h3 className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
              Mutasi Terbaru
            </h3>
            {recentMutations.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 py-3">
                Belum ada mutasi selesai. Catat transaksi atau lunasi termin.
              </p>
            ) : (
              <ul className="space-y-2">
                {recentMutations.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        if (item.rawTransaction) {
                          openTransactionModal(
                            item.rawTransaction.type,
                            item.rawTransaction
                          );
                        } else {
                          setLedgerTab("payments");
                          ledgerRef.current?.scrollIntoView({
                            behavior: "smooth",
                          });
                        }
                      }}
                      className="w-full text-left flex items-center justify-between gap-2 p-2 -mx-2 rounded-lg hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-950 dark:text-zinc-50 truncate">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          {item.subtitle}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p
                          className={cn(
                            "text-xs font-bold tabular-nums",
                            item.type === "income"
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-red-600 dark:text-red-400"
                          )}
                        >
                          {item.type === "income" ? "+" : "-"}
                          {formatCurrency(item.amount, item.currency)}
                        </p>
                        <p className="text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                          {formatShortDate(item.date)}
                        </p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </SurfaceCard>
      </section>

      {/* ROW 3: Distribusi Pengeluaran + Catat Cepat & Alokasi Tim */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-6">
          <SpendingBreakdownCard
            transactions={transactions}
            onAddExpense={() => openTransactionModal("expense")}
          />
        </div>

        <SurfaceCard className="lg:col-span-6 h-full p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              Catat Cepat & Alokasi Tim
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Pilih penanggung jawab atau alokasi founder lalu catat mutasi
              dalam satu langkah.
            </p>
          </div>

          {/* Founder Avatar Strip */}
          <div className="flex items-center gap-2 flex-wrap">
            {profiles.map((founder, idx) => {
              const selected = quickFounderId === founder.id;
              return (
                <motion.button
                  key={founder.id}
                  type="button"
                  whileTap={TAP_TACTILE}
                  transition={SPRING_SNAPPY}
                  aria-pressed={selected}
                  onClick={() => setQuickFounderId(founder.id)}
                  className={cn(
                    "inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs font-medium",
                    selected
                      ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white"
                      : "bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-black/10 dark:border-white/15"
                  )}
                >
                  <AvatarInitials
                    name={founder.full_name}
                    index={idx}
                    size="xs"
                  />
                  <span>{getFirstName(founder.full_name)}</span>
                </motion.button>
              );
            })}
            <motion.button
              type="button"
              whileTap={TAP_TACTILE}
              transition={SPRING_SNAPPY}
              aria-pressed={quickFounderId === ""}
              onClick={() => setQuickFounderId("")}
              className={cn(
                "min-h-[36px] px-3 rounded-lg border text-xs font-medium",
                quickFounderId === ""
                  ? "bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white"
                  : "bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-black/10 dark:border-white/15"
              )}
            >
              Kas Umum
            </motion.button>
          </div>

          <form onSubmit={handleQuickRecord} className="space-y-3">
            {quickErr && (
              <p
                role="alert"
                className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 px-3 py-2 rounded-lg"
              >
                {quickErr}
              </p>
            )}
            {quickMsg && (
              <p
                role="status"
                className="text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-2 rounded-lg"
              >
                {quickMsg}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label htmlFor="quick-type" className="sr-only">
                  Tipe mutasi
                </label>
                <CustomSelect
                  id="quick-type"
                  ariaLabel="Tipe mutasi"
                  value={quickType}
                  onChange={(val) => {
                    const nextType = val as FinanceTransactionType;
                    setQuickType(nextType);
                    setQuickCategory(
                      nextType === "income" ? "client_payment" : "team_payout"
                    );
                  }}
                  options={[
                    { value: "expense", label: "Pengeluaran" },
                    { value: "income", label: "Pemasukan" },
                  ]}
                  className="w-full h-[42px]"
                />
              </div>

              <div>
                <label htmlFor="quick-cat" className="sr-only">
                  Kategori transaksi
                </label>
                <CustomSelect
                  id="quick-cat"
                  ariaLabel="Kategori transaksi"
                  value={quickCategory}
                  onChange={(val) => setQuickCategory(val as FinanceCategory)}
                  options={quickCategories.map((cat) => ({
                    value: cat,
                    label: FINANCE_CATEGORY_MAP[cat].label,
                  }))}
                  className="w-full h-[42px]"
                />
              </div>

              <div>
                <label htmlFor="quick-proj" className="sr-only">
                  Proyek terkait
                </label>
                <CustomSelect
                  id="quick-proj"
                  ariaLabel="Proyek terkait"
                  value={quickProjectId}
                  onChange={setQuickProjectId}
                  options={[
                    { value: "", label: "Umum Studio" },
                    ...projects.map((p) => ({
                      value: p.id,
                      label: p.client_name,
                    })),
                  ]}
                  className="w-full h-[42px]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-7">
                <label htmlFor="quick-title" className="sr-only">
                  Keterangan singkat
                </label>
                <input
                  id="quick-title"
                  type="text"
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  placeholder="Keterangan (misal: Fee sprint atau Cloud server)..."
                  className="w-full h-[42px] px-3.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
                />
              </div>

              <div className="sm:col-span-5">
                <label htmlFor="quick-amount" className="sr-only">
                  Nominal IDR
                </label>
                <CurrencyInput
                  id="quick-amount"
                  value={quickAmount}
                  onValueChange={setQuickAmount}
                  placeholder="0"
                  className="h-[42px]"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <SpringButton
                type="submit"
                variant="primary"
                disabled={quickSubmitting}
                className="w-full sm:w-auto"
              >
                {quickSubmitting ? "Menyimpan..." : "Catat Sekarang"}
              </SpringButton>
            </div>
          </form>
        </SurfaceCard>
      </section>

      {/* ROW 4: Tabbed Ledger (Semua Mutasi & Jadwal Termin Proyek) */}
      <section ref={ledgerRef} className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <SegmentedControl
            layoutId="finance-ledger-view-tabs"
            ariaLabel="Pilih tampilan buku kas"
            value={ledgerTab}
            onChange={setLedgerTab}
            options={[
              {
                value: "all",
                label: "Semua Mutasi",
                count: allLedgerEntries.length,
              },
              {
                value: "payments",
                label: "Jadwal Termin Proyek",
                count: payments.length,
              },
            ]}
          />

          <div className="flex items-center gap-2">
            <SpringButton
              size="sm"
              variant="secondary"
              onClick={() => openTransactionModal("expense")}
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              Transaksi Baru
            </SpringButton>
            <SpringButton size="sm" variant="primary" onClick={openTerminModal}>
              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              Termin Baru
            </SpringButton>
          </div>
        </div>

        {ledgerTab === "all" ? (
          <SurfaceCard className="overflow-hidden">
            {/* Search & Filter Header */}
            <div className="p-4 sm:p-5 border-b border-black/5 dark:border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
                Riwayat Transaksi & Termin
              </h2>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:w-56">
                  <Search
                    className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <label htmlFor="ledger-search" className="sr-only">
                    Cari riwayat transaksi
                  </label>
                  <input
                    id="ledger-search"
                    type="search"
                    value={ledgerSearch}
                    onChange={(e) => setLedgerSearch(e.target.value)}
                    placeholder="Cari transaksi atau ref..."
                    className="w-full h-[38px] pl-9 pr-3 rounded-lg bg-black/[0.03] dark:bg-white/[0.05] border border-black/5 dark:border-white/10 text-xs text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
                  />
                </div>

                <label htmlFor="ledger-type-filter" className="sr-only">
                  Filter tipe mutasi
                </label>
                <CustomSelect
                  id="ledger-type-filter"
                  ariaLabel="Filter tipe mutasi"
                  value={ledgerTypeFilter}
                  onChange={(val) =>
                    setLedgerTypeFilter(val as "all" | "income" | "expense")
                  }
                  align="right"
                  options={[
                    { value: "all", label: "Semua Tipe" },
                    { value: "income", label: "Pemasukan" },
                    { value: "expense", label: "Pengeluaran" },
                  ]}
                  className="h-[38px] min-w-[136px]"
                />

                <label htmlFor="ledger-status-filter" className="sr-only">
                  Filter status mutasi
                </label>
                <CustomSelect
                  id="ledger-status-filter"
                  ariaLabel="Filter status mutasi"
                  value={ledgerStatusFilter}
                  onChange={(val) =>
                    setLedgerStatusFilter(
                      val as "all" | "completed" | "pending"
                    )
                  }
                  align="right"
                  options={[
                    { value: "all", label: "Semua Status" },
                    { value: "completed", label: "Selesai / Lunas" },
                    { value: "pending", label: "Tertunda / Tagihan" },
                  ]}
                  className="h-[38px] min-w-[144px]"
                />

                <SpringButton
                  size="sm"
                  variant="secondary"
                  onClick={handleExportLedgerCsv}
                  className="h-[38px] min-h-[38px] px-3"
                >
                  <Download
                    className="w-3.5 h-3.5"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  Export CSV
                </SpringButton>
              </div>
            </div>

            {filteredLedgerEntries.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  Belum ada mutasi yang cocok
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  Catat transaksi kas atau tambahkan jadwal termin proyek agar
                  seluruh riwayat keuangan tercatat di sini.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[680px]">
                  <thead>
                    <tr className="border-b border-black/5 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                      <th className="py-3 px-4">Ref</th>
                      <th className="py-3 px-4">Aktivitas & Proyek</th>
                      <th className="py-3 px-4">Nominal</th>
                      <th className="py-3 px-4">Tanggal</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/5 dark:divide-white/10 text-sm">
                    {filteredLedgerEntries.map((row) => (
                      <tr
                        key={row.id}
                        className="hover:bg-black/[0.015] dark:hover:bg-white/[0.02]"
                      >
                        <td className="py-3.5 px-4 text-xs font-medium tabular-nums text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                          {row.refCode}
                        </td>
                        <td className="py-3.5 px-4 min-w-[200px]">
                          <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                            {row.title}
                          </p>
                          <p className="text-xs text-zinc-600 dark:text-zinc-400">
                            {row.subtitle}
                          </p>
                        </td>
                        <td
                          className={cn(
                            "py-3.5 px-4 text-sm font-bold tabular-nums whitespace-nowrap",
                            row.type === "income"
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-zinc-950 dark:text-white"
                          )}
                        >
                          {row.type === "income" ? "+" : "-"}
                          {formatCurrency(row.amount, row.currency)}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-zinc-600 dark:text-zinc-400 tabular-nums whitespace-nowrap">
                          {formatShortDate(row.date)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={cn(
                              "inline-flex items-center justify-center h-[24px] px-2.5 rounded-md text-[11px] font-medium leading-none",
                              row.statusClass
                            )}
                          >
                            {row.statusLabel}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {row.rawTransaction ? (
                            <motion.button
                              type="button"
                              aria-label={`Sunting ${row.title}`}
                              whileTap={TAP_TACTILE}
                              transition={SPRING_SNAPPY}
                              onClick={() =>
                                openTransactionModal(
                                  row.rawTransaction!.type,
                                  row.rawTransaction!
                                )
                              }
                              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-zinc-600 hover:bg-black/5 dark:text-zinc-400 dark:hover:bg-white/10"
                            >
                              <Pencil
                                className="w-3.5 h-3.5"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            </motion.button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setLedgerTab("payments")}
                              className="text-xs font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline"
                            >
                              Kelola Termin
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SurfaceCard>
        ) : (
          <div className="space-y-4">
            {/* Filter Bar Termin */}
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
                    count: payments.filter((p) => p.status === "invoiced")
                      .length,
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
                <CustomSelect
                  id="finance-project-filter"
                  ariaLabel="Filter berdasarkan client"
                  value={projectFilter}
                  onChange={setProjectFilter}
                  align="right"
                  options={[
                    { value: "all", label: "Semua Client" },
                    ...projects.map((p) => ({
                      value: p.id,
                      label: p.client_name,
                    })),
                  ]}
                  className="h-[38px] min-w-[160px]"
                />
              </div>
            </SurfaceCard>

            {filteredPayments.length === 0 ? (
              <EmptyState
                title="Belum ada data termin"
                description={
                  payments.length === 0
                    ? "Catat DP, termin, dan pelunasan proyek client agar arus kas Zevora selalu transparan bagi ketiga founder."
                    : "Tidak ada termin yang sesuai dengan filter yang dipilih."
                }
                actionLabel={
                  payments.length === 0
                    ? "Tambah Termin Pertama"
                    : "Reset Filter"
                }
                onAction={
                  payments.length === 0
                    ? openTerminModal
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
                                "inline-flex items-center justify-center h-[24px] px-2.5 rounded-md text-[11px] font-medium leading-none",
                                PAYMENT_STATUS_MAP[pay.status].badgeClass
                              )}
                            >
                              {PAYMENT_STATUS_MAP[pay.status].label}
                            </span>
                          </div>

                          <h3 className="text-sm sm:text-base font-semibold text-zinc-950 dark:text-zinc-50">
                            {pay.label}
                          </h3>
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
                            <label
                              htmlFor={`fin-status-${pay.id}`}
                              className="sr-only"
                            >
                              Status termin {pay.label}
                            </label>
                            <CustomSelect
                              id={`fin-status-${pay.id}`}
                              ariaLabel={`Status termin ${pay.label}`}
                              value={pay.status}
                              onChange={(val) =>
                                void updatePayment(pay.id, {
                                  status: val as PaymentStatus,
                                })
                              }
                              align="right"
                              options={[
                                { value: "unpaid", label: "Belum Ditagih" },
                                {
                                  value: "invoiced",
                                  label: "Menunggu Transfer",
                                },
                                { value: "paid", label: "Lunas" },
                              ]}
                              className="h-[38px] min-w-[152px]"
                            />

                            {confirmDeletePayId === pay.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeletePayId(null)}
                                  className="h-[34px] px-2 rounded-lg text-xs font-medium text-zinc-600 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10"
                                >
                                  Batal
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await deletePayment(pay.id);
                                    setConfirmDeletePayId(null);
                                    showToast("Termin berhasil dihapus");
                                  }}
                                  className="h-[34px] px-2.5 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-700"
                                >
                                  Hapus
                                </button>
                              </div>
                            ) : (
                              <motion.button
                                type="button"
                                aria-label={`Hapus termin ${pay.label}`}
                                whileTap={TAP_TACTILE}
                                transition={SPRING_SNAPPY}
                                onClick={() => setConfirmDeletePayId(pay.id)}
                                className="h-[38px] w-[38px] inline-flex items-center justify-center rounded-lg text-zinc-500 hover:text-red-600 dark:hover:text-red-400"
                              >
                                <Trash2
                                  className="w-4 h-4"
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                              </motion.button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </SurfaceCard>
            )}
          </div>
        )}
      </section>

      {/* Modal / Vaul Sheet Tambah Termin */}
      <AdaptiveSheet
        open={terminModalOpen}
        onOpenChange={setTerminModalOpen}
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
                setTerminModalOpen(false);
                openCreateProject(null);
              }}
            >
              Buat Proyek Pertama
            </SpringButton>
          </div>
        ) : (
          <form onSubmit={handleSubmitTermin} className="space-y-4">
            {formError && (
              <p
                role="alert"
                className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 px-3.5 py-2.5 rounded-lg"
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
              <CustomSelect
                id="modal-pay-project"
                ariaLabel="Proyek Client"
                value={formProjectId}
                onChange={setFormProjectId}
                options={projects.map((p) => ({
                  value: p.id,
                  label: `${p.client_name} (${p.name})`,
                }))}
                className="w-full h-[44px] text-sm"
              />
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
                className="w-full min-h-[44px] px-3.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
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
                <CurrencyInput
                  id="modal-pay-amount"
                  required
                  value={amount}
                  onValueChange={setAmount}
                  placeholder="5.000.000"
                  className="h-[44px]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="modal-pay-status"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Status
                </label>
                <CustomSelect
                  id="modal-pay-status"
                  ariaLabel="Status termin"
                  value={status}
                  onChange={(val) => setStatus(val as PaymentStatus)}
                  options={[
                    { value: "unpaid", label: "Belum Ditagih" },
                    { value: "invoiced", label: "Menunggu Transfer" },
                    { value: "paid", label: "Lunas" },
                  ]}
                  className="w-full h-[44px] text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="modal-pay-due"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Jatuh Tempo
              </label>
              <CustomDatePicker
                id="modal-pay-due"
                value={dueDate}
                onChange={setDueDate}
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
                className="w-full min-h-[44px] px-3.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-black/5 dark:border-white/10">
              <SpringButton
                variant="ghost"
                onClick={() => setTerminModalOpen(false)}
              >
                Batal
              </SpringButton>
              <SpringButton type="submit" variant="primary">
                Simpan Termin
              </SpringButton>
            </div>
          </form>
        )}
      </AdaptiveSheet>

      {/* Modal / Vaul Sheet Catat & Sunting Transaksi */}
      <FinanceTransactionModal
        open={trxModalOpen}
        onOpenChange={setTrxModalOpen}
        selectedTransaction={editingTrx}
        defaultType={trxModalType}
      />
    </div>
  );
}
