"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { clearAuthSession } from "@/lib/auth";
import { authApi, type PasswordMode } from "@/features/account/api";
import { useFormErrors } from "@/lib/use-form-errors";
import { rules, type Schema } from "@/lib/validation";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import FormError from "@/components/ui/FormError";

const FIELDS = ["email", "currentPassword", "newPassword", "confirmPassword"] as const;
type Field = (typeof FIELDS)[number];

// "change-password" is wrapped in ProtectedPage by its page, so it only renders for signed-in users.
export default function PasswordForm({ mode }: { mode: PasswordMode }) {
  const errors = useFormErrors<Field>(FIELDS);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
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
    const values = Object.fromEntries(FIELDS.map((field) => [field, String(fields.get(field) ?? "")])) as Record<Field, string>;

    const newPasswordRules = [rules.required("Enter a new password."), rules.minLength(6), rules.maxLength(128)];
    const schema: Schema<Field> = forgot
      ? { email: [rules.required("Enter your account email."), rules.email()] }
      : {
          ...(change ? { currentPassword: [rules.required("Enter your current password.")] } : {}),
          newPassword: newPasswordRules,
          confirmPassword: [rules.required("Type the new password again."), rules.matches(() => values.newPassword, "The new passwords do not match.")]
        };

    if (!errors.check(values, schema)) return;

    if (mode === "reset-password" && (!resetCredentials.current.email || !resetCredentials.current.token)) {
      errors.setFormError("Open the reset link from your email. If it has expired, request a new link.");
      return;
    }

    const body = forgot
      ? { email: values.email.trim() }
      : change
        ? { currentPassword: values.currentPassword, newPassword: values.newPassword }
        : { ...resetCredentials.current, newPassword: values.newPassword };

    setBusy(true);

    try {
      const result = await authApi.password(mode, body);
      if (!forgot) clearAuthSession();
      setSuccessMessage(result.message);
      form.reset();
      if (mode === "reset-password") resetCredentials.current = { email: "", token: "" };
    } catch (error) {
      errors.fail(error, "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="app-card mx-auto max-w-md p-6 sm:p-8">
      <p className="eyebrow">Account security</p>
      <h1 className="page-title">{title}</h1>
      <p className="mt-3 text-sm leading-6 text-slate-700">
        {forgot
          ? "Enter your account email and we’ll send you a link to choose a new password."
          : "Use at least 6 characters, including uppercase and lowercase letters, a number, and a symbol."}
      </p>

      {successMessage && (
        <Alert tone="success" className="mt-6">
          {successMessage}
        </Alert>
      )}

      {!(successMessage && !forgot) && (
        <form
          className="mt-6 space-y-4"
          method="post"
          onSubmit={submit}
          onInput={(event) => errors.clearField((event.target as HTMLInputElement).name as Field)}
          noValidate
        >
          {forgot && (
            <TextField label="Email" id="email" name="email" type="email" autoComplete="username" required maxLength={254} error={errors.fieldErrors.email} />
          )}
          {change && (
            <TextField label="Current password" id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required error={errors.fieldErrors.currentPassword} />
          )}
          {!forgot && (
            <>
              <TextField label="New password" id="newPassword" name="newPassword" type="password" autoComplete="new-password" required maxLength={128} error={errors.fieldErrors.newPassword} />
              <TextField label="Confirm new password" id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required maxLength={128} error={errors.fieldErrors.confirmPassword} />
            </>
          )}
          <FormError message={errors.formError} />
          <Button type="submit" isLoading={busy} loadingText={forgot ? "Sending..." : "Saving..."} className="w-full">
            {forgot ? "Send reset link" : "Save new password"}
          </Button>
        </form>
      )}

      <div className="mt-6 flex flex-wrap gap-4 text-sm">
        <Link className="touch-target underline" href="/login">Back to login</Link>
        {!forgot && <Link className="touch-target underline" href="/forgot-password">Request a new reset link</Link>}
      </div>
    </section>
  );
}
