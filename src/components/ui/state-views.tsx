"use client";

import React from "react";
import { AlertCircle, Inbox, Loader2, RefreshCw } from "lucide-react";
import { SpringButton, SurfaceCard } from "@/components/ui/motion-primitives";

export function LoadingState({
  label = "Memuat data workspace Zevora...",
}: {
  label?: string;
}) {
  return (
    <SurfaceCard className="p-10 flex flex-col items-center justify-center text-center gap-3">
      <Loader2
        className="w-6 h-6 text-[#0071E3] dark:text-[#0A84FF] animate-spin"
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
        {label}
      </p>
    </SurfaceCard>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <SurfaceCard className="p-8 sm:p-10 flex flex-col items-center justify-center text-center gap-3">
      <div className="w-11 h-11 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] flex items-center justify-center text-zinc-600 dark:text-zinc-400">
        <Inbox className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
      </div>
      <div className="max-w-sm space-y-1">
        <h3 className="text-base font-semibold tracking-[-0.02em] text-zinc-950 dark:text-zinc-50">
          {title}
        </h3>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{description}</p>
      </div>
      {actionLabel && onAction && (
        <div className="pt-2">
          <SpringButton variant="primary" onClick={onAction}>
            {actionLabel}
          </SpringButton>
        </div>
      )}
    </SurfaceCard>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <SurfaceCard className="p-8 sm:p-10 flex flex-col items-center justify-center text-center gap-3 border-red-200 dark:border-red-900/50">
      <div className="w-11 h-11 rounded-2xl bg-red-50 dark:bg-red-950/60 flex items-center justify-center text-red-600 dark:text-red-400">
        <AlertCircle className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
      </div>
      <div className="max-w-md space-y-1">
        <h3 className="text-base font-semibold tracking-[-0.02em] text-zinc-950 dark:text-zinc-50">
          Terjadi kendala saat memuat data
        </h3>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{message}</p>
      </div>
      {onRetry && (
        <div className="pt-2">
          <SpringButton variant="secondary" onClick={onRetry}>
            <RefreshCw className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            Muat Ulang
          </SpringButton>
        </div>
      )}
    </SurfaceCard>
  );
}
