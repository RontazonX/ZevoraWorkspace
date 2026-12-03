"use client";

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown } from "lucide-react";
import { SPRING_SNAPPY } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface CustomSelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
  menuClassName?: string;
  align?: "left" | "right";
  forceLight?: boolean;
  onOpenChange?: (open: boolean) => void;
}

interface MenuCoords {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  openUp: boolean;
}

export function CustomSelect({
  id,
  value,
  onChange,
  options,
  placeholder = "Pilih...",
  ariaLabel,
  disabled = false,
  className,
  menuClassName,
  align = "left",
  forceLight = false,
  onOpenChange,
}: CustomSelectProps) {
  const listboxId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    onOpenChange?.(open);
  }, [onOpenChange, open]);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  const selectedIndex = useMemo(
    () => options.findIndex((opt) => opt.value === value),
    [options, value]
  );

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;

    const rect = trigger.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const estimatedMenuHeight = Math.min(268, options.length * 36 + 16);
    const spaceBelow = viewportH - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUp = spaceBelow < estimatedMenuHeight && spaceAbove > spaceBelow;

    const width = Math.max(rect.width, 160);
    let left = align === "right" ? rect.right - width : rect.left;
    left = Math.max(8, Math.min(left, viewportW - width - 8));

    setCoords({
      left,
      width,
      openUp,
      ...(openUp
        ? { bottom: viewportH - rect.top + 6 }
        : { top: rect.bottom + 6 }),
    });
  }, [align, options.length]);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setHighlightedIndex((prev) => {
          for (let offset = 1; offset <= options.length; offset += 1) {
            const next = (prev + offset) % options.length;
            if (!options[next]?.disabled) return next;
          }
          return prev;
        });
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setHighlightedIndex((prev) => {
          for (let offset = 1; offset <= options.length; offset += 1) {
            const next = (prev - offset + options.length) % options.length;
            if (!options[next]?.disabled) return next;
          }
          return prev;
        });
      } else if (event.key === "Enter" || event.key === " ") {
        if (highlightedIndex >= 0 && options[highlightedIndex] && !options[highlightedIndex].disabled) {
          event.preventDefault();
          onChange(options[highlightedIndex].value);
          setOpen(false);
          triggerRef.current?.focus();
        }
      }
    };

    const handleViewportChange = (event: Event) => {
      if (
        event.type === "scroll" &&
        menuRef.current &&
        event.target instanceof Node &&
        menuRef.current.contains(event.target)
      ) {
        return;
      }
      updatePosition();
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleViewportChange, true);
    window.addEventListener("resize", handleViewportChange);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleViewportChange, true);
      window.removeEventListener("resize", handleViewportChange);
    };
  }, [highlightedIndex, onChange, open, options, selectedIndex, updatePosition]);

  const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (
      !open &&
      (event.key === "ArrowDown" ||
        event.key === "ArrowUp" ||
        event.key === "Enter" ||
        event.key === " ")
    ) {
      event.preventDefault();
      updatePosition();
      setOpen(true);
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        onClick={() => {
          if (disabled) return;
          if (!open) updatePosition();
          setOpen((prev) => !prev);
        }}
        onKeyDown={handleTriggerKeyDown}
        className={cn(
          "inline-flex items-center justify-between gap-2 px-3 rounded-lg border text-xs font-medium leading-none transition-colors text-left select-none disabled:opacity-50",
          forceLight
            ? "bg-white border-black/10 text-zinc-900 hover:border-black/20"
            : "bg-white dark:bg-zinc-950 border-black/10 dark:border-white/15 text-zinc-900 dark:text-zinc-100 hover:border-black/20 dark:hover:border-white/25",
          open &&
            (forceLight
              ? "border-[#0071E3]/60 ring-2 ring-[#0071E3]/20"
              : "border-[#0071E3]/60 dark:border-[#0A84FF]/60 ring-2 ring-[#0071E3]/20 dark:ring-[#0A84FF]/25"),
          className
        )}
      >
        <span
          className={cn(
            "min-w-0 flex-1 truncate",
            !selectedOption &&
              (forceLight ? "text-zinc-400" : "text-zinc-400 dark:text-zinc-500")
          )}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={cn(
            "w-3.5 h-3.5 shrink-0 transition-transform duration-150",
            forceLight ? "text-zinc-500" : "text-zinc-500 dark:text-zinc-400",
            open && "rotate-180"
          )}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </button>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && coords && (
              <motion.div
                ref={menuRef}
                id={listboxId}
                role="listbox"
                aria-label={ariaLabel || placeholder}
                initial={{ opacity: 0, scale: 0.98, y: coords.openUp ? 4 : -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98, y: coords.openUp ? 4 : -4 }}
                transition={SPRING_SNAPPY}
                style={{
                  position: "fixed",
                  left: coords.left,
                  width: coords.width,
                  top: coords.top,
                  bottom: coords.bottom,
                  zIndex: 90,
                }}
                className={cn(
                  "max-h-[260px] overflow-y-auto rounded-xl p-1.5 backdrop-blur-xl outline-none",
                  forceLight
                    ? "bg-white/95 border border-black/10 shadow-[0_12px_32px_rgba(0,0,0,0.14)]"
                    : "bg-white/95 dark:bg-zinc-900/95 border border-black/10 dark:border-white/15 shadow-[0_12px_32px_rgba(0,0,0,0.14)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.6)]",
                  menuClassName
                )}
              >
                {options.length === 0 ? (
                  <div
                    className={cn(
                      "px-2.5 py-2 text-xs",
                      forceLight ? "text-zinc-500" : "text-zinc-500 dark:text-zinc-400"
                    )}
                  >
                    Tidak ada opsi
                  </div>
                ) : (
                  <div className="space-y-0.5">
                    {options.map((option, idx) => {
                      const isSelected = option.value === value;
                      const isHighlighted = idx === highlightedIndex;
                      return (
                        <button
                          key={option.value || `__empty_${idx}`}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          disabled={option.disabled}
                          onMouseEnter={() => setHighlightedIndex(idx)}
                          onClick={() => {
                            if (option.disabled) return;
                            onChange(option.value);
                            setOpen(false);
                            triggerRef.current?.focus();
                          }}
                          className={cn(
                            "w-full rounded-lg px-2.5 py-2 text-xs flex items-center justify-between gap-2.5 text-left transition-colors disabled:opacity-40",
                            isSelected
                              ? forceLight
                                ? "bg-[#0071E3]/10 text-[#0071E3] font-semibold"
                                : "bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] font-semibold"
                              : forceLight
                                ? "text-zinc-800 font-medium"
                                : "text-zinc-800 dark:text-zinc-200 font-medium",
                            !isSelected &&
                              isHighlighted &&
                              (forceLight
                                ? "bg-black/[0.05]"
                                : "bg-black/[0.05] dark:bg-white/[0.08]")
                          )}
                        >
                          <span className="min-w-0 flex-1 truncate">
                            {option.label}
                          </span>
                          {isSelected && (
                            <Check
                              className="w-3.5 h-3.5 shrink-0"
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
