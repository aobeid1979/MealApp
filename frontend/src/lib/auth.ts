type AuthSession = {
  token: string;
  email: string;
  name: string;
  role: string;
};

type JwtPayload = {
  exp?: number;
};

const authKeys = ["token", "email", "name", "role"];
const redirectPathKey = "redirectPath";
// Set when the sign-in ran out (not when the user logged out), so pages can say "Your session has ended".
const sessionEndedKey = "sessionEnded";
export const AUTH_SESSION_CHANGED = "mealapp-auth-session-changed";

function isBrowser() {
  return typeof window !== "undefined";
}

export function saveAuthSession(session: AuthSession) {
  if (!isBrowser()) {
    return;
  }

  clearLegacyLocalStorage();

  sessionStorage.setItem("token", session.token);
  sessionStorage.setItem("email", session.email);
  sessionStorage.setItem("name", session.name);
  sessionStorage.setItem("role", session.role);
  sessionStorage.removeItem(sessionEndedKey);
  window.dispatchEvent(new Event(AUTH_SESSION_CHANGED));
}

/**
 * Signs the user out. Pass "expired" when the sign-in ran out (the token expired or the server
 * answered 401), so protected pages can explain that instead of silently going to the login page.
 */
export function clearAuthSession(reason: "signed-out" | "expired" = "signed-out") {
  if (!isBrowser()) {
    return;
  }

  const hadSession = authKeys.some(key => sessionStorage.getItem(key) !== null);
  authKeys.forEach((key) => {
    sessionStorage.removeItem(key);
    localStorage.removeItem(key);
  });

  if (reason === "expired" && hadSession) {
    sessionStorage.setItem(sessionEndedKey, "expired");
  } else if (reason === "signed-out" && hadSession) {
    // A real log out. (Checks that find no session leave an "expired" note alone.)
    sessionStorage.removeItem(sessionEndedKey);
  }

  if (hadSession) window.dispatchEvent(new Event(AUTH_SESSION_CHANGED));
}

/** Forgets that the sign-in ran out, once the user has seen the message and moved on. */
export function clearSessionEndedNote() {
  if (!isBrowser()) {
    return;
  }

  // An expired sign-in may still be stored (for example after the computer slept); it counts as the same note.
  authKeys.forEach((key) => sessionStorage.removeItem(key));
  sessionStorage.removeItem(sessionEndedKey);
}

/**
 * True when the user was signed in in this tab and the sign-in ran out: either it was cleared as
 * "expired", or an expired token is still stored (for example after the computer slept).
 * Only reads storage, so it is safe to call while React renders.
 */
export function sessionHasExpired() {
  if (!isBrowser()) {
    return false;
  }

  if (sessionStorage.getItem(sessionEndedKey) === "expired") {
    return true;
  }

  const token = sessionStorage.getItem("token");
  return token !== null && isJwtExpired(token);
}

export function getValidToken() {
  if (!isBrowser()) {
    return null;
  }

  const token = sessionStorage.getItem("token");

  if (!token || isJwtExpired(token)) {
    clearAuthSession(token ? "expired" : "signed-out");
    return null;
  }

  return token;
}

// Like getValidToken, but never changes storage. Safe to call while React renders.
export function peekValidToken() {
  if (!isBrowser()) {
    return null;
  }

  const token = sessionStorage.getItem("token");

  return token && !isJwtExpired(token) ? token : null;
}

export function getTokenTimeRemaining(token: string) {
  const payload = decodeJwtPayload(token);

  if (!payload?.exp) {
    return 0;
  }

  return Math.max(payload.exp * 1000 - Date.now(), 0);
}

export function getRole() {
  if (!getValidToken()) {
    return null;
  }

  return sessionStorage.getItem("role");
}

export function getName() {
  if (!getValidToken()) {
    return null;
  }

  return sessionStorage.getItem("name");
}

export function getEmail() {
  if (!getValidToken()) {
    return null;
  }

  return sessionStorage.getItem("email");
}

export function setRedirectPath(path: string) {
  if (!isBrowser()) {
    return;
  }

  sessionStorage.setItem(redirectPathKey, path);
}

export function getRedirectPath() {
  if (!isBrowser()) {
    return null;
  }

  return sessionStorage.getItem(redirectPathKey);
}

export function clearRedirectPath() {
  if (!isBrowser()) {
    return;
  }

  sessionStorage.removeItem(redirectPathKey);
  localStorage.removeItem(redirectPathKey);
}

function clearLegacyLocalStorage() {
  authKeys.forEach((key) => localStorage.removeItem(key));
}

function isJwtExpired(token: string) {
  const payload = decodeJwtPayload(token);

  if (!payload?.exp) {
    return true;
  }

  return payload.exp * 1000 <= Date.now();
}

function decodeJwtPayload(token: string): JwtPayload | null {
  const parts = token.split(".");

  if (parts.length !== 3) {
    return null;
  }

  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));

    return JSON.parse(json) as JwtPayload;
  } catch {
    return null;
  }
}
