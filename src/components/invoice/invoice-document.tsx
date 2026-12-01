"use client";

import React, { useState } from "react";
import { Check, Copy, ExternalLink, Printer } from "lucide-react";
import { SpringButton } from "@/components/ui/motion-primitives";
import type { InvoiceLineItem, PaymentStatus } from "@/types/zevora";
import { cn, formatCurrency, formatShortDate } from "@/lib/utils";

export interface InvoicePaymentLike {
  id: string;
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
  created_at?: string;
}

export interface InvoiceComputedTotals {
  items: InvoiceLineItem[];
  subtotal: number;
  discount: number;
  taxableBase: number;
  taxPercent: number;
  taxAmount: number;
  total: number;
}

export function sanitizeInvoiceHttpUrl(
  url: string | null | undefined
): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

export function calculateInvoiceTotals(
  payment: Pick<
    InvoicePaymentLike,
    "label" | "amount" | "line_items" | "discount_amount" | "tax_percent"
  >
): InvoiceComputedTotals {
  const validItems = Array.isArray(payment.line_items)
    ? payment.line_items.filter((item) => item.description.trim().length > 0)
    : [];

  const items: InvoiceLineItem[] =
    validItems.length > 0
      ? validItems.map((item, idx) => ({
          id: item.id || `item-${idx}`,
          description: item.description.trim(),
          quantity:
            Number.isFinite(Number(item.quantity)) && Number(item.quantity) > 0
              ? Number(item.quantity)
              : 1,
          unit_price:
            Number.isFinite(Number(item.unit_price)) &&
            Number(item.unit_price) >= 0
              ? Number(item.unit_price)
              : 0,
        }))
      : [
          {
            id: "fallback-item",
            description: payment.label,
            quantity: 1,
            unit_price: Math.max(0, Number(payment.amount) || 0),
          },
        ];

  const hasCustomItems = validItems.length > 0;
  const subtotal = hasCustomItems
    ? items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0)
    : Math.max(0, Number(payment.amount) || 0);

  const discount = Math.min(
    subtotal,
    Math.max(0, Number(payment.discount_amount) || 0)
  );
  const taxableBase = Math.max(0, subtotal - discount);
  const taxPercent = Math.min(
    100,
    Math.max(0, Number(payment.tax_percent) || 0)
  );
  const taxAmount = Math.round((taxableBase * taxPercent) / 100);
  const computedTotal = Math.max(0, Math.round(taxableBase + taxAmount));
  const total = hasCustomItems
    ? computedTotal
    : Math.max(0, Number(payment.amount) || 0);

  return {
    items,
    subtotal,
    discount,
    taxableBase,
    taxPercent,
    taxAmount,
    total,
  };
}

export function getInvoiceStampMeta(status: PaymentStatus): {
  label: string;
  className: string;
} {
  if (status === "paid") {
    return {
      label: "LUNAS",
      className: "bg-emerald-50 text-emerald-700 border-emerald-200",
    };
  }
  if (status === "invoiced") {
    return {
      label: "MENUNGGU TRANSFER",
      className: "bg-amber-50 text-amber-800 border-amber-200",
    };
  }
  return {
    label: "BELUM DITAGIH",
    className: "bg-zinc-100 text-zinc-700 border-zinc-200",
  };
}

