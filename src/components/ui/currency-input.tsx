"use client";

import React, { useRef } from "react";
import { cn } from "@/lib/utils";

export function extractDigits(raw: string): string {
  const onlyDigits = raw.replace(/\D/g, "").slice(0, 15);
  if (!onlyDigits) return "";
  const trimmedLeading = onlyDigits.replace(/^0+/, "");
  return trimmedLeading || "0";
}

export function formatIdrDigits(
  raw: string | number | null | undefined,
  options?: { showZero?: boolean }
): string {
  if (raw === null || raw === undefined || raw === "") return "";
  const str = typeof raw === "number" ? String(Math.trunc(Math.max(0, raw))) : raw;
  const digits = extractDigits(str);
  if (!digits) return "";
  if (digits === "0" && !options?.showZero) return "";
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export interface CurrencyInputProps {
  id?: string;
  value: string | number;
  onValueChange: (rawDigits: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  prefix?: string;
  size?: "sm" | "md";
  className?: string;
  containerClassName?: string;
}

export function CurrencyInput({
  id,
  value,
  onValueChange,
  placeholder = "0",
  required = false,
  disabled = false,
  ariaLabel,
  prefix = "Rp",
  size = "md",
  className,
  containerClassName,
}: CurrencyInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const formatted = formatIdrDigits(value, { showZero: false });
  const hasDigits = formatted.length > 0;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = e.target.value;
    const caret = e.target.selectionStart ?? rawValue.length;
    const digitsBeforeCaret = rawValue.slice(0, caret).replace(/\D/g, "").length;
    const nextDigits = extractDigits(rawValue);
    const normalizedDigits = nextDigits === "0" ? "" : nextDigits;

    onValueChange(normalizedDigits);

    const nextFormatted = formatIdrDigits(normalizedDigits, {
      showZero: false,
    });
    let targetCaret = nextFormatted.length;
    if (digitsBeforeCaret === 0) {
      targetCaret = 0;
    } else {
      let seenDigits = 0;
      for (let i = 0; i < nextFormatted.length; i += 1) {
        if (/\d/.test(nextFormatted[i])) {
          seenDigits += 1;
        }
        if (seenDigits >= digitsBeforeCaret) {
          targetCaret = i + 1;
          break;
        }
      }
    }

    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        const el = inputRef.current;
        if (el && document.activeElement === el) {
          el.setSelectionRange(targetCaret, targetCaret);
        }
      });
    }
  };

  return (
    <div className={cn("relative flex items-center", containerClassName)}>
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none select-none absolute font-semibold tabular-nums leading-none",
          size === "sm" ? "left-2.5 text-xs" : "left-3.5 text-sm",
          hasDigits
            ? "text-zinc-900 dark:text-zinc-100"
            : "text-zinc-400 dark:text-zinc-500"
        )}
      >
        {prefix}
      </span>
      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        required={required}
        disabled={disabled}
        aria-label={ariaLabel}
        value={formatted}
        onChange={handleChange}
        placeholder={placeholder}
        className={cn(
          "w-full rounded-lg bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 tabular-nums text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500",
          size === "sm"
            ? "h-[36px] pl-8 pr-2.5 text-xs"
            : "h-[42px] pl-10 pr-3.5 text-sm",
          className
        )}
      />
    </div>
  );
}
