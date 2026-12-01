"use client";

import React, { useEffect, useState } from "react";
import { Drawer } from "vaul";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { SPRING_SNAPPY, TAP_TACTILE } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface AdaptiveSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export function AdaptiveSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  maxWidthClass = "max-w-xl",
}: AdaptiveSheetProps) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!open || isMobile) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, isMobile, onOpenChange]);

  if (isMobile) {
    return (
      <Drawer.Root open={open} onOpenChange={onOpenChange}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mt-16 flex max-h-[92dvh] flex-col rounded-t-3xl backdrop-blur-xl saturate-150 bg-white/85 dark:bg-zinc-900/85 border-t border-black/10 dark:border-white/10 shadow-2xl outline-none">
            <div className="mx-auto mt-3 mb-2 h-1.5 w-12 shrink-0 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            <div className="flex items-start justify-between gap-3 px-5 pb-3 border-b border-black/5 dark:border-white/10">
              <div className="min-w-0">
                <Drawer.Title className="text-base font-semibold tracking-[-0.02em] text-zinc-950 dark:text-zinc-50">
                  {title}
                </Drawer.Title>
                {description && (
                  <Drawer.Description className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                    {description}
                  </Drawer.Description>
                )}
              </div>
              <motion.button
                type="button"
                aria-label="Tutup panel"
                whileTap={TAP_TACTILE}
                transition={SPRING_SNAPPY}
                onClick={() => onOpenChange(false)}
                className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 inline-flex items-center justify-center rounded-full text-zinc-600 hover:bg-black/5 dark:text-zinc-400 dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
              </motion.button>
            </div>
            <div className="overflow-y-auto px-5 py-4 pb-8">{children}</div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    );
  }

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={SPRING_SNAPPY}
            onClick={() => onOpenChange(false)}
            className="fixed inset-0 bg-black/35 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={SPRING_SNAPPY}
            className={cn(
              "relative z-10 w-full max-h-[88dvh] flex flex-col rounded-3xl backdrop-blur-xl saturate-150 bg-white/80 dark:bg-zinc-900/80 border border-black/5 dark:border-white/10 shadow-2xl overflow-hidden",
              maxWidthClass
            )}
          >
            <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-black/5 dark:border-white/10">
              <div className="min-w-0">
                <h2 className="text-lg font-semibold tracking-[-0.02em] text-zinc-950 dark:text-zinc-50">
                  {title}
                </h2>
                {description && (
                  <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                    {description}
                  </p>
                )}
              </div>
              <motion.button
                type="button"
                aria-label="Tutup modal"
                whileTap={TAP_TACTILE}
                transition={SPRING_SNAPPY}
                onClick={() => onOpenChange(false)}
                className="min-h-[40px] min-w-[40px] -mr-1 -mt-1 inline-flex items-center justify-center rounded-full text-zinc-600 hover:bg-black/5 dark:text-zinc-400 dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
              </motion.button>
            </div>
            <div className="overflow-y-auto px-6 py-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
