"use client";

import { createContext, ReactNode, useCallback, useContext, useMemo, useRef, useState } from "react";
import { CheckCircleIcon, CloseIcon, ErrorIcon, InfoIcon } from "./icons";

type ToastTone = "success" | "error" | "info";
type ToastItem = { id: number; tone: ToastTone; message: string };

type ToastApi = {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);
const DISPLAY_MS = 4000;

const toneStyle: Record<ToastTone, { className: string; icon: ReactNode }> = {
  success: { className: "text-success-700", icon: <CheckCircleIcon /> },
  error: { className: "text-danger-700", icon: <ErrorIcon /> },
  info: { className: "text-info-700", icon: <InfoIcon /> }
};

/**
 * Short notifications in the bottom-right corner that disappear by themselves ("Saved.", "Item added.").
 * Screen readers announce them. Use Alert for messages that must stay visible.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback(
    (tone: ToastTone, message: string) => {
      const id = nextId.current++;
      // Keep at most three on screen.
      setToasts((current) => [...current.slice(-2), { id, tone, message }]);
      window.setTimeout(() => dismiss(id), tone === "error" ? DISPLAY_MS * 2 : DISPLAY_MS);
    },
    [dismiss]
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (message) => show("success", message),
      error: (message) => show("error", message),
      info: (message) => show("info", message)
    }),
    [show]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-2 sm:left-auto sm:right-6 sm:w-96 print:hidden"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.tone === "error" ? "alert" : "status"}
            className="pointer-events-auto flex w-full animate-toast-in items-start gap-3 rounded-lg border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-800 shadow-raised"
          >
            <span className={`mt-0.5 shrink-0 ${toneStyle[toast.tone].className}`}>{toneStyle[toast.tone].icon}</span>
            <p className="min-w-0 flex-1">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              className="-m-1 shrink-0 rounded p-1 text-neutral-400 hover:text-neutral-700"
              aria-label="Dismiss notification"
            >
              <CloseIcon />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/** const toast = useToast(); toast.success("Saved."); */
export function useToast() {
  const toast = useContext(ToastContext);

  if (!toast) {
    throw new Error("useToast must be used inside ToastProvider.");
  }

  return toast;
}
