"use client";

import { useCallback, useMemo } from "react";
import { getErrorMessage } from "@/lib/api/client";
import { useToast } from "@/components/ui/ToastProvider";

/**
 * The result of an action such as "Save", "Delete" or "Add to list", shown as a toast:
 * a short green confirmation, or a red message that stays a little longer.
 * Load errors use DataState; form errors use useFormErrors.
 */
export function useFeedback() {
  const toast = useToast();

  const succeed = useCallback((text: string) => toast.success(text), [toast]);

  const fail = useCallback(
    (error: unknown, fallback: string) => toast.error(getErrorMessage(error, fallback)),
    [toast]
  );

  return useMemo(() => ({ succeed, fail }), [succeed, fail]);
}
