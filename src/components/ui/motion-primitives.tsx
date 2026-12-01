"use client";

import React from "react";
import { motion, type HTMLMotionProps } from "framer-motion";
import { SPRING_SNAPPY, TAP_TACTILE } from "@/lib/motion";
import { cn, getInitials } from "@/lib/utils";

interface SpringButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "icon";
}

export function SpringButton({
  children,
  variant = "secondary",
  size = "md",
  className,
  disabled,
  type = "button",
  ...props
}: SpringButtonProps) {
  const variantClasses = {
    primary:
      "bg-[#0071E3] text-white hover:bg-[#0062C4] dark:bg-[#0A84FF] dark:text-white dark:hover:bg-[#1E8FFF] shadow-sm",
    secondary:
      "bg-white text-zinc-900 border border-black/10 hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-100 dark:border-white/15 dark:hover:bg-zinc-800",
    ghost:
      "bg-transparent text-zinc-700 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10",
    danger:
      "bg-red-600 text-white hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-500",
  };

  const sizeClasses = {
    sm: "min-h-[38px] px-3.5 py-1.5 text-xs font-medium gap-1.5",
    md: "min-h-[44px] px-4 py-2 text-sm font-medium gap-2",
    icon: "min-h-[44px] min-w-[44px] p-2.5 justify-center",
  };

  return (
    <motion.button
      type={type}
      disabled={disabled}
      whileTap={disabled ? undefined : TAP_TACTILE}
      transition={SPRING_SNAPPY}
      className={cn(
        "inline-flex items-center justify-center rounded-full select-none disabled:opacity-50",
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {children}
    </motion.button>
  );
}

export function SurfaceCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-3xl bg-white dark:bg-zinc-900 border border-black/5 dark:border-white/10",
        className
      )}
    >
      {children}
    </div>
  );
}

interface InteractiveCardProps extends Omit<HTMLMotionProps<"button">, "children"> {
  children: React.ReactNode;
}

export function InteractiveCard({
  children,
  className,
  type = "button",
  ...props
}: InteractiveCardProps) {
  return (
    <motion.button
      type={type}
      whileTap={TAP_TACTILE}
      transition={SPRING_SNAPPY}
      className={cn(
        "w-full text-left rounded-2xl bg-white dark:bg-zinc-900 border border-black/5 dark:border-white/10 hover:border-black/15 dark:hover:border-white/20",
        className
      )}
      {...props}
    >
      {children}
    </motion.button>
  );
}

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  ariaLabel,
  className,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  layoutId: string;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex items-center gap-1 p-1 rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/5 dark:border-white/10 max-w-full overflow-x-auto",
        className
      )}
    >
      {options.map((opt) => {
        const isActive = opt.value === value;
        return (
          <motion.button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            whileTap={TAP_TACTILE}
            transition={SPRING_SNAPPY}
            onClick={() => onChange(opt.value)}
            className={cn(
              "relative min-h-[36px] px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap flex items-center gap-1.5",
              isActive
                ? "text-zinc-950 dark:text-white"
                : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
            )}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-full bg-white dark:bg-zinc-800 shadow-sm border border-black/5 dark:border-white/10"
              />
            )}
            <span className="relative z-10">{opt.label}</span>
            {typeof opt.count === "number" && (
              <span
                className={cn(
                  "relative z-10 text-[11px] tabular-nums px-1.5 py-0.5 rounded-full",
                  isActive
                    ? "bg-black/5 dark:bg-white/10 text-zinc-700 dark:text-zinc-200"
                    : "bg-black/[0.04] dark:bg-white/[0.05] text-zinc-600 dark:text-zinc-400"
                )}
              >
                {opt.count}
              </span>
            )}
          </motion.button>
        );
      })}
    </div>
  );
}

const AVATAR_TONES = [
  "bg-[#0071E3] text-white",
  "bg-zinc-800 text-white dark:bg-zinc-200 dark:text-zinc-950",
  "bg-emerald-700 text-white dark:bg-emerald-500 dark:text-zinc-950",
];

export function AvatarInitials({
  name,
  index = 0,
  size = "md",
  className,
}: {
  name: string;
  index?: number;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const sizeClass = {
    xs: "w-6 h-6 text-[10px]",
    sm: "w-7 h-7 text-[11px]",
    md: "w-9 h-9 text-xs",
    lg: "w-11 h-11 text-sm",
  }[size];

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex items-center justify-center rounded-full font-semibold shrink-0 select-none",
        AVATAR_TONES[Math.abs(index) % AVATAR_TONES.length],
        sizeClass,
        className
      )}
    >
      {getInitials(name)}
    </span>
  );
}

export function SpringProgressBar({
  value,
  tone = "blue",
  label,
}: {
  value: number;
  tone?: "blue" | "emerald" | "amber" | "red";
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const fillClass = {
    blue: "bg-[#0071E3] dark:bg-[#0A84FF]",
    emerald: "bg-emerald-600 dark:bg-emerald-400",
    amber: "bg-amber-500",
    red: "bg-red-600 dark:bg-red-500",
  }[tone];

  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label || "Progres"}
      className="w-full h-2 rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden"
    >
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${clamped}%` }}
        transition={SPRING_SNAPPY}
        className={cn("h-full rounded-full", fillClass)}
      />
    </div>
  );
}