export function buildWhatsAppBillingMessage({
  clientName,
  projectName,
  payment,
  totalContract,
  totalPaid,
  portalUrl,
}: {
  clientName: string;
  projectName: string;
  payment: InvoicePaymentLike;
  totalContract: number;
  totalPaid: number;
  portalUrl?: string | null;
}): string {
  const currency = payment.currency || "IDR";
  const totals = calculateInvoiceTotals(payment);
  const remaining = Math.max(0, totalContract - totalPaid);
  const invCode = payment.invoice_number?.trim()
    ? `${payment.invoice_number.trim()} (${payment.label})`
    : payment.label;

  const lines: string[] = [
    `Halo ${clientName},`,
    `Berikut rincian tagihan dari *Zevora Studio* untuk proyek *${projectName}*:`,
    "",
    `*Invoice:* ${invCode}`,
    `Jatuh tempo: ${formatShortDate(payment.due_date)}`,
    "",
    "*Rincian Biaya:*",
  ];

  totals.items.forEach((item, idx) => {
    const rowTotal = item.quantity * item.unit_price;
    lines.push(
      `${idx + 1}. ${item.description} (${item.quantity}x ${formatCurrency(item.unit_price, currency)}) = ${formatCurrency(rowTotal, currency)}`
    );
  });

  if (totals.discount > 0) {
    lines.push(`Diskon: -${formatCurrency(totals.discount, currency)}`);
  }
  if (totals.taxPercent > 0) {
    lines.push(
      `PPN (${totals.taxPercent}%): ${formatCurrency(totals.taxAmount, currency)}`
    );
  }

  lines.push(`*Total Invoice Ini: ${formatCurrency(payment.amount, currency)}*`);
  lines.push("");
  lines.push("*Ringkasan Pembayaran Proyek:*");
  lines.push(`- Total Kontrak: ${formatCurrency(totalContract, currency)}`);
  lines.push(`- Sudah Dibayar: ${formatCurrency(totalPaid, currency)}`);
  lines.push(
    `- Sisa Kekurangan: ${remaining > 0 ? formatCurrency(remaining, currency) : "Lunas"}`
  );

  if (payment.payment_instructions?.trim()) {
    lines.push("");
    lines.push("*Informasi Pembayaran:*");
    lines.push(payment.payment_instructions.trim());
  }

  if (payment.notes?.trim()) {
    lines.push("");
    lines.push(`Catatan: ${payment.notes.trim()}`);
  }

  if (portalUrl) {
    lines.push("");
    lines.push(`Pantau progres & invoice proyek di: ${portalUrl}`);
  }

  return lines.join("\n");
}

