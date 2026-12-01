"use client";

import React, { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import {
  SpringButton,
  SurfaceCard,
} from "@/components/ui/motion-primitives";
import {
  FINANCE_CATEGORY_MAP,
  type FinanceCategory,
  type FinanceTransaction,
  type ProjectPayment,
} from "@/types/zevora";
import { cn, formatCurrency } from "@/lib/utils";

const MONTH_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

export function formatCompactIdr(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs === 0) return "0";
  if (abs >= 1_000_000_000) {
    const num = (abs / 1_000_000_000).toFixed(1).replace(/\.0$/, "");
    return `${sign}${num.replace(".", ",")} M`;
  }
  if (abs >= 1_000_000) {
    const num = (abs / 1_000_000).toFixed(1).replace(/\.0$/, "");
    return `${sign}${num.replace(".", ",")} jt`;
  }
  if (abs >= 1_000) {
    const num = Math.round(abs / 1_000);
    return `${sign}${num} rb`;
  }
  return `${sign}${abs}`;
}

function getPaymentEffectiveDate(pay: ProjectPayment): string {
  if (pay.paid_at) return pay.paid_at.slice(0, 10);
  if (pay.due_date) return pay.due_date;
  return pay.created_at.slice(0, 10);
}

export function BalanceSparkline({
  points,
}: {
  points: { label: string; value: number }[];
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const safePoints =
    points.length >= 2
      ? points
      : [
          { label: "Awal", value: 0 },
          { label: "Saat ini", value: points[0]?.value ?? 0 },
        ];

  const width = 160;
  const height = 56;
  const padX = 6;
  const padY = 8;

  const values = safePoints.map((p) => p.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = Math.max(1, maxVal - minVal);

  const coords = safePoints.map((pt, idx) => {
    const x =
      padX +
      (idx / Math.max(1, safePoints.length - 1)) * (width - padX * 2);
    const y =
      height -
      padY -
      ((pt.value - minVal) / span) * (height - padY * 2);
    return { x, y, ...pt };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(" ");

  const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${height} L${coords[0].x.toFixed(1)},${height} Z`;

  const activePoint = hoverIdx !== null ? coords[hoverIdx] : null;

  return (
    <div className="relative w-36 sm:w-40 shrink-0">
      {activePoint && (
        <div className="absolute -top-7 right-0 z-10 whitespace-nowrap rounded-md bg-zinc-950 px-2 py-0.5 text-[10px] font-medium tabular-nums text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-950">
          {activePoint.label}: {formatCompactIdr(activePoint.value)}
        </div>
      )}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-14 overflow-visible"
        role="img"
        aria-label="Grafik tren saldo kas studio"
      >
        <defs>
          <linearGradient id="zevora-sparkline-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0071E3" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#0071E3" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#zevora-sparkline-fill)" />
        <path
          d={linePath}
          fill="none"
          stroke="#0071E3"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="dark:stroke-[#0A84FF]"
        />
        {coords.map((c, idx) => (
          <g key={c.label}>
            <circle
              cx={c.x}
              cy={c.y}
              r={hoverIdx === idx ? 3.5 : 2}
              className={cn(
                "transition-opacity",
                hoverIdx === idx
                  ? "fill-[#0071E3] dark:fill-[#0A84FF] opacity-100"
                  : "fill-[#0071E3] opacity-0"
              )}
            />
            <rect
              x={c.x - 8}
              y={0}
              width={16}
              height={height}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
            />
          </g>
        ))}
      </svg>
    </div>
  );
}

export function SavingRateRing({
  percentage,
  goal = 30,
}: {
  percentage: number;
  goal?: number;
}) {
  const clamped = Math.max(0, Math.min(100, percentage));
  const progressRatio = Math.min(1, clamped / Math.max(1, goal));
  const size = 34;
  const stroke = 3.5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progressRatio);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="-rotate-90 shrink-0"
      aria-hidden="true"
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={stroke}
        className="text-black/[0.08] dark:text-white/[0.12]"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
        className="text-[#0071E3] dark:text-[#0A84FF]"
      />
    </svg>
  );
}

interface MonthlyBarBucket {
  monthIndex: number;
  label: string;
  income: number;
  expense: number;
}

export function CashflowOverviewChart({
  payments,
  transactions,
}: {
  payments: ProjectPayment[];
  transactions: FinanceTransaction[];
}) {
  const currentYear = new Date().getFullYear();

  const availableYears = useMemo(() => {
    const years = new Set<number>([currentYear]);
    for (const pay of payments) {
      const yr = Number(getPaymentEffectiveDate(pay).slice(0, 4));
      if (yr >= 2020 && yr <= 2100) years.add(yr);
    }
    for (const trx of transactions) {
      const yr = Number(trx.transaction_date.slice(0, 4));
      if (yr >= 2020 && yr <= 2100) years.add(yr);
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [payments, transactions, currentYear]);

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [rangeMonths, setRangeMonths] = useState<12 | 6>(12);
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);

  const buckets = useMemo<MonthlyBarBucket[]>(() => {
    const months: MonthlyBarBucket[] = MONTH_SHORT_ID.map((label, idx) => ({
      monthIndex: idx,
      label,
      income: 0,
      expense: 0,
    }));

    for (const pay of payments) {
      if (pay.status !== "paid") continue;
      const dateStr = getPaymentEffectiveDate(pay);
      const yr = Number(dateStr.slice(0, 4));
      const mo = Number(dateStr.slice(5, 7)) - 1;
      if (yr === selectedYear && mo >= 0 && mo < 12) {
        months[mo].income += pay.amount;
      }
    }

    for (const trx of transactions) {
      if (trx.status !== "completed") continue;
      const yr = Number(trx.transaction_date.slice(0, 4));
      const mo = Number(trx.transaction_date.slice(5, 7)) - 1;
      if (yr === selectedYear && mo >= 0 && mo < 12) {
        if (trx.type === "income") {
          months[mo].income += trx.amount;
        } else {
          months[mo].expense += trx.amount;
        }
      }
    }

    if (rangeMonths === 6) {
      const currentMonth = new Date().getMonth();
      const startIdx =
        selectedYear === currentYear ? Math.max(0, currentMonth - 5) : 6;
      return months.slice(startIdx, startIdx + 6);
    }

    return months;
  }, [payments, transactions, selectedYear, rangeMonths, currentYear]);

  const periodIncome = useMemo(
    () => buckets.reduce((sum, b) => sum + b.income, 0),
    [buckets]
  );
  const periodExpense = useMemo(
    () => buckets.reduce((sum, b) => sum + b.expense, 0),
    [buckets]
  );
  const periodNet = periodIncome - periodExpense;
  const marginPct =
    periodIncome > 0
      ? Math.round((periodNet / periodIncome) * 1000) / 10
      : 0;

  const maxStacked = useMemo(() => {
    const rawMax = Math.max(...buckets.map((b) => b.income + b.expense), 0);
    if (rawMax <= 0) return 1_000_000;
    return Math.ceil(rawMax * 1.15);
  }, [buckets]);

  const hasData = periodIncome > 0 || periodExpense > 0;
  const yTicks = [1, 0.75, 0.5, 0.25, 0].map((ratio) =>
    Math.round(maxStacked * ratio)
  );

  return (
    <SurfaceCard className="h-full p-5 sm:p-6 flex flex-col justify-between gap-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
            Arus Kas Bulanan
          </h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Total Pemasukan Periode Ini
          </p>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-2xl font-bold tabular-nums tracking-[-0.02em] text-zinc-950 dark:text-white">
              {formatCurrency(periodIncome)}
            </span>
            {periodIncome > 0 && (
              <span
                className={cn(
                  "px-2 py-0.5 rounded-md text-[11px] font-semibold tabular-nums",
                  periodNet >= 0
                    ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300"
                )}
              >
                {marginPct >= 0 ? "+" : ""}
                {marginPct}% bersih
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:items-end gap-2.5">
          <div className="flex items-center gap-2">
            <label htmlFor="cashflow-year" className="sr-only">
              Pilih tahun arus kas
            </label>
            <select
              id="cashflow-year"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="min-h-[36px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-xs font-medium text-zinc-900 dark:text-zinc-100 tabular-nums"
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>

            <label htmlFor="cashflow-range" className="sr-only">
              Rentang bulan
            </label>
            <select
              id="cashflow-range"
              value={rangeMonths}
              onChange={(e) =>
                setRangeMonths(Number(e.target.value) === 6 ? 6 : 12)
              }
              className="min-h-[36px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-xs font-medium text-zinc-900 dark:text-zinc-100"
            >
              <option value={12}>12 Bulan</option>
              <option value={6}>6 Bulan</option>
            </select>
          </div>

          <div className="flex items-center gap-4 text-xs font-medium text-zinc-600 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full bg-[#0071E3] dark:bg-[#0A84FF]"
                aria-hidden="true"
              />
              Pemasukan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full bg-sky-400"
                aria-hidden="true"
              />
              Pengeluaran
            </span>
          </div>
        </div>
      </div>

      {!hasData ? (
        <div className="rounded-lg border border-dashed border-black/10 dark:border-white/10 p-8 text-center space-y-1.5">
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
            Belum ada mutasi kas di tahun {selectedYear}
          </p>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Tandai termin sebagai Lunas atau catat transaksi pemasukan/pengeluaran
            untuk melihat grafik arus kas bulanan.
          </p>
        </div>
      ) : (
        <div className="pt-2">
          <div className="flex gap-3">
            {/* Y-Axis Labels */}
            <div className="flex flex-col justify-between h-52 pb-6 text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400 text-right shrink-0 w-11">
              {yTicks.map((tick, idx) => (
                <span key={idx}>{formatCompactIdr(tick)}</span>
              ))}
            </div>

            {/* Plot Area */}
            <div className="relative flex-1 h-52 pb-6">
              {/* Grid lines */}
              <div className="absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between pointer-events-none">
                {yTicks.map((_, idx) => (
                  <div
                    key={idx}
                    className="border-b border-black/[0.06] dark:border-white/[0.07]"
                  />
                ))}
              </div>

              {/* Bars */}
              <div
                className="relative z-10 h-full grid gap-1.5 sm:gap-3 items-end"
                style={{
                  gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))`,
                }}
              >
                {buckets.map((bucket) => {
                  const total = bucket.income + bucket.expense;
                  const totalPct = Math.min(
                    100,
                    Math.round((total / maxStacked) * 1000) / 10
                  );
                  const expenseShare =
                    total > 0 ? (bucket.expense / total) * 100 : 0;
                  const incomeShare =
                    total > 0 ? (bucket.income / total) * 100 : 0;
                  const isHovered = hoveredMonth === bucket.monthIndex;

                  return (
                    <div
                      key={bucket.monthIndex}
                      onMouseEnter={() => setHoveredMonth(bucket.monthIndex)}
                      onMouseLeave={() => setHoveredMonth(null)}
                      className="relative h-full flex flex-col justify-end items-center group"
                    >
                      {isHovered && total > 0 && (
                        <div className="absolute bottom-full mb-2 z-20 w-40 rounded-lg bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950 p-2.5 shadow-lg text-[11px] space-y-1 pointer-events-none">
                          <p className="font-semibold">
                            {bucket.label} {selectedYear}
                          </p>
                          <div className="flex items-center justify-between tabular-nums">
                            <span className="opacity-80">Masuk:</span>
                            <span className="font-semibold">
                              {formatCompactIdr(bucket.income)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between tabular-nums">
                            <span className="opacity-80">Keluar:</span>
                            <span className="font-semibold">
                              {formatCompactIdr(bucket.expense)}
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="w-full max-w-[24px] h-full flex items-end justify-center">
                        {total > 0 ? (
                          <div
                            style={{ height: `${Math.max(4, totalPct)}%` }}
                            className="w-full rounded-t-md rounded-b-sm overflow-hidden flex flex-col justify-end bg-black/[0.03] dark:bg-white/[0.04]"
                          >
                            {bucket.income > 0 && (
                              <div
                                style={{ height: `${incomeShare}%` }}
                                className="w-full bg-[#0071E3] dark:bg-[#0A84FF] transition-opacity group-hover:opacity-90"
                              />
                            )}
                            {bucket.expense > 0 && (
                              <div
                                style={{ height: `${expenseShare}%` }}
                                className="w-full bg-sky-400 dark:bg-sky-400/90 transition-opacity group-hover:opacity-90"
                              />
                            )}
                          </div>
                        ) : (
                          <div className="w-full h-1 rounded-sm bg-black/[0.05] dark:bg-white/[0.06]" />
                        )}
                      </div>

                      <span className="absolute -bottom-6 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        {bucket.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </SurfaceCard>
  );
}

export function SpendingBreakdownCard({
  transactions,
  onAddExpense,
}: {
  transactions: FinanceTransaction[];
  onAddExpense: () => void;
}) {
  const [period, setPeriod] = useState<"all" | "year" | "month">("all");

  const filteredExpenses = useMemo(() => {
    const now = new Date();
    const curYear = String(now.getFullYear());
    const curMonth = `${curYear}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    return transactions.filter((trx) => {
      if (trx.type !== "expense" || trx.status !== "completed") return false;
      if (period === "year") {
        return trx.transaction_date.startsWith(curYear);
      }
      if (period === "month") {
        return trx.transaction_date.startsWith(curMonth);
      }
      return true;
    });
  }, [transactions, period]);

  const breakdown = useMemo(() => {
    const totals = new Map<FinanceCategory, number>();
    let grandTotal = 0;

    for (const trx of filteredExpenses) {
      totals.set(trx.category, (totals.get(trx.category) || 0) + trx.amount);
      grandTotal += trx.amount;
    }

    const items = Array.from(totals.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        pct: grandTotal > 0 ? Math.round((amount / grandTotal) * 100) : 0,
        meta: FINANCE_CATEGORY_MAP[category] ?? FINANCE_CATEGORY_MAP.other,
      }))
      .sort((a, b) => b.amount - a.amount);

    return { items, grandTotal };
  }, [filteredExpenses]);

  return (
    <SurfaceCard className="h-full p-5 sm:p-6 flex flex-col justify-between gap-5">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
            Distribusi Pengeluaran
          </h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">Total</p>
          <p className="text-2xl font-bold tabular-nums tracking-[-0.02em] text-zinc-950 dark:text-white">
            {formatCurrency(breakdown.grandTotal)}
          </p>
        </div>

        <div>
          <label htmlFor="spending-period" className="sr-only">
            Periode pengeluaran
          </label>
          <select
            id="spending-period"
            value={period}
            onChange={(e) =>
              setPeriod(e.target.value as "all" | "year" | "month")
            }
            className="min-h-[36px] px-3 rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-xs font-medium text-zinc-900 dark:text-zinc-100"
          >
            <option value="all">Semua</option>
            <option value="year">Tahun Ini</option>
            <option value="month">Bulan Ini</option>
          </select>
        </div>
      </div>

      {breakdown.items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-black/10 dark:border-white/10 p-6 text-center space-y-2.5">
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Belum ada pengeluaran tercatat pada periode ini.
          </p>
          <SpringButton size="sm" variant="secondary" onClick={onAddExpense}>
            <Plus className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            Catat Pengeluaran
          </SpringButton>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Segmented horizontal stacked bar */}
          <div
            className="w-full h-5 rounded-md overflow-hidden flex gap-0.5 bg-black/[0.04] dark:bg-white/[0.06]"
            role="img"
            aria-label="Grafik proporsi kategori pengeluaran"
          >
            {breakdown.items.map((item) => {
              const widthPct =
                breakdown.grandTotal > 0
                  ? (item.amount / breakdown.grandTotal) * 100
                  : 0;
              return (
                <div
                  key={item.category}
                  style={{ width: `${Math.max(3, widthPct)}%` }}
                  title={`${item.meta.label}: ${formatCurrency(item.amount)} (${item.pct}%)`}
                  className={cn("h-full", item.meta.barClass)}
                />
              );
            })}
          </div>

          {/* 2-Column Legend */}
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {breakdown.items.map((item) => (
              <li
                key={item.category}
                className="flex items-center justify-between gap-2 text-xs p-2 rounded-lg bg-black/[0.02] dark:bg-white/[0.03]"
              >
                <span className="inline-flex items-center gap-2 min-w-0 text-zinc-700 dark:text-zinc-300">
                  <span
                    className={cn(
                      "w-2.5 h-2.5 rounded-full shrink-0",
                      item.meta.dotClass
                    )}
                    aria-hidden="true"
                  />
                  <span className="truncate font-medium">{item.meta.label}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-zinc-950 dark:text-zinc-100">
                  {formatCompactIdr(item.amount)} ({item.pct}%)
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </SurfaceCard>
  );
}
