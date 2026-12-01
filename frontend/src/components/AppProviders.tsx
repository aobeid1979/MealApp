"use client";

import type { ReactNode } from "react";
import { ConfirmProvider } from "./ui/ConfirmProvider";
import { ToastProvider } from "./ui/ToastProvider";

/** App-wide UI services: toasts and confirmation dialogs. */
export default function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <ConfirmProvider>{children}</ConfirmProvider>
    </ToastProvider>
  );
}
