"use client";

import { createContext, ReactNode, useCallback, useContext, useRef, useState } from "react";
import Button from "./Button";
import Dialog from "./Dialog";

export type ConfirmOptions = {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** "danger" for actions that delete or cannot be undone: the confirm button turns red. */
  tone?: "default" | "danger";
};

type Confirm = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<Confirm | null>(null);

/** Lets any component ask "Are you sure?" with a styled dialog instead of window.confirm. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((confirmed: boolean) => void) | null>(null);

  const confirm = useCallback<Confirm>((nextOptions) => {
    // A second request while one is open answers the first one with "no".
    resolver.current?.(false);
    setOptions(nextOptions);

    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  function answer(confirmed: boolean) {
    resolver.current?.(confirmed);
    resolver.current = null;
    setOptions(null);
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {/* Focus starts on Cancel for a dangerous action, so pressing Enter never deletes by accident. */}
      <Dialog
        role="alertdialog"
        open={options !== null}
        onClose={() => answer(false)}
        title={options?.title ?? ""}
        description={options?.message}
        footer={
          <>
            <Button variant="secondary" onClick={() => answer(false)} data-autofocus={options?.tone === "danger" ? true : undefined}>
              {options?.cancelLabel ?? "Cancel"}
            </Button>
            <Button
              variant={options?.tone === "danger" ? "danger-solid" : "primary"}
              onClick={() => answer(true)}
              data-autofocus={options?.tone === "danger" ? undefined : true}
            >
              {options?.confirmLabel ?? "Confirm"}
            </Button>
          </>
        }
      />
    </ConfirmContext.Provider>
  );
}

/** const confirm = useConfirm(); if (await confirm({ title: "Delete list?", tone: "danger" })) { ... } */
export function useConfirm() {
  const confirm = useContext(ConfirmContext);

  if (!confirm) {
    throw new Error("useConfirm must be used inside ConfirmProvider.");
  }

  return confirm;
}
