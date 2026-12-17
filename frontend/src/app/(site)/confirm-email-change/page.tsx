"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { accountRequest } from "@/features/account/api";
import { clearAuthSession, peekValidToken } from "@/lib/auth";
import { getErrorMessage } from "@/lib/api/client";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";

export default function ConfirmEmailChangePage() {
  const credentials = useRef({ newEmail: "", token: "" });
  const [error, setError] = useState<string | null>(null);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const values = new URLSearchParams(window.location.hash.slice(1));
    if (values.has("token")) {
      credentials.current = { newEmail: values.get("email") ?? "", token: values.get("token") ?? "" };
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  async function confirm() {
    if (busy || doneMessage) return;
    setError(null);

    if (!peekValidToken()) {
      setError("Sign in with your current email first, then reopen the confirmation link from your email.");
      return;
    }

    if (!credentials.current.newEmail || !credentials.current.token) {
      setError("Open the confirmation link from your email. If it expired, request another from Profile.");
      return;
    }

    setBusy(true);

    try {
      const result = await accountRequest<{ message: string }>("/email/confirm", "POST", credentials.current);
      clearAuthSession();
      credentials.current = { newEmail: "", token: "" };
      setDoneMessage(result.message);
    } catch (caught) {
      setError(getErrorMessage(caught, "Your email could not be confirmed."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="app-card mx-auto max-w-md p-6">
      <h1 className="page-title">Confirm email change</h1>
      <p className="mt-3">Confirm your new email for the account that requested this change. You’ll sign in again afterwards.</p>
      {doneMessage ? (
        <Alert tone="success" title="Email changed" className="mt-5">
          {doneMessage}
        </Alert>
      ) : (
        <>
          {error && (
            <Alert tone="danger" className="mt-5">
              {error}
            </Alert>
          )}
          <Button onClick={confirm} isLoading={busy} loadingText="Confirming..." className="mt-5">
            Confirm new email
          </Button>
        </>
      )}
      <div className="mt-5 flex gap-4">
        <Link href="/login" className="touch-target underline">Sign in</Link>
        <Link href="/profile" className="touch-target underline">Profile</Link>
      </div>
    </section>
  );
}
