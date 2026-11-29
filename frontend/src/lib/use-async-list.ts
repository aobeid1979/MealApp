"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Loads a list when the component appears and whenever `reload` is called.
 * Results of a load that was replaced by a newer one are ignored.
 */
export function useAsyncList<T>(load: () => Promise<T[]>, onError: (error: unknown) => void) {
  const [items, setItems] = useState<T[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const latestRequest = useRef(0);
  const loadRef = useRef(load);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    loadRef.current = load;
    onErrorRef.current = onError;
  });

  // Runs one load; only the newest request may change the state.
  const run = useCallback(async (request: number) => {
    try {
      const result = await loadRef.current();

      if (request === latestRequest.current) {
        setItems(result);
      }
    } catch (error) {
      if (request === latestRequest.current) {
        onErrorRef.current(error);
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
    return run(request);
  }, [run]);

  useEffect(() => {
    const requests = latestRequest;
    // The list starts in the loading state, so the first load only has to start.
    void run(++requests.current);

    return () => {
      // Ignore any answer that arrives after the component is gone.
      requests.current++;
    };
  }, [run]);

  return { items, setItems, isLoading, reload };
}
