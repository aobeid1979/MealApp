import type { ReactNode } from "react";
import { ClockIcon, ErrorIcon, LockIcon, SearchIcon } from "@/components/ui/icons";

export type SystemScreenKind = "not-found" | "error" | "access-denied" | "session-expired";

const look: Record<SystemScreenKind, { icon: ReactNode; circle: string }> = {
  "not-found": { icon: <SearchIcon className="h-6 w-6" />, circle: "bg-brand-50 text-brand-700" },
  error: { icon: <ErrorIcon className="h-6 w-6" />, circle: "bg-danger-50 text-danger-700" },
  "access-denied": { icon: <LockIcon className="h-6 w-6" />, circle: "bg-warning-50 text-warning-800" },
  "session-expired": { icon: <ClockIcon className="h-6 w-6" />, circle: "bg-info-50 text-info-700" }
};

type SystemScreenProps = {
  kind: SystemScreenKind;
  /** A short code above the title, for example "Error 404". */
  code?: string;
  title: string;
  message: ReactNode;
  /** Buttons; put the main one first. */
  actions: ReactNode;
  /** Small print under the buttons, for example an error code for Support. */
  footnote?: ReactNode;
};

/**
 * The page shown when something stops the user: a missing page, an unexpected error,
 * a page they may not open, or a sign-in that ran out. Says what happened and what to do next.
 */
export default function SystemScreen({ kind, code, title, message, actions, footnote }: SystemScreenProps) {
  return (
    <section className="flex min-h-[60vh] items-center justify-center py-8" aria-labelledby="system-screen-title">
      <div className="app-card w-full max-w-lg p-8 text-center sm:p-10">
        <span className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${look[kind].circle}`}>
          {look[kind].icon}
        </span>
        {code && <p className="eyebrow mt-5">{code}</p>}
        <h1 id="system-screen-title" className={`page-title ${code ? "mt-1" : "mt-5"}`}>
          {title}
        </h1>
        <div className="text-muted mx-auto mt-3 max-w-md space-y-2">{message}</div>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">{actions}</div>
        {footnote && <p className="mt-6 text-xs text-neutral-500">{footnote}</p>}
      </div>
    </section>
  );
}
