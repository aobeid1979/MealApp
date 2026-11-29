"use client";

import { useCallback, useState } from "react";
import { getErrorMessage } from "@/lib/api/client";

/** The success and error message shown at the top of a screen. */
export function useFeedback() {
  const [message, setMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const clear = useCallback(() => {
    setMessage(null);
    setErrorMessage(null);
  }, []);

  const succeed = useCallback((text: string) => {
    setErrorMessage(null);
    setMessage(text);
  }, []);

  const fail = useCallback((error: unknown, fallback: string) => {
    setMessage(null);
    setErrorMessage(getErrorMessage(error, fallback));
  }, []);

  return { message, errorMessage, clear, succeed, fail };
}
