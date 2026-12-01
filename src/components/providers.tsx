"use client";

import React from "react";
import { MotionConfig } from "framer-motion";
import { ThemeProvider } from "@/context/theme-context";
import { WorkspaceProvider } from "@/context/workspace-context";
import { AppShell } from "@/components/layout/app-shell";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <WorkspaceProvider>
          <AppShell>{children}</AppShell>
        </WorkspaceProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
