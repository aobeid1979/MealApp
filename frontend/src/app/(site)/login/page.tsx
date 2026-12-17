"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { FormEvent, useState } from "react";
import { ApiError, getApiBaseUrl, readFieldErrors, type ApiResponse } from "@/lib/api/client";
import { requestLogin } from "@/lib/login-request";
import {
  clearRedirectPath,
  getRedirectPath,
  saveAuthSession
} from "@/lib/auth";
import Button from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import FormError from "@/components/ui/FormError";
import { useFormErrors } from "@/lib/use-form-errors";
import { rules } from "@/lib/validation";

type LoginResult = {
  message: string;
  email: string;
  name: string;
  role: string | null;
  token: string;
};


const API_URL = getApiBaseUrl();

// Only follow redirects to pages inside this app, and never back to login/register
// (that would make a successful login look like "nothing happened").
function getSafeRedirectPath(path: string | null) {
  if (!path || !path.startsWith("/") || path.startsWith("//")) {
    return null;
  }

  if (path.startsWith("/login") || path.startsWith("/register")) {
    return null;
  }

  return path;
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const errors = useFormErrors(["email", "password"] as const);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const fields = new FormData(event.currentTarget);
    const trimmedEmail = String(fields.get("email") ?? "").trim();
    const submittedPassword = String(fields.get("password") ?? "");

    // We validate here instead of relying on the browser's built-in popup,
    // which is easy to miss and made the login look like it did nothing.
    const isValid = errors.check(
      { email: trimmedEmail, password: submittedPassword },
      {
        email: [
          rules.required("Enter your email address."),
          rules.email("Log in with your email address (for example name@example.com), not a username.")
        ],
        password: [rules.required("Enter your password.")]
      }
    );

    if (!isValid) {
      return;
    }

    if (!API_URL) {
      errors.setFormError("Login is temporarily unavailable. Please contact the app administrator.");
      return;
    }

    setIsSubmitting(true);

    try {
      const { response, data }: { response: Response; data: ApiResponse<LoginResult> | null } =
        await requestLogin(API_URL, trimmedEmail, submittedPassword);

      // 403 = correct password, but the email is not verified yet: go enter the code.
      if (response.status === 403) {
        router.push(`/verify-email?email=${encodeURIComponent(trimmedEmail)}`);
        return;
      }

      if (!data || !data.isSuccess || !response.ok) {
        const messages = data?.errorMessages?.length ? data.errorMessages : [`Login failed (HTTP ${response.status}).`];
        throw new ApiError(messages[0], response.status, messages, null, readFieldErrors(data?.validationErrors));
      }

      if (!data.result?.token) {
        throw new Error("Login failed: the server did not return a token.");
      }

      saveAuthSession({
        token: data.result.token,
        email: data.result.email,
        name: data.result.name,
        role: data.result.role ?? ""
      });

      const redirectPath = getSafeRedirectPath(getRedirectPath());
      clearRedirectPath();

      if (redirectPath) {
        router.push(redirectPath);
        return;
      }

      if (data.result.role === "Admin") {
        router.push("/admin");
        return;
      }

      router.push("/");
    } catch (error) {
      errors.fail(
        error instanceof TypeError ? new Error("Unable to connect to the server. Please try again.") : error,
        "Login failed."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="app-card mx-auto max-w-md p-6 sm:p-8">
      <p className="eyebrow">Account</p>
      <h1 className="page-title">Login</h1>
      <p className="mt-3 text-sm leading-6 text-slate-700">
        Sign in to save recipes to your meal plan.
      </p>

      <form className="mt-6 space-y-4" method="post" noValidate onSubmit={handleSubmit}>
        <TextField
          label="Email"
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          value={email}
          error={errors.fieldErrors.email}
          onChange={(event) => {
            setEmail(event.target.value);
            errors.clearField("email");
          }}
          required
        />

        <TextField
          label="Password"
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          error={errors.fieldErrors.password}
          onChange={(event) => {
            setPassword(event.target.value);
            errors.clearField("password");
          }}
          required
        />

        <FormError message={errors.formError} />

        <Button type="submit" isLoading={isSubmitting} loadingText="Logging in..." className="w-full">
          Login
        </Button>
      </form>
      <Link href="/forgot-password" className="touch-target mt-4 inline-block text-sm underline">Forgot your password?</Link>
      <p className="mt-3 text-sm text-slate-600">After five failed attempts, sign-in is paused for five minutes. Wait before trying again.</p>
    </section>
  );
}
