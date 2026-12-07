import type { ReactNode } from "react";
import { Spinner } from "./icons";

/** A grey placeholder block that pulses while content loads. */
export function Skeleton({ className = "h-4 w-full" }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-neutral-100 ${className}`} aria-hidden />;
}

type LoadingStateProps = {
  label: string;
  /** "page": centred card for a whole page. "inline": one quiet line inside a card or list. */
  variant?: "page" | "inline";
};

/** Shown while data loads. Screen readers hear the label. */
export function LoadingState({ label, variant = "page" }: LoadingStateProps) {
  if (variant === "inline") {
    return (
      <p className="flex items-center gap-2 py-3 text-sm text-neutral-600" role="status">
        <Spinner className="h-4 w-4 text-brand-600" />
        {label}
      </p>
    );
  }

  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status">
      <div className="app-card w-full max-w-md p-6">
        <div className="flex items-center justify-center gap-3 text-sm font-medium text-neutral-700">
          <Spinner className="h-5 w-5 text-brand-600" />
          {label}
        </div>
        <div className="mt-6 space-y-3">
          <Skeleton />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>
    </div>
  );
}

type EmptyStateProps = {
  title: ReactNode;
  description?: ReactNode;
  /** Usually one ButtonLink or Button that helps the user get started. */
  action?: ReactNode;
  /** "page": large dashed box. "inline": smaller, inside a card or list. */
  variant?: "page" | "inline";
};

/** Shown when there is nothing to list yet; says why and what to do next. */
export function EmptyState({ title, description, action, variant = "page" }: EmptyStateProps) {
  return (
    <div
      className={`flex items-center justify-center rounded-xl border border-dashed border-neutral-300 bg-white text-center ${
        variant === "page" ? "min-h-[30vh] p-8" : "p-6"
      }`}
    >
      <div className="max-w-md">
        <h2 className={variant === "page" ? "section-title" : "text-base font-semibold text-neutral-900"}>{title}</h2>
        {description && <p className="text-muted mt-2">{description}</p>}
        {action && <div className="mt-5 flex justify-center">{action}</div>}
      </div>
    </div>
  );
}
