"use client";

import { useSyncExternalStore } from "react";
import {
  AUTH_SESSION_CHANGED,
  clearAuthSession,
  getTokenTimeRemaining,
  peekValidToken
} from "@/lib/auth";

export type Session = {
  token: string;
  email: string | null;
  name: string | null;
  role: string | null;
};

export type SessionState =
  | { status: "loading"; session: null }
  | { status: "anonymous"; session: null }
  | { status: "authenticated"; session: Session };

let cachedKey: string | null = null;
let cachedSession: Session | null = null;

// Returns the same object until the stored session changes, as useSyncExternalStore requires.
function getSnapshot(): Session | null {
  const token = peekValidToken();
  const email = token ? sessionStorage.getItem("email") : null;
  const name = token ? sessionStorage.getItem("name") : null;
  const role = token ? sessionStorage.getItem("role") : null;
  const key = token ? [token, email, name, role].join("\u0000") : "";

  if (key !== cachedKey) {
    cachedKey = key;
    cachedSession = token ? { token, email, name, role } : null;
  }

  return cachedSession;
}

function subscribe(onChange: () => void) {
  let expiryTimer: number | undefined;

  // Signs the user out the moment the token expires, so every page reacts at once.
  function scheduleExpiry() {
    window.clearTimeout(expiryTimer);
    const token = peekValidToken();

    if (token) {
      expiryTimer = window.setTimeout(() => {
        clearAuthSession("expired");
        onChange();
      }, getTokenTimeRemaining(token));
    }
  }

  function handleChange() {
    scheduleExpiry();
    onChange();
  }

  scheduleExpiry();
  window.addEventListener(AUTH_SESSION_CHANGED, handleChange);
  window.addEventListener("storage", handleChange);
  window.addEventListener("focus", handleChange);

  return () => {
    window.clearTimeout(expiryTimer);
    window.removeEventListener(AUTH_SESSION_CHANGED, handleChange);
    window.removeEventListener("storage", handleChange);
    window.removeEventListener("focus", handleChange);
  };
}

const subscribeToNothing = () => () => {};

/**
 * The signed-in user, kept in sync with login, logout and token expiry.
 * "loading" until the browser has rendered (the session lives in sessionStorage).
 */
export function useSession(): SessionState {
  const isClient = useSyncExternalStore(subscribeToNothing, () => true, () => false);
  const session = useSyncExternalStore(subscribe, getSnapshot, () => null);

  if (!isClient) {
    return { status: "loading", session: null };
  }

  return session ? { status: "authenticated", session } : { status: "anonymous", session: null };
}
