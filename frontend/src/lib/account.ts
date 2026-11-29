import { clearAuthSession, getValidToken, saveAuthSession, setRedirectPath } from "@/lib/auth";

export type Account = {
  firstName: string; lastName: string; name: string; email: string; emailConfirmed: boolean; role: string | null;
  preferences: { defaultServings: number | null; hideCompletedShoppingItems: boolean };
};

export async function accountRequest<T>(path = "", method = "GET", body?: unknown): Promise<T> {
  const token = getValidToken();
  if (!token) throw new Error("Please sign in again.");
  const api = process.env.NEXT_PUBLIC_API_URL;
  if (!api) throw new Error("Account settings are temporarily unavailable.");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(`${api.replace(/\/$/, "")}/api/account${path}`, {
      method, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body), signal: controller.signal, cache: "no-store"
    });
    if (response.status === 401) {
      clearAuthSession();
      setRedirectPath("/profile");
      window.location.assign("/login");
      throw new Error("Your session expired. Sign in again.");
    }
    const data = await response.json();
    if (!response.ok || !data.isSuccess) throw new Error(data.errorMessages?.join(" ") || "The account update failed.");
    return data.result as T;
  } catch (error) {
    if (controller.signal.aborted) throw new Error("The server took too long. Reload your profile to check whether the change was saved.");
    if (error instanceof TypeError) throw new Error("Unable to connect. Please try again.");
    throw error;
  } finally { clearTimeout(timer); }
}

export function syncAccountSession(account: Account) {
  const token = getValidToken();
  if (token) saveAuthSession({ token, name: account.name, email: account.email, role: account.role ?? "" });
}
