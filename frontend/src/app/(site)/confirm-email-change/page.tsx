"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { accountRequest } from "@/features/account/api";
import { clearAuthSession, peekValidToken } from "@/lib/auth";
import Alert from "@/components/ui/Alert";

export default function ConfirmEmailChangePage() {
  const credentials = useRef({ newEmail: "", token: "" });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const values = new URLSearchParams(window.location.hash.slice(1));
    if (values.has("token")) {
      credentials.current = { newEmail: values.get("email") ?? "", token: values.get("token") ?? "" };
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);
  async function confirm() {
    if (busy || done) return;
    if (!peekValidToken()) { setMessage("Sign in with your current email first, then reopen the confirmation link from your email."); return; }
    if (!credentials.current.newEmail || !credentials.current.token) { setMessage("Open the confirmation link from your email. If it expired, request another from Profile."); return; }
    setBusy(true);
    try {
      const result = await accountRequest<{ message: string }>("/email/confirm", "POST", credentials.current);
      clearAuthSession(); credentials.current = { newEmail: "", token: "" };
      setDone(true); setMessage(result.message);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Email could not be confirmed."); }
    finally { setBusy(false); }
  }
  return <section className="app-card mx-auto max-w-md p-6">
    <h1 className="page-title">Confirm email change</h1>
    <p className="mt-3">Confirm your new email for the account that requested this change. You’ll sign in again afterwards.</p>
    {!done && <button className="primary-button mt-5" disabled={busy} onClick={confirm}>{busy ? "Confirming…" : "Confirm new email"}</button>}
    {message && <Alert tone="info" className="mt-4">{message}</Alert>}
    <div className="mt-5 flex gap-4"><Link href="/login" className="underline">Sign in</Link><Link href="/profile" className="underline">Profile</Link></div>
  </section>;
}
