"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { getErrorMessage } from "@/lib/api/client";
import { clearAuthSession } from "@/lib/auth";
import { authApi, type PasswordMode } from "@/features/account/api";

// "change-password" is wrapped in ProtectedPage by its page, so it only renders for signed-in users.
export default function PasswordForm({ mode }: { mode: PasswordMode }) {
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);
  const resetCredentials = useRef({ email: "", token: "" });
  const forgot = mode === "forgot-password";
  const change = mode === "change-password";
  const title = forgot ? "Forgot password" : change ? "Change password" : "Reset password";

  useEffect(() => {
    if (mode === "reset-password") {
      const values = new URLSearchParams(window.location.hash.slice(1));
      if (values.has("token")) {
        resetCredentials.current = { email: values.get("email") ?? "", token: values.get("token") ?? "" };
        window.history.replaceState(null, "", window.location.pathname);
      }
    }
  }, [mode]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setMessage("");
    setSuccess(false);
    const newPassword = String(fields.get("newPassword") ?? "");
    if (!forgot && newPassword !== fields.get("confirmPassword")) {
      setMessage("The new passwords do not match.");
      return;
    }
    if (mode === "reset-password" && (!resetCredentials.current.email || !resetCredentials.current.token)) {
      setMessage("Open the reset link from your email. If it has expired, request a new link.");
      return;
    }
    const body = forgot ? { email: String(fields.get("email") ?? "").trim() }
      : change ? { currentPassword: String(fields.get("currentPassword") ?? ""), newPassword }
      : { ...resetCredentials.current, newPassword };
    setBusy(true);
    try {
      const result = await authApi.password(mode, body);
      if (!forgot) clearAuthSession();
      setSuccess(true);
      setMessage(result.message);
      form.reset();
      if (mode === "reset-password") resetCredentials.current = { email: "", token: "" };
    } catch (error) {
      setMessage(getErrorMessage(error, "Something went wrong. Please try again."));
    } finally { setBusy(false); }
  }

  return <section className="app-card mx-auto max-w-md p-6 sm:p-8">
    <p className="eyebrow">Account security</p>
    <h1 className="page-title">{title}</h1>
    <p className="mt-3 text-sm leading-6 text-slate-700">{forgot
      ? "Enter your account email and we’ll send you a link to choose a new password."
      : "Use at least 6 characters, including uppercase and lowercase letters, a number, and a symbol."}</p>
    {!(success && !forgot) && <form className="mt-6 space-y-4" method="post" onSubmit={submit}>
      {forgot && <div><label className="form-label" htmlFor="email">Email</label>
        <input className="form-input" id="email" name="email" type="email" autoComplete="username" required maxLength={254} /></div>}
      {change && <div><label className="form-label" htmlFor="currentPassword">Current password</label>
        <input className="form-input" id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required /></div>}
      {!forgot && <>
        <div><label className="form-label" htmlFor="newPassword">New password</label>
          <input className="form-input" id="newPassword" name="newPassword" type="password" autoComplete="new-password" required minLength={6} maxLength={128} /></div>
        <div><label className="form-label" htmlFor="confirmPassword">Confirm new password</label>
          <input className="form-input" id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required minLength={6} maxLength={128} /></div>
      </>}
      <button className="primary-button w-full" disabled={busy} type="submit">{busy ? "Please wait…" : forgot ? "Send reset link" : "Save new password"}</button>
    </form>}
    {message && <div className={success ? "mt-4 text-sm text-green-800" : "error-panel mt-4"} role={success ? "status" : "alert"}>{message}</div>}
    <div className="mt-6 flex flex-wrap gap-4 text-sm">
      <Link className="underline" href="/login">Back to login</Link>
      {!forgot && <Link className="underline" href="/forgot-password">Request a new reset link</Link>}
    </div>
  </section>;
}
