import type { ReactNode } from "react";
import { CheckCircleIcon, CloseIcon, ErrorIcon, InfoIcon, WarningIcon } from "./icons";

export type AlertTone = "info" | "success" | "warning" | "danger";

const toneClass: Record<AlertTone, string> = {
  info: "alert-info",
  success: "alert-success",
  warning: "alert-warning",
  danger: "alert-danger"
};

const toneIcon: Record<AlertTone, ReactNode> = {
  info: <InfoIcon />,
  success: <CheckCircleIcon />,
  warning: <WarningIcon />,
  danger: <ErrorIcon />
};

type AlertProps = {
  tone?: AlertTone;
  title?: ReactNode;
  children?: ReactNode;
  onDismiss?: () => void;
  className?: string;
};

/**
 * A message that stays on the page until the situation changes: a form error, a warning, a result.
 * Use a toast (useToast) instead for short confirmations such as "Saved.".
 */
export default function Alert({ tone = "info", title, children, onDismiss, className = "" }: AlertProps) {
  return (
    <div className={`${toneClass[tone]} ${className}`.trim()} role={tone === "danger" ? "alert" : "status"}>
      <span className="mt-0.5 shrink-0">{toneIcon[tone]}</span>
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={title ? "mt-0.5" : undefined}>{children}</div>}
      </div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} className="-m-1 shrink-0 rounded p-1 opacity-70 hover:opacity-100" aria-label="Dismiss">
          <CloseIcon />
        </button>
      )}
    </div>
  );
}
