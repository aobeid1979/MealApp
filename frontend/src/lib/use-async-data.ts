"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getErrorMessage, isAbortError } from "@/lib/api/client";

/**
 * Loads data when the component appears and whenever `reload` is called.
 * `error` holds the message of the last failed load (show it with DataState or ErrorState and a "Try again" button).
 * Results of a load that was replaced by a newer one are ignored.
 */
export function useAsyncData<T>(load: () => Promise<T>, initialData: T, fallbackError = "This could not be loaded. Please try again.") {
  const [data, setData] = useState<T>(initialData);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const latestRequest = useRef(0);
  const loadRef = useRef(load);
  const fallbackRef = useRef(fallbackError);

  useEffect(() => {
    loadRef.current = load;
    fallbackRef.current = fallbackError;
  });

  // Runs one load; only the newest request may change the state.
  const run = useCallback(async (request: number) => {
    try {
      const result = await loadRef.current();

      if (request === latestRequest.current) {
        setData(result);
        setError(null);
      }
    } catch (caught) {
      if (request === latestRequest.current && !isAbortError(caught)) {
        setError(getErrorMessage(caught, fallbackRef.current));
      }
    } finally {
      if (request === latestRequest.current) {
        setIsLoading(false);
      }
    }
  }, []);

  const reload = useCallback(() => {
    const request = ++latestRequest.current;
    setIsLoading(true);
    setError(null);
    return run(request);
  }, [run]);

  useEffect(() => {
    const requests = latestRequest;
    // The data starts in the loading state, so the first load only has to start.
    void run(++requests.current);

    return () => {
      // Ignore any answer that arrives after the component is gone.
      requests.current++;
    };
  }, [run]);

  return { data, setData, isLoading, error, reload };
}
