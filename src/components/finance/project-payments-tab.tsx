"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  MessageSquare,
  Pencil,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { CreatePaymentInput } from "@/context/workspace-context";
import { AdaptiveSheet } from "@/components/ui/adaptive-sheet";
import { CurrencyInput } from "@/components/ui/currency-input";
import { CustomDatePicker } from "@/components/ui/custom-date-picker";
import { CustomSelect } from "@/components/ui/custom-select";
import {
  SpringButton,
  SpringProgressBar,
  SurfaceCard,
} from "@/components/ui/motion-primitives";
import { EmptyState } from "@/components/ui/state-views";
import {
  buildWhatsAppBillingMessage,
  calculateInvoiceTotals,
  InvoiceDocument,
  sanitizeInvoiceHttpUrl,
} from "@/components/invoice/invoice-document";
import { SPRING_SNAPPY, TAP_TACTILE } from "@/lib/motion";
import {
  PAYMENT_STATUS_MAP,
  type InvoiceLineItem,
  type PaymentStatus,
  type Project,
  type ProjectPayment,
} from "@/types/zevora";
import { cn, formatCurrency, formatShortDate, generateId } from "@/lib/utils";

const LAST_BANK_INSTRUCTIONS_KEY = "zevora-last-bank-instructions-v1";

const ITEM_PRESETS: { label: string; description: string; price: number }[] = [
  {
    label: "+ Desain UI/UX",
    description: "Desain UI/UX & Prototype Figma",
    price: 2500000,
  },
  {
    label: "+ Frontend Web",
    description: "Pengembangan Halaman Frontend & Responsif",
    price: 3500000,
  },
  {
    label: "+ Backend & DB",
    description: "Setup Backend API, Autentikasi & Database",
    price: 3000000,
  },
  {
    label: "+ Domain & Hosting",
    description: "Registrasi Domain & Setup Hosting / Cloud",
    price: 750000,
  },
  {
    label: "+ QA & Deploy",
    description: "QA Testing, Optimasi Performa & Deploy Live",
    price: 1000000,
  },
  {
    label: "+ Maintenance",
    description: "Maintenance & Monitoring Bulanan",
    price: 500000,
  },
];

function generateNextInvoiceNumber(payments: ProjectPayment[]): string {
  const year = new Date().getFullYear();
  const nextSeq = String(payments.length + 1).padStart(3, "0");
  return `INV-${year}-${nextSeq}`;
}

function readSavedBankInstructions(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(LAST_BANK_INSTRUCTIONS_KEY) || "";
  } catch {
    return "";
  }
}

function saveBankInstructions(text: string) {
  if (typeof window === "undefined" || !text.trim()) return;
  try {
    window.localStorage.setItem(LAST_BANK_INSTRUCTIONS_KEY, text.trim());
  } catch {
    // Abaikan jika localStorage tidak tersedia
  }
}

