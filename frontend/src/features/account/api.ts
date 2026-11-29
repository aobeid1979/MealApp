import { apiRequest, type HttpMethod } from "@/lib/api/client";
import { getValidToken, saveAuthSession } from "@/lib/auth";

export type Account = {
  firstName: string;
  lastName: string;
  name: string;
  email: string;
  emailConfirmed: boolean;
  role: string | null;
  preferences: { defaultServings: number | null; hideCompletedShoppingItems: boolean };
};

/** Calls /api/account (the signed-in user's own account). */
export function accountRequest<T>(path = "", method: HttpMethod = "GET", body?: unknown) {
  return apiRequest<T>(`/api/account${path}`, {
    method,
    body,
    auth: "required",
    fallbackError: "The account update failed."
  });
}

/** Keeps the name and email shown in the header in step with the saved account. */
export function syncAccountSession(account: Account) {
  const token = getValidToken();

  if (token) {
    saveAuthSession({ token, name: account.name, email: account.email, role: account.role ?? "" });
  }
}

export type RegisterInput = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  dateOfBirth: string;
};

export type RegisterResult = {
  message: string;
  email: string;
  firstName: string;
  lastName: string;
  name: string;
  role: string;
  requiresEmailVerification?: boolean;
};

export type MessageResult = { message: string };

export type PasswordMode = "forgot-password" | "reset-password" | "change-password";

export const authApi = {
  register: (input: RegisterInput) =>
    apiRequest<RegisterResult>("/api/auth/register", {
      method: "POST",
      body: input,
      auth: "none",
      fallbackError: "Registration failed."
    }),
  verifyEmail: (email: string, code: string) =>
    apiRequest<MessageResult>("/api/auth/verify-email", {
      method: "POST",
      body: { email, code },
      auth: "none",
      fallbackError: "Something went wrong. Please try again."
    }),
  resendVerificationCode: (email: string) =>
    apiRequest<MessageResult>("/api/auth/resend-verification-code", {
      method: "POST",
      body: { email },
      auth: "none",
      fallbackError: "Something went wrong. Please try again."
    }),
  /** Forgot, reset or change the password. Only "change-password" needs a signed-in user. */
  password: (mode: PasswordMode, body: object) =>
    apiRequest<MessageResult>(`/api/auth/${mode}`, {
      method: "POST",
      body,
      auth: mode === "change-password" ? "required" : "none",
      fallbackError: "Unable to update your password. Please try again."
    })
};

export type SupportResponse = { message: string };

export const supportApi = {
  /** Sends the support form. Signed-in users are identified by their token. */
  send: (form: FormData) =>
    apiRequest<SupportResponse>("/api/support", {
      method: "POST",
      body: form,
      fallbackError: "Support request could not be sent."
    })
};
