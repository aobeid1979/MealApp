"use client";

import { ReactNode, useEffect, useId, useRef } from "react";
import { CloseIcon } from "./icons";

type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  /** The buttons at the bottom, right-aligned. Put the main action last. */
  footer?: ReactNode;
  /**
   * "alertdialog" for a question the user must answer, such as "Delete this recipe?".
   * Screen readers then announce it as a warning.
   */
  role?: "dialog" | "alertdialog";
};

// Keeps the page behind an open dialog from scrolling, without making it jump sideways.
function lockPageScroll() {
  const root = document.documentElement;
  const scrollbarWidth = window.innerWidth - root.clientWidth;
  const previous = { overflow: root.style.overflow, paddingRight: root.style.paddingRight };

  root.style.overflow = "hidden";
  if (scrollbarWidth > 0) {
    root.style.paddingRight = `${scrollbarWidth}px`;
  }

  return () => {
    root.style.overflow = previous.overflow;
    root.style.paddingRight = previous.paddingRight;
  };
}

/**
 * A modal dialog built on the browser's own <dialog>: it keeps keyboard focus inside,
 * closes with Escape, stops the page behind it from scrolling, and returns focus to where it was when it closes.
 * Focus starts on the element marked data-autofocus (for example Cancel in a delete question),
 * otherwise on the first field or button.
 */
export default function Dialog({ open, onClose, title, description, children, footer, role = "dialog" }: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    if (open && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => (open ? lockPageScroll() : undefined), [open]);

  return (
    <dialog
      ref={dialogRef}
      className="dialog"
      role={role}
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      // Escape key: let the parent decide (it owns the open state).
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // A click on the dimmed backdrop (outside the panel) closes the dialog.
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      {open && (
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 id={titleId} className="card-title">
              {title}
            </h2>
            <button type="button" onClick={onClose} className="ghost-button -m-2 p-2" aria-label="Close">
              <CloseIcon />
            </button>
          </div>
          {description && (
            <p id={descriptionId} className="text-muted mt-2">
              {description}
            </p>
          )}
          {children && <div className="mt-4">{children}</div>}
          {footer && <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}