export function ProjectPaymentsTab({
  project,
  projectPayments,
  createPayment,
  updatePayment,
  deletePayment,
}: {
  project: Project;
  projectPayments: ProjectPayment[];
  createPayment: (input: CreatePaymentInput) => Promise<void>;
  updatePayment: (
    paymentId: string,
    patch: Partial<ProjectPayment>
  ) => Promise<void>;
  deletePayment: (paymentId: string) => Promise<void>;
}) {
  const [editingPaymentId, setEditingPaymentId] = useState<string | null>(null);
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [label, setLabel] = useState("");
  const [lineItems, setLineItems] = useState<InvoiceLineItem[]>([]);
  const [manualAmount, setManualAmount] = useState("");
  const [discountAmount, setDiscountAmount] = useState("");
  const [taxPercent, setTaxPercent] = useState("");
  const [status, setStatus] = useState<PaymentStatus>("unpaid");
  const [dueDate, setDueDate] = useState("");
  const [paymentInstructions, setPaymentInstructions] = useState("");
  const [invoiceUrl, setInvoiceUrl] = useState("");
  const [notes, setNotes] = useState("");

  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [focusedPaymentId, setFocusedPaymentId] = useState<string | null>(null);
  const [proofPreviewPayment, setProofPreviewPayment] =
    useState<ProjectPayment | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedInstructionsHint, setSavedInstructionsHint] = useState("");

  useEffect(() => {
    const remembered = readSavedBankInstructions();
    setSavedInstructionsHint(remembered);
    if (!editingPaymentId && remembered && !paymentInstructions) {
      setPaymentInstructions(remembered);
    }
    // Jalankan saat inisialisasi project berubah
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  const portalFullUrl = useMemo(() => {
    const rel = `/portal/${project.portal_token}`;
    if (typeof window === "undefined") return rel;
    return `${window.location.origin}${rel}`;
  }, [project.portal_token]);

  const totalContract = projectPayments.reduce((s, p) => s + p.amount, 0);
  const totalPaid = projectPayments
    .filter((p) => p.status === "paid")
    .reduce((s, p) => s + p.amount, 0);
  const totalInvoiced = projectPayments
    .filter((p) => p.status === "invoiced")
    .reduce((s, p) => s + p.amount, 0);
  const totalRemaining = Math.max(0, totalContract - totalPaid);
  const paidPct =
    totalContract > 0 ? Math.round((totalPaid / totalContract) * 100) : 0;

  const activeItems = useMemo(
    () =>
      lineItems.filter(
        (item) => item.description.trim().length > 0 || item.unit_price > 0
      ),
    [lineItems]
  );

  const hasItemizedRows = activeItems.length > 0;

  const liveDraftTotals = useMemo(() => {
    const disc = Math.max(
      0,
      Number(discountAmount.replace(/[^0-9.]/g, "")) || 0
    );
    const tax = Math.min(
      100,
      Math.max(0, Number(taxPercent.replace(/[^0-9.]/g, "")) || 0)
    );
    const fallbackAmt = Math.max(
      0,
      Number(manualAmount.replace(/[^0-9.]/g, "")) || 0
    );

    if (hasItemizedRows) {
      return calculateInvoiceTotals({
        label: label || "Termin",
        amount: 0,
        line_items: activeItems.map((item) => ({
          ...item,
          description: item.description.trim() || "Item Biaya",
        })),
        discount_amount: disc,
        tax_percent: tax,
      });
    }

    const afterDisc = Math.max(0, fallbackAmt - Math.min(fallbackAmt, disc));
    const taxVal = Math.round((afterDisc * tax) / 100);
    return {
      items: [],
      subtotal: fallbackAmt,
      discount: Math.min(fallbackAmt, disc),
      taxableBase: afterDisc,
      taxPercent: tax,
      taxAmount: taxVal,
      total: Math.max(0, Math.round(afterDisc + taxVal)),
    };
  }, [
    activeItems,
    discountAmount,
    hasItemizedRows,
    label,
    manualAmount,
    taxPercent,
  ]);

  const resetBuilder = () => {
    setEditingPaymentId(null);
    setInvoiceNumber("");
    setLabel("");
    setLineItems([]);
    setManualAmount("");
    setDiscountAmount("");
    setTaxPercent("");
    setStatus("unpaid");
    setDueDate("");
    setPaymentInstructions(readSavedBankInstructions());
    setInvoiceUrl("");
    setNotes("");
  };

  const startEditPayment = (pay: ProjectPayment) => {
    setEditingPaymentId(pay.id);
    setInvoiceNumber(pay.invoice_number ?? "");
    setLabel(pay.label);
    const existingItems = Array.isArray(pay.line_items) ? pay.line_items : [];
    setLineItems(existingItems.map((item) => ({ ...item })));
    setManualAmount(existingItems.length === 0 ? String(pay.amount) : "");
    setDiscountAmount(
      pay.discount_amount && pay.discount_amount > 0
        ? String(pay.discount_amount)
        : ""
    );
    setTaxPercent(
      pay.tax_percent && pay.tax_percent > 0 ? String(pay.tax_percent) : ""
    );
    setStatus(pay.status);
    setDueDate(pay.due_date ?? "");
    setPaymentInstructions(
      pay.payment_instructions ?? readSavedBankInstructions()
    );
    setInvoiceUrl(pay.invoice_url ?? "");
    setNotes(pay.notes ?? "");
  };

  const addLineItemRow = (preset?: { description: string; price: number }) => {
    setLineItems((prev) => [
      ...prev,
      {
        id: generateId(),
        description: preset?.description ?? "",
        quantity: 1,
        unit_price: preset?.price ?? 0,
      },
    ]);
  };

  const updateLineItemRow = (
    rowId: string,
    patch: Partial<InvoiceLineItem>
  ) => {
    setLineItems((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, ...patch } : row))
    );
  };

  const removeLineItemRow = (rowId: string) => {
    setLineItems((prev) => prev.filter((row) => row.id !== rowId));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!label.trim()) return;

    const cleanItems = activeItems.map((item) => ({
      id: item.id,
      description: item.description.trim() || "Rincian Biaya",
      quantity:
        Number.isFinite(Number(item.quantity)) && Number(item.quantity) > 0
          ? Number(item.quantity)
          : 1,
      unit_price:
        Number.isFinite(Number(item.unit_price)) && Number(item.unit_price) >= 0
          ? Number(item.unit_price)
          : 0,
    }));

    const finalAmount = liveDraftTotals.total;
    const rawInvoiceUrl = invoiceUrl.trim();
    const normalizedInvoiceUrl = rawInvoiceUrl
      ? /^https?:\/\//i.test(rawInvoiceUrl)
        ? rawInvoiceUrl
        : `https://${rawInvoiceUrl}`
      : null;

    const cleanInstructions = paymentInstructions.trim() || null;
    if (cleanInstructions) {
      saveBankInstructions(cleanInstructions);
      setSavedInstructionsHint(cleanInstructions);
    }

    const cleanInvoiceNo =
      invoiceNumber.trim() || generateNextInvoiceNumber(projectPayments);

    if (editingPaymentId) {
      await updatePayment(editingPaymentId, {
        label: label.trim(),
        amount: finalAmount,
        status,
        due_date: dueDate || null,
        invoice_url: normalizedInvoiceUrl,
        notes: notes.trim() || null,
        invoice_number: cleanInvoiceNo,
        line_items: cleanItems,
        discount_amount: liveDraftTotals.discount,
        tax_percent: liveDraftTotals.taxPercent,
        payment_instructions: cleanInstructions,
      });
    } else {
      await createPayment({
        project_id: project.id,
        label: label.trim(),
        amount: finalAmount,
        currency: "IDR",
        status,
        due_date: dueDate || null,
        invoice_url: normalizedInvoiceUrl,
        notes: notes.trim() || undefined,
        invoice_number: cleanInvoiceNo,
        line_items: cleanItems,
        discount_amount: liveDraftTotals.discount,
        tax_percent: liveDraftTotals.taxPercent,
        payment_instructions: cleanInstructions,
      });
    }

    resetBuilder();
  };

  const handleDuplicatePayment = async (pay: ProjectPayment) => {
    await createPayment({
      project_id: project.id,
      label: `${pay.label} (Salinan)`,
      amount: pay.amount,
      currency: pay.currency,
      status: "unpaid",
      due_date: pay.due_date,
      invoice_url: pay.invoice_url,
      notes: pay.notes ?? undefined,
      invoice_number: generateNextInvoiceNumber(projectPayments),
      line_items: (pay.line_items ?? []).map((item) => ({
        ...item,
        id: generateId(),
      })),
      discount_amount: pay.discount_amount ?? 0,
      tax_percent: pay.tax_percent ?? 0,
      payment_instructions: pay.payment_instructions ?? null,
    });
  };

  const handleCopyWhatsApp = async (pay: ProjectPayment) => {
    const message = buildWhatsAppBillingMessage({
      clientName: project.client_name,
      projectName: project.name,
      payment: pay,
      totalContract,
      totalPaid,
      portalUrl: project.portal_enabled ? portalFullUrl : null,
    });
    try {
      await navigator.clipboard.writeText(message);
      setCopiedId(`wa-${pay.id}`);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Abaikan jika clipboard ditolak
    }
  };

  const focusedPayment = useMemo(
    () => projectPayments.find((p) => p.id === focusedPaymentId) ?? null,
    [projectPayments, focusedPaymentId]
  );

  return (
    <div className="space-y-5">
      {/* 4 Kartu Ringkasan + Progress Pelunasan */}
      <SurfaceCard className="p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-lg bg-black/[0.025] dark:bg-white/[0.035] border border-black/5 dark:border-white/10 space-y-1">
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Total Nilai Proyek
            </p>
            <p className="text-xl font-bold tabular-nums tracking-[-0.02em] text-zinc-950 dark:text-white">
              {formatCurrency(totalContract)}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 space-y-1">
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
              Sudah Lunas
            </p>
            <p className="text-xl font-bold tabular-nums tracking-[-0.02em] text-emerald-700 dark:text-emerald-400">
              {formatCurrency(totalPaid)}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50 space-y-1">
            <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
              Menunggu Transfer
            </p>
            <p className="text-xl font-bold tabular-nums tracking-[-0.02em] text-amber-800 dark:text-amber-300">
              {formatCurrency(totalInvoiced)}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-black/[0.025] dark:bg-white/[0.035] border border-black/5 dark:border-white/10 space-y-1">
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Sisa Tagihan
            </p>
            <p className="text-xl font-bold tabular-nums tracking-[-0.02em] text-zinc-950 dark:text-white">
              {formatCurrency(totalRemaining)}
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
            <span>Progres pelunasan pembayaran</span>
            <span className="font-semibold text-zinc-950 dark:text-white">
              {paidPct}% lunas
            </span>
          </div>
          <SpringProgressBar
            value={paidPct}
            tone={paidPct === 100 ? "emerald" : "blue"}
            label="Progres pelunasan pembayaran"
          />
        </div>
      </SurfaceCard>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Daftar Termin & Invoice */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
              Daftar Termin & Invoice ({projectPayments.length})
            </h2>
            {projectPayments.length > 0 && (
              <SpringButton
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setFocusedPaymentId(null);
                  setInvoiceModalOpen(true);
                }}
              >
                <FileText className="w-3.5 h-3.5" strokeWidth={1.75} />
                Ringkasan Semua Invoice
              </SpringButton>
            )}
          </div>

          {projectPayments.length === 0 ? (
            <EmptyState
              title="Belum ada jadwal termin"
              description="Buat invoice atau jadwal termin DP, Termin 1, hingga Pelunasan di panel sebelah kanan lengkap dengan rincian biayanya."
            />
          ) : (
            projectPayments.map((pay) => {
              const items = Array.isArray(pay.line_items) ? pay.line_items : [];
              const hasBreakdown = items.length > 0;
              const totals = calculateInvoiceTotals(pay);
              const cleanExternalUrl = sanitizeInvoiceHttpUrl(pay.invoice_url);

              return (
                <SurfaceCard key={pay.id} className="p-4 sm:p-5 space-y-3.5">
                  {/* Baris Judul & Nominal */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {pay.invoice_number && (
                          <span className="px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold bg-black/[0.05] dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-300">
                            {pay.invoice_number}
                          </span>
                        )}
                        <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                          {pay.label}
                        </h3>
                        <span
                          className={cn(
                            "px-2.5 py-0.5 rounded-md text-[11px] font-medium",
                            PAYMENT_STATUS_MAP[pay.status].badgeClass
                          )}
                        >
                          {PAYMENT_STATUS_MAP[pay.status].label}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Jatuh tempo: {formatShortDate(pay.due_date)}
                        {pay.status === "paid" && pay.paid_at
                          ? ` · Lunas: ${formatShortDate(pay.paid_at)}`
                          : ""}
                      </p>
                    </div>

                    <p className="text-lg font-bold tabular-nums text-zinc-950 dark:text-white shrink-0">
                      {formatCurrency(pay.amount, pay.currency)}
                    </p>
                  </div>

                  {/* Rincian Item Biaya */}
                  {hasBreakdown && (
                    <div className="rounded-lg bg-black/[0.025] dark:bg-white/[0.035] border border-black/5 dark:border-white/10 p-3 space-y-1.5 text-xs">
                      <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                        Rincian Item Biaya ({items.length})
                      </p>
                      <ul className="space-y-1">
                        {totals.items.map((item) => (
                          <li
                            key={item.id}
                            className="flex items-center justify-between gap-3 text-zinc-700 dark:text-zinc-300"
                          >
                            <span className="truncate">
                              {item.description}{" "}
                              <span className="text-zinc-500 dark:text-zinc-400 tabular-nums">
                                ({item.quantity}x{" "}
                                {formatCurrency(item.unit_price, pay.currency)})
                              </span>
                            </span>
                            <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100 shrink-0">
                              {formatCurrency(
                                item.quantity * item.unit_price,
                                pay.currency
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                      {(totals.discount > 0 || totals.taxPercent > 0) && (
                        <div className="pt-1.5 mt-1.5 border-t border-black/5 dark:border-white/10 flex items-center justify-end gap-3 text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                          {totals.discount > 0 && (
                            <span className="text-emerald-700 dark:text-emerald-400">
                              Diskon:{" "}
                              -{formatCurrency(totals.discount, pay.currency)}
                            </span>
                          )}
                          {totals.taxPercent > 0 && (
                            <span>
                              PPN {totals.taxPercent}%:{" "}
                              {formatCurrency(totals.taxAmount, pay.currency)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Catatan & Rekening */}
                  {(pay.payment_instructions || pay.notes || cleanExternalUrl) && (
                    <div className="space-y-1 text-xs text-zinc-600 dark:text-zinc-400">
                      {pay.payment_instructions && (
                        <p className="truncate">
                          <span className="font-medium text-zinc-700 dark:text-zinc-300">
                            Rekening:
                          </span>{" "}
                          {pay.payment_instructions}
                        </p>
                      )}
                      {pay.notes && <p>Catatan: {pay.notes}</p>}
                      {cleanExternalUrl && (
                        <a
                          href={cleanExternalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#0071E3] hover:underline dark:text-[#0A84FF]"
                        >
                          Dokumen Invoice Eksternal
                          <ExternalLink className="w-3 h-3" strokeWidth={1.75} />
                        </a>
                      )}
                    </div>
                  )}

                  {/* Bukti Transfer dari Client (Jika Dikirim via Portal) */}
                  {pay.transfer_submitted_at && pay.status !== "paid" && (
                    <div className="rounded-lg bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 p-3.5 space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div className="space-y-0.5">
                          <p className="font-semibold text-blue-900 dark:text-blue-200">
                            Bukti Transfer Dikirim Client
                          </p>
                          <p className="text-blue-800/80 dark:text-blue-300/80">
                            Pengirim: {pay.transfer_sender_name || "Client"} ·{" "}
                            {formatShortDate(pay.transfer_submitted_at)}
                          </p>
                        </div>

                        {pay.transfer_proof_url && (
                          <button
                            type="button"
                            onClick={() => setProofPreviewPayment(pay)}
                            className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-zinc-900 border border-blue-200 dark:border-blue-800 text-[#0071E3] dark:text-[#0A84FF] hover:bg-blue-50"
                          >
                            Lihat Bukti Transfer
                          </button>
                        )}
                      </div>

                      {pay.transfer_note && (
                        <p className="text-zinc-700 dark:text-zinc-300">
                          Catatan transfer: {pay.transfer_note}
                        </p>
                      )}

                      <div className="flex items-center gap-2 flex-wrap pt-0.5">
                        <SpringButton
                          type="button"
                          size="sm"
                          variant="primary"
                          onClick={() =>
                            void updatePayment(pay.id, { status: "paid" })
                          }
                          className="min-h-[34px] text-xs"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Verifikasi & Tandai Lunas
                        </SpringButton>
                        <SpringButton
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            void updatePayment(pay.id, {
                              transfer_proof_url: null,
                              transfer_sender_name: null,
                              transfer_note: null,
                              transfer_submitted_at: null,
                            })
                          }
                          className="min-h-[34px] text-xs text-red-600 dark:text-red-400"
                        >
                          Tolak / Minta Kirim Ulang
                        </SpringButton>
                      </div>
                    </div>
                  )}

                  {/* Bar Aksi Cepat */}
                  <div className="pt-2.5 border-t border-black/5 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <SpringButton
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setFocusedPaymentId(pay.id);
                          setInvoiceModalOpen(true);
                        }}
                      >
                        <Receipt className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Lihat Invoice
                      </SpringButton>

                      <SpringButton
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleCopyWhatsApp(pay)}
                      >
                        {copiedId === `wa-${pay.id}` ? (
                          <>
                            <Check
                              className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400"
                              strokeWidth={1.75}
                            />
                            Tersalin
                          </>
                        ) : (
                          <>
                            <MessageSquare
                              className="w-3.5 h-3.5"
                              strokeWidth={1.75}
                            />
                            Salin WA
                          </>
                        )}
                      </SpringButton>

                      {pay.status !== "paid" && (
                        <SpringButton
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            void updatePayment(pay.id, { status: "paid" })
                          }
                          className="text-emerald-700 dark:text-emerald-400"
                        >
                          <CheckCircle2
                            className="w-3.5 h-3.5"
                            strokeWidth={1.75}
                          />
                          Tandai Lunas
                        </SpringButton>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <label htmlFor={`pay-stat-${pay.id}`} className="sr-only">
                        Status pembayaran {pay.label}
                      </label>
                      <CustomSelect
                        id={`pay-stat-${pay.id}`}
                        ariaLabel={`Status pembayaran ${pay.label}`}
                        value={pay.status}
                        onChange={(val) =>
                          void updatePayment(pay.id, {
                            status: val as PaymentStatus,
                          })
                        }
                        align="right"
                        options={[
                          { value: "unpaid", label: "Belum Ditagih" },
                          { value: "invoiced", label: "Menunggu Transfer" },
                          { value: "paid", label: "Lunas" },
                        ]}
                        className="h-[34px] min-w-[148px]"
                      />

                      <motion.button
                        type="button"
                        aria-label={`Edit termin ${pay.label}`}
                        title="Edit termin & rincian item"
                        whileTap={TAP_TACTILE}
                        transition={SPRING_SNAPPY}
                        onClick={() => startEditPayment(pay)}
                        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-zinc-600 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10"
                      >
                        <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </motion.button>

                      <motion.button
                        type="button"
                        aria-label={`Duplikat termin ${pay.label}`}
                        title="Duplikat termin"
                        whileTap={TAP_TACTILE}
                        transition={SPRING_SNAPPY}
                        onClick={() => void handleDuplicatePayment(pay)}
                        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-zinc-600 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10"
                      >
                        <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </motion.button>

                      <motion.button
                        type="button"
                        aria-label={`Hapus termin ${pay.label}`}
                        title="Hapus termin"
                        whileTap={TAP_TACTILE}
                        transition={SPRING_SNAPPY}
                        onClick={() => {
                          if (editingPaymentId === pay.id) resetBuilder();
                          void deletePayment(pay.id);
                        }}
                        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-zinc-500 hover:text-red-600 dark:hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </motion.button>
                    </div>
                  </div>
                </SurfaceCard>
              );
            })
          )}
        </div>

        {/* Builder Pembuat & Editor Invoice / Termin */}
        <SurfaceCard className="lg:col-span-5 p-5 sm:p-6 lg:sticky lg:top-20 h-fit space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              {editingPaymentId
                ? "Edit Termin & Invoice"
                : "Buat Termin & Invoice"}
            </h2>
            {editingPaymentId && (
              <button
                type="button"
                onClick={resetBuilder}
                className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                Batal Edit
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5 space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <label
                    htmlFor="pay-inv-no"
                    className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    Nomor Invoice
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setInvoiceNumber(
                        generateNextInvoiceNumber(projectPayments)
                      )
                    }
                    className="text-[11px] font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline"
                  >
                    Auto
                  </button>
                </div>
                <input
                  id="pay-inv-no"
                  type="text"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  placeholder={generateNextInvoiceNumber(projectPayments)}
                  className="w-full min-h-[42px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-xs font-mono text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
                />
              </div>

              <div className="sm:col-span-7 space-y-1.5">
                <label
                  htmlFor="pay-label"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Nama Termin *
                </label>
                <input
                  id="pay-label"
                  type="text"
                  required
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Contoh: DP 50%, Termin Staging"
                  className="w-full min-h-[42px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
                />
              </div>
            </div>

            {/* Rincian Item Biaya Dinamis */}
            <div className="rounded-lg bg-black/[0.025] dark:bg-white/[0.035] border border-black/5 dark:border-white/10 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#0071E3] dark:text-[#0A84FF]" />
                  Rincian Item Biaya
                </span>
                <button
                  type="button"
                  onClick={() => addLineItemRow()}
                  className="text-xs font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Item
                </button>
              </div>

              {/* Preset Cepat Jasa Web */}
              <div className="flex flex-wrap gap-1.5">
                {ITEM_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      addLineItemRow({
                        description: preset.description,
                        price: preset.price,
                      })
                    }
                    className="px-2 py-1 rounded-md text-[11px] font-medium bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/10 text-zinc-700 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {lineItems.length === 0 ? (
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Klik preset atau &ldquo;Tambah Item&rdquo; untuk memecah biaya
                  (misal Desain Rp 1 jt + Hosting Rp 500 rb) agar otomatis dihitung
                  di invoice.
                </p>
              ) : (
                <div className="space-y-2">
                  {lineItems.map((row, idx) => (
                    <div
                      key={row.id}
                      className="p-2.5 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/10 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                          Item #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeLineItemRow(row.id)}
                          aria-label={`Hapus item ${idx + 1}`}
                          className="text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={row.description}
                        onChange={(e) =>
                          updateLineItemRow(row.id, {
                            description: e.target.value,
                          })
                        }
                        placeholder="Contoh: Pembuatan Landing Page & Form"
                        className="w-full min-h-[36px] px-2.5 rounded-md bg-black/[0.02] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 text-xs text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
                      />
                      <div className="grid grid-cols-12 gap-2 items-center">
                        <div className="col-span-4">
                          <input
                            type="number"
                            min={1}
                            value={row.quantity}
                            onChange={(e) =>
                              updateLineItemRow(row.id, {
                                quantity: Math.max(
                                  1,
                                  Number(e.target.value) || 1
                                ),
                              })
                            }
                            aria-label="Jumlah"
                            className="w-full min-h-[36px] px-2.5 rounded-md bg-black/[0.02] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 text-xs tabular-nums text-zinc-950 dark:text-zinc-50"
                          />
                        </div>
                        <div className="col-span-8">
                          <CurrencyInput
                            size="sm"
                            ariaLabel="Harga satuan"
                            value={row.unit_price || ""}
                            onValueChange={(digits) =>
                              updateLineItemRow(row.id, {
                                unit_price: Math.max(0, Number(digits) || 0),
                              })
                            }
                            placeholder="0"
                            className="bg-black/[0.02] dark:bg-white/[0.04] rounded-md"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end text-[11px] font-semibold tabular-nums text-zinc-600 dark:text-zinc-400">
                        Subtotal:{" "}
                        {formatCurrency(
                          (row.quantity || 1) * (row.unit_price || 0)
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Diskon, Pajak & Total */}
            {!hasItemizedRows && (
              <div className="space-y-1.5">
                <label
                  htmlFor="pay-amount"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Nominal Total (IDR) *
                </label>
                <CurrencyInput
                  id="pay-amount"
                  required={!hasItemizedRows}
                  value={manualAmount}
                  onValueChange={setManualAmount}
                  placeholder="5.000.000"
                  className="h-[42px]"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="pay-discount"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Diskon (IDR)
                </label>
                <CurrencyInput
                  id="pay-discount"
                  size="sm"
                  value={discountAmount}
                  onValueChange={setDiscountAmount}
                  placeholder="0"
                  className="h-[40px]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="pay-tax"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Pajak / PPN (%)
                </label>
                <input
                  id="pay-tax"
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={taxPercent}
                  onChange={(e) => setTaxPercent(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[40px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-xs tabular-nums text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
                />
              </div>
            </div>

            {/* Ringkasan Kalkulasi Otomatis */}
            <div className="rounded-lg bg-black/[0.03] dark:bg-white/[0.05] border border-black/5 dark:border-white/10 p-3 space-y-1 text-xs tabular-nums">
              {hasItemizedRows && (
                <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                  <span>Subtotal Item</span>
                  <span>{formatCurrency(liveDraftTotals.subtotal)}</span>
                </div>
              )}
              {liveDraftTotals.discount > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                  <span>Diskon</span>
                  <span>-{formatCurrency(liveDraftTotals.discount)}</span>
                </div>
              )}
              {liveDraftTotals.taxPercent > 0 && (
                <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                  <span>Pajak ({liveDraftTotals.taxPercent}%)</span>
                  <span>{formatCurrency(liveDraftTotals.taxAmount)}</span>
                </div>
              )}
              <div className="flex justify-between items-center font-bold text-sm text-zinc-950 dark:text-white pt-0.5">
                <span>Total Invoice</span>
                <span>{formatCurrency(liveDraftTotals.total)}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="pay-status"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Status
                </label>
                <CustomSelect
                  id="pay-status"
                  ariaLabel="Status termin"
                  value={status}
                  onChange={(val) => setStatus(val as PaymentStatus)}
                  options={[
                    { value: "unpaid", label: "Belum Ditagih" },
                    { value: "invoiced", label: "Menunggu Transfer" },
                    { value: "paid", label: "Lunas" },
                  ]}
                  className="w-full h-[42px] text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="pay-due"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Jatuh Tempo
                </label>
                <CustomDatePicker
                  id="pay-due"
                  value={dueDate}
                  onChange={setDueDate}
                  className="min-h-[42px]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="pay-instructions"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Instruksi Pembayaran / Rekening
                </label>
                {savedInstructionsHint &&
                  paymentInstructions !== savedInstructionsHint && (
                    <button
                      type="button"
                      onClick={() =>
                        setPaymentInstructions(savedInstructionsHint)
                      }
                      className="text-[11px] font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline"
                    >
                      Pakai Rekening Terakhir
                    </button>
                  )}
              </div>
              <textarea
                id="pay-instructions"
                rows={2}
                value={paymentInstructions}
                onChange={(e) => setPaymentInstructions(e.target.value)}
                placeholder="Contoh: Transfer Bank BCA 1234567890 a.n. Zevora Studio"
                className="w-full p-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-xs text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pay-invoice-url"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                URL Invoice Eksternal (Opsional)
              </label>
              <input
                id="pay-invoice-url"
                type="url"
                value={invoiceUrl}
                onChange={(e) => setInvoiceUrl(e.target.value)}
                placeholder="https://..."
                className="w-full min-h-[40px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-xs text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pay-notes"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Catatan Invoice (Opsional)
              </label>
              <input
                id="pay-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Syarat pencairan atau keterangan tambahan..."
                className="w-full min-h-[40px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-xs text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
              />
            </div>

            <SpringButton type="submit" variant="primary" className="w-full">
              {editingPaymentId
                ? "Simpan Perubahan Invoice"
                : "Simpan Termin & Invoice"}
            </SpringButton>
          </form>
        </SurfaceCard>
      </div>

      {/* Modal Pratinjau Bukti Transfer Client */}
      <AdaptiveSheet
        open={Boolean(proofPreviewPayment)}
        onOpenChange={(open) => {
          if (!open) setProofPreviewPayment(null);
        }}
        title={
          proofPreviewPayment
            ? `Bukti Transfer: ${proofPreviewPayment.label}`
            : "Bukti Transfer"
        }
        description={
          proofPreviewPayment?.transfer_sender_name
            ? `Dari ${proofPreviewPayment.transfer_sender_name}`
            : undefined
        }
        maxWidthClass="max-w-lg"
      >
        {proofPreviewPayment && (
          <div className="space-y-4">
            {proofPreviewPayment.transfer_proof_url &&
            /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(
              proofPreviewPayment.transfer_proof_url
            ) ? (
              <div className="rounded-lg overflow-hidden border border-black/10 dark:border-white/10 bg-zinc-50 dark:bg-zinc-950">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={proofPreviewPayment.transfer_proof_url}
                  alt={`Bukti transfer ${proofPreviewPayment.label}`}
                  className="w-full max-h-[60dvh] object-contain"
                />
              </div>
            ) : proofPreviewPayment.transfer_proof_url &&
              /^https?:\/\//i.test(proofPreviewPayment.transfer_proof_url) ? (
              <a
                href={proofPreviewPayment.transfer_proof_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0071E3] hover:underline dark:text-[#0A84FF]"
              >
                Buka Tautan Bukti Transfer
                <ExternalLink className="w-4 h-4" />
              </a>
            ) : null}

            {proofPreviewPayment.transfer_note && (
              <p className="text-xs text-zinc-600 dark:text-zinc-300">
                Catatan: {proofPreviewPayment.transfer_note}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-black/5 dark:border-white/10">
              <SpringButton
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setProofPreviewPayment(null)}
              >
                Tutup
              </SpringButton>
              {proofPreviewPayment.status !== "paid" && (
                <SpringButton
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={async () => {
                    await updatePayment(proofPreviewPayment.id, {
                      status: "paid",
                    });
                    setProofPreviewPayment(null);
                  }}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Verifikasi & Tandai Lunas
                </SpringButton>
              )}
            </div>
          </div>
        )}
      </AdaptiveSheet>

      {/* Modal Pratinjau Invoice Putih */}
      <AdaptiveSheet
        open={invoiceModalOpen}
        onOpenChange={setInvoiceModalOpen}
        title={
          focusedPayment
            ? `Invoice: ${focusedPayment.label}`
            : `Ringkasan Semua Invoice: ${project.name}`
        }
        description={`Dokumen tagihan untuk ${project.client_name}`}
        maxWidthClass="max-w-3xl"
      >
        <InvoiceDocument
          projectName={project.name}
          clientName={project.client_name}
          payments={projectPayments}
          focusedPayment={focusedPayment}
          portalUrl={project.portal_enabled ? portalFullUrl : null}
          onClose={() => setInvoiceModalOpen(false)}
        />
      </AdaptiveSheet>
    </div>
  );
}