export function InvoiceDocument({
  projectName,
  clientName,
  payments,
  focusedPayment,
  portalUrl,
  onClose,
}: {
  projectName: string;
  clientName: string;
  payments: InvoicePaymentLike[];
  focusedPayment: InvoicePaymentLike | null;
  portalUrl?: string | null;
  onClose?: () => void;
}) {
  const [copiedSummary, setCopiedSummary] = useState(false);

  const primaryCurrency =
    focusedPayment?.currency || payments[0]?.currency || "IDR";
  const totalContract = payments.reduce((sum, p) => sum + p.amount, 0);
  const totalPaid = payments
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + p.amount, 0);
  const totalRemaining = Math.max(0, totalContract - totalPaid);

  const singleTotals = focusedPayment
    ? calculateInvoiceTotals(focusedPayment)
    : null;

  const stamp = focusedPayment
    ? getInvoiceStampMeta(focusedPayment.status)
    : totalRemaining === 0 && payments.length > 0
      ? {
          label: "LUNAS KESELURUHAN",
          className: "bg-emerald-50 text-emerald-700 border-emerald-200",
        }
      : {
          label: `${payments.length} TERMIN`,
          className: "bg-blue-50 text-blue-700 border-blue-200",
        };

  const invoiceNumberDisplay = focusedPayment
    ? focusedPayment.invoice_number?.trim() ||
      `INV-${focusedPayment.id.slice(0, 6).toUpperCase()}`
    : `REKAP-${payments.length}-TERMIN`;

  const activeInstructions =
    focusedPayment?.payment_instructions?.trim() ||
    payments.find((p) => p.payment_instructions?.trim())
      ?.payment_instructions?.trim() ||
    null;

  const activeNotes = focusedPayment?.notes?.trim() || null;
  const externalInvoiceUrl = focusedPayment
    ? sanitizeInvoiceHttpUrl(focusedPayment.invoice_url)
    : null;

  const handleCopyBillingText = async () => {
    const text = focusedPayment
      ? buildWhatsAppBillingMessage({
          clientName,
          projectName,
          payment: focusedPayment,
          totalContract,
          totalPaid,
          portalUrl,
        })
      : [
          `Ringkasan Invoice Zevora Studio - ${projectName} (${clientName})`,
          ...payments.map(
            (p, i) =>
              `${i + 1}. ${p.invoice_number ? `[${p.invoice_number}] ` : ""}${p.label}: ${formatCurrency(p.amount, p.currency)} (${getInvoiceStampMeta(p.status).label})`
          ),
          `Total Proyek: ${formatCurrency(totalContract, primaryCurrency)}`,
          `Sudah Dibayar: ${formatCurrency(totalPaid, primaryCurrency)}`,
          `Kekurangan: ${totalRemaining > 0 ? formatCurrency(totalRemaining, primaryCurrency) : "Lunas"}`,
        ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 1800);
    } catch {
      // Abaikan jika clipboard diblokir
    }
  };

  return (
    <div className="space-y-4">
      {/* Lembar Invoice Putih Studio */}
      <div
        data-invoice-printable="true"
        className="bg-white text-zinc-900 border border-zinc-200 rounded-xl shadow-sm p-6 sm:p-8 space-y-6"
      >
        {/* Header Studio & Nomor Invoice */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-zinc-200">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-lg bg-zinc-950 text-white inline-flex items-center justify-center text-base font-bold shrink-0">
              Z
            </span>
            <div className="space-y-0.5">
              <p className="text-base font-bold tracking-tight text-zinc-950">
                Zevora Studio
              </p>
              <p className="text-xs text-zinc-500">
                Web & Digital Product Studio
              </p>
            </div>
          </div>

          <div className="sm:text-right space-y-1.5">
            <div className="flex sm:justify-end items-center gap-2 flex-wrap">
              <span className="text-lg font-bold tracking-wider text-zinc-950 uppercase">
                INVOICE
              </span>
              <span
                className={cn(
                  "px-2.5 py-0.5 rounded-md text-[11px] font-semibold border",
                  stamp.className
                )}
              >
                {stamp.label}
              </span>
            </div>
            <p className="text-xs font-mono font-medium text-zinc-700">
              {invoiceNumberDisplay}
            </p>
            {focusedPayment && (
              <p className="text-xs font-medium text-zinc-600">
                {focusedPayment.label}
              </p>
            )}
          </div>
        </div>

        {/* Metadata Tagihan */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-5 border-b border-zinc-200 text-xs">
          <div className="space-y-1 sm:col-span-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Ditagihkan Kepada
            </p>
            <p className="text-sm font-bold text-zinc-950">{clientName}</p>
            <p className="text-xs text-zinc-600">Proyek: {projectName}</p>
          </div>

          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Tanggal Terbit
            </p>
            <p className="text-xs font-semibold text-zinc-900">
              {focusedPayment?.created_at
                ? formatShortDate(focusedPayment.created_at)
                : payments[0]?.created_at
                  ? formatShortDate(payments[0].created_at)
                  : "Sesuai Jadwal"}
            </p>
            {focusedPayment?.status === "paid" && focusedPayment.paid_at && (
              <p className="text-[11px] text-emerald-700 font-medium">
                Dibayar: {formatShortDate(focusedPayment.paid_at)}
              </p>
            )}
          </div>

          <div className="space-y-1 sm:text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Jatuh Tempo
            </p>
            <p className="text-xs font-semibold text-zinc-900">
              {focusedPayment
                ? formatShortDate(focusedPayment.due_date)
                : "Sesuai Jadwal Termin"}
            </p>
          </div>
        </div>

        {/* Tabel Rincian Biaya */}
        {focusedPayment && singleTotals ? (
          <div className="space-y-4">
            <div className="overflow-x-auto rounded-lg border border-zinc-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-600">
                    <th className="py-2.5 px-3 font-semibold w-10">No</th>
                    <th className="py-2.5 px-3 font-semibold">
                      Rincian Pekerjaan / Biaya
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-center w-14">
                      Qty
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">
                      Harga Satuan
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {singleTotals.items.map((item, idx) => (
                    <tr key={item.id}>
                      <td className="py-3 px-3 text-zinc-500 tabular-nums align-top">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-3 font-medium text-zinc-900 align-top">
                        {item.description}
                      </td>
                      <td className="py-3 px-3 text-center text-zinc-700 tabular-nums align-top">
                        {item.quantity}
                      </td>
                      <td className="py-3 px-3 text-right text-zinc-700 tabular-nums whitespace-nowrap align-top">
                        {formatCurrency(item.unit_price, primaryCurrency)}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-zinc-950 tabular-nums whitespace-nowrap align-top">
                        {formatCurrency(
                          item.quantity * item.unit_price,
                          primaryCurrency
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end">
              <div className="w-full sm:w-72 space-y-1.5 text-xs tabular-nums">
                <div className="flex items-center justify-between text-zinc-600 px-3">
                  <span>Subtotal Item</span>
                  <span className="font-medium text-zinc-900">
                    {formatCurrency(singleTotals.subtotal, primaryCurrency)}
                  </span>
                </div>
                {singleTotals.discount > 0 && (
                  <div className="flex items-center justify-between text-emerald-700 px-3">
                    <span>Diskon</span>
                    <span className="font-medium">
                      -{formatCurrency(singleTotals.discount, primaryCurrency)}
                    </span>
                  </div>
                )}
                {singleTotals.taxPercent > 0 && (
                  <div className="flex items-center justify-between text-zinc-600 px-3">
                    <span>Pajak / PPN ({singleTotals.taxPercent}%)</span>
                    <span className="font-medium text-zinc-900">
                      {formatCurrency(singleTotals.taxAmount, primaryCurrency)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-zinc-100 text-sm font-bold text-zinc-950">
                  <span>Total Invoice Ini</span>
                  <span>
                    {formatCurrency(focusedPayment.amount, primaryCurrency)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-zinc-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-600">
                  <th className="py-2.5 px-3 font-semibold">
                    Termin & Rincian Item
                  </th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                    Jatuh Tempo
                  </th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold text-right">
                    Nominal
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {payments.map((pay) => {
                  const payTotals = calculateInvoiceTotals(pay);
                  const hasExplicitItems =
                    Array.isArray(pay.line_items) && pay.line_items.length > 0;
                  const payStamp = getInvoiceStampMeta(pay.status);
                  return (
                    <tr key={pay.id}>
                      <td className="py-3 px-3 align-top space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          {pay.invoice_number && (
                            <span className="px-1.5 py-0.5 rounded-md bg-zinc-100 text-zinc-700 font-mono text-[10px] font-semibold">
                              {pay.invoice_number}
                            </span>
                          )}
                          <span className="font-semibold text-zinc-950">
                            {pay.label}
                          </span>
                        </div>

                        {hasExplicitItems && (
                          <ul className="pl-3 border-l-2 border-zinc-200 space-y-0.5 text-[11px] text-zinc-600">
                            {payTotals.items.map((item) => (
                              <li
                                key={item.id}
                                className="flex items-center justify-between gap-3"
                              >
                                <span>
                                  {item.description} ({item.quantity}x)
                                </span>
                                <span className="tabular-nums font-medium text-zinc-800 whitespace-nowrap">
                                  {formatCurrency(
                                    item.quantity * item.unit_price,
                                    pay.currency
                                  )}
                                </span>
                              </li>
                            ))}
                            {payTotals.discount > 0 && (
                              <li className="flex items-center justify-between gap-3 text-emerald-700">
                                <span>Diskon</span>
                                <span className="tabular-nums whitespace-nowrap">
                                  -{formatCurrency(payTotals.discount, pay.currency)}
                                </span>
                              </li>
                            )}
                            {payTotals.taxPercent > 0 && (
                              <li className="flex items-center justify-between gap-3">
                                <span>PPN ({payTotals.taxPercent}%)</span>
                                <span className="tabular-nums whitespace-nowrap">
                                  {formatCurrency(payTotals.taxAmount, pay.currency)}
                                </span>
                              </li>
                            )}
                          </ul>
                        )}

                        {pay.notes && (
                          <p className="text-[11px] text-zinc-500">
                            {pay.notes}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top text-zinc-600 whitespace-nowrap">
                        {formatShortDate(pay.due_date)}
                      </td>
                      <td className="py-3 px-3 align-top">
                        <span
                          className={cn(
                            "inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold border whitespace-nowrap",
                            payStamp.className
                          )}
                        >
                          {payStamp.label}
                        </span>
                      </td>
                      <td className="py-3 px-3 align-top text-right font-bold tabular-nums text-zinc-950 whitespace-nowrap">
                        {formatCurrency(pay.amount, pay.currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Ringkasan Total Proyek & Sisa Pembayaran */}
        <div className="rounded-lg bg-zinc-50 border border-zinc-200 p-4 space-y-2 text-xs tabular-nums">
          <div className="flex items-center justify-between text-zinc-600">
            <span>Total Nilai Proyek</span>
            <span className="font-semibold text-zinc-950">
              {formatCurrency(totalContract, primaryCurrency)}
            </span>
          </div>
          <div className="flex items-center justify-between text-emerald-700">
            <span>Sudah Dibayar (Lunas)</span>
            <span className="font-semibold">
              {formatCurrency(totalPaid, primaryCurrency)}
            </span>
          </div>
          <div className="pt-2 border-t border-zinc-200 flex items-center justify-between text-sm font-bold text-zinc-950">
            <span>Sisa / Kekurangan Pembayaran</span>
            <span
              className={
                totalRemaining > 0 ? "text-amber-700" : "text-emerald-700"
              }
            >
              {totalRemaining > 0
                ? formatCurrency(totalRemaining, primaryCurrency)
                : "Lunas"}
            </span>
          </div>
        </div>

        {/* Instruksi Pembayaran & Catatan */}
        {(activeInstructions || activeNotes) && (
          <div className="rounded-lg border border-zinc-200 bg-white p-4 space-y-2 text-xs">
            {activeInstructions && (
              <div className="space-y-0.5">
                <p className="font-semibold text-zinc-800">
                  Informasi Pembayaran / Rekening Tujuan
                </p>
                <p className="text-zinc-600 whitespace-pre-line">
                  {activeInstructions}
                </p>
              </div>
            )}
            {activeNotes && (
              <div
                className={cn(
                  "space-y-0.5",
                  activeInstructions && "pt-2 border-t border-zinc-100"
                )}
              >
                <p className="font-semibold text-zinc-800">Catatan</p>
                <p className="text-zinc-600">{activeNotes}</p>
              </div>
            )}
          </div>
        )}

        <div className="pt-2 border-t border-zinc-200 flex items-center justify-between gap-2 text-[11px] text-zinc-500">
          <span>Dikelola oleh Zevora Studio Workspace</span>
          <span>Dokumen tagihan resmi proyek</span>
        </div>
      </div>

      {/* Bar Aksi Modal (Tidak Ikut Dicetak) */}
      <div className="print:hidden flex items-center justify-between gap-2 flex-wrap pt-1">
        <div className="flex items-center gap-2 flex-wrap">
          {externalInvoiceUrl && (
            <a
              href={externalInvoiceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] px-3.5 rounded-lg bg-black/[0.05] hover:bg-black/10 dark:bg-white/[0.08] dark:hover:bg-white/15 text-xs font-medium text-zinc-900 dark:text-zinc-100 inline-flex items-center gap-1.5"
            >
              Buka Dokumen Invoice
              <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} />
            </a>
          )}
          <SpringButton
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void handleCopyBillingText()}
          >
            {copiedSummary ? (
              <>
                <Check
                  className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                Salin Ringkasan Tagihan
              </>
            )}
          </SpringButton>
        </div>

        <div className="flex items-center gap-2">
          <SpringButton
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => window.print()}
          >
            <Printer className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            Cetak / Simpan PDF
          </SpringButton>
          {onClose && (
            <SpringButton
              type="button"
              variant="primary"
              size="sm"
              onClick={onClose}
            >
              Tutup
            </SpringButton>
          )}
        </div>
      </div>
    </div>
  );
}
