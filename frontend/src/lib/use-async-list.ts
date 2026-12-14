"use client";

import { useAsyncData } from "@/lib/use-async-data";

/**
 * Loads a list when the component appears and whenever `reload` is called.
 * `error` holds the message of the last failed load (show it with DataState and a "Try again" button).
 */
export function useAsyncList<T>(load: () => Promise<T[]>, fallbackError = "The list could not be loaded. Please try again.") {
  const { data, setData, isLoading, error, reload } = useAsyncData<T[]>(load, EMPTY as T[], fallbackError);

  return { items: data, setItems: setData, isLoading, error, reload };
}

// One shared empty array, so the first render does not create a new one each time.
const EMPTY: never[] = [];
