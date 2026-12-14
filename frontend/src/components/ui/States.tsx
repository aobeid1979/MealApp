import type { ReactNode } from "react";
import Button from "./Button";
import { ErrorIcon, Spinner } from "./icons";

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

type ErrorStateProps = {
  /** What could not be done, for example "Recipes could not be loaded". */
  title: ReactNode;
  /** Why, usually the message from the server. */
  message?: ReactNode;
  /** Shows a "Try again" button. */
  onRetry?: () => void;
  isRetrying?: boolean;
  variant?: "page" | "inline";
};

/** Shown instead of content that failed to load. Says what failed and offers to try again. */
export function ErrorState({ title, message, onRetry, isRetrying = false, variant = "page" }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={`flex items-center justify-center rounded-xl border border-danger-200 bg-danger-50/60 text-center ${
        variant === "page" ? "min-h-[30vh] p-8" : "p-6"
      }`}
    >
      <div className="max-w-md">
        <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-danger-100 text-danger-700">
          <ErrorIcon />
        </span>
        <h2 className={`mt-3 ${variant === "page" ? "section-title" : "text-base font-semibold text-neutral-900"}`}>{title}</h2>
        {message && <p className="text-muted mt-2">{message}</p>}
        {onRetry && (
          <div className="mt-5 flex justify-center">
            <Button variant="secondary" onClick={onRetry} isLoading={isRetrying} loadingText="Trying again...">
              Try again
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

type DataStateProps = {
  isLoading: boolean;
  /** The load error message, or null. */
  error?: string | null;
  onRetry?: () => void;
  isEmpty: boolean;
  /** For example "Loading recipes...". */
  loadingLabel: string;
  /** For example "Recipes could not be loaded". */
  errorTitle: ReactNode;
  emptyTitle: ReactNode;
  emptyDescription?: ReactNode;
  emptyAction?: ReactNode;
  /** "page": a whole page or main section. "inline": inside a card or panel. */
  variant?: "page" | "inline";
  children: ReactNode;
};

/**
 * The one way to show loaded content: loading, then an error with "Try again", then an empty message,
 * and only then the content itself.
 */
export function DataState({
  isLoading,
  error,
  onRetry,
  isEmpty,
  loadingLabel,
  errorTitle,
  emptyTitle,
  emptyDescription,
  emptyAction,
  variant = "page",
  children
}: DataStateProps) {
  if (isLoading) {
    return <LoadingState label={loadingLabel} variant={variant} />;
  }

  if (error) {
    return <ErrorState title={errorTitle} message={error} onRetry={onRetry} variant={variant} />;
  }

  if (isEmpty) {
    return <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} variant={variant} />;
  }

  return <>{children}</>;
}
