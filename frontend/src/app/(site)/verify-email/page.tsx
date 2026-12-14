"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { authApi } from "@/features/account/api";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import FormError from "@/components/ui/FormError";
import { useFormErrors } from "@/lib/use-form-errors";
import { rules } from "@/lib/validation";
import { LoadingState } from "@/components/ui/States";
import { TextField } from "@/components/ui/Field";



export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading the verification form..." />}>
      <VerifyEmailForm />
    </Suspense>
  );
}

function VerifyEmailForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const justRegistered = searchParams.get("registered") === "1";
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [code, setCode] = useState("");
  const errors = useFormErrors(["email", "code"] as const);
  // A result the user needs to read: the account was created, a new code was sent, or the email is verified.
  const [notice, setNotice] = useState<{ title: string; text: string } | null>(
    justRegistered ? { title: "Account created", text: "We sent a 6-digit code to your email." } : null
  );
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);

  const emailRules = [rules.required("Enter the email address you registered with."), rules.email()];

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedEmail = email.trim();
    const trimmedCode = code.trim();

    const isValid = errors.check(
      { email: trimmedEmail, code: trimmedCode },
      {
        email: emailRules,
        code: [rules.required("Enter the 6-digit code from the email."), (value) => (/^\d{6}$/.test(value) ? null : "The code must be 6 digits.")]
      }
    );

    if (!isValid) {
      return;
    }

    setIsVerifying(true);
    setNotice(null);

    try {
      const resultMessage = (await authApi.verifyEmail(trimmedEmail, trimmedCode)).message;
      setNotice({ title: "Email verified", text: `${resultMessage} Taking you to the login page...` });
      setTimeout(() => router.push("/login"), 2000);
    } catch (error) {
      errors.fail(error, "Verification failed.");
    } finally {
      setIsVerifying(false);
    }
  }

  async function handleResend() {
    const trimmedEmail = email.trim();

    if (!errors.check({ email: trimmedEmail, code: "" }, { email: emailRules })) {
      return;
    }

    setIsResending(true);
    setNotice(null);

    try {
      setNotice({ title: "New code sent", text: (await authApi.resendVerificationCode(trimmedEmail)).message });
    } catch (error) {
      errors.fail(error, "Could not send a new code.");
    } finally {
      setIsResending(false);
    }
  }

  return (
    <section className="app-card mx-auto max-w-md p-6 sm:p-8">
      <p className="eyebrow">Account</p>
      <h1 className="page-title">Verify your email</h1>
      <p className="mt-3 text-sm leading-6 text-slate-700">
        Enter the 6-digit code we sent to your email. The code is valid for a few minutes.
      </p>

      {notice && (
        <Alert tone="success" title={notice.title} className="mt-6">
          {notice.text}
        </Alert>
      )}

      <form className="mt-6 space-y-4" noValidate onSubmit={handleVerify}>
        <TextField
          label="Email"
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          error={errors.fieldErrors.email}
          onChange={(event) => {
            setEmail(event.target.value);
            errors.clearField("email");
          }}
          required
        />

        <TextField
          label="Verification code"
          id="code"
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="123456"
          value={code}
          error={errors.fieldErrors.code}
          onChange={(event) => {
            setCode(event.target.value.replace(/\D/g, ""));
            errors.clearField("code");
          }}
          required
          className="tracking-widest"
        />

        <FormError message={errors.formError} />

        <Button type="submit" isLoading={isVerifying} loadingText="Verifying..." disabled={isResending} className="w-full">
          Verify email
        </Button>
      </form>

      <Button
        variant="secondary"
        onClick={handleResend}
        isLoading={isResending}
        loadingText="Sending..."
        disabled={isVerifying}
        className="mt-3 w-full"
      >
        Send a new code
      </Button>

      <p className="mt-6 text-sm text-slate-600">
        Already verified?{" "}
        <Link href="/login" className="font-medium text-emerald-700 hover:underline">
          Log in
        </Link>
      </p>
    </section>
  );
}
