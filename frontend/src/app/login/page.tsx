"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { FormEvent, useState } from "react";
import { requestLogin } from "@/lib/login-request";
import {
  clearRedirectPath,
  getRedirectPath,
  saveAuthSession
} from "@/lib/auth";

type LoginResult = {
  message: string;
  email: string;
  name: string;
  role: string | null;
  token: string;
};

type ApiResponse<T> = {
  isSuccess: boolean;
  result: T;
  errorMessages: string[];
  statusCode: number;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL;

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
  const [message, setMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    setMessage(null);

    const fields = new FormData(event.currentTarget);
    const trimmedEmail = String(fields.get("email") ?? "").trim();
    const submittedPassword = String(fields.get("password") ?? "");

    // We validate here instead of relying on the browser's built-in popup,
    // which is easy to miss and made the login look like it did nothing.
    if (!trimmedEmail || !submittedPassword) {
      setMessage("Please enter both your email and your password.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setMessage("Please log in with your email address (for example name@example.com), not a username.");
      return;
    }

    if (!API_URL) {
      setMessage("Login is temporarily unavailable. Please contact the app administrator.");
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
        throw new Error(data?.errorMessages?.[0] ?? `Login failed (HTTP ${response.status}).`);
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
      setMessage(
        error instanceof TypeError
          ? "Unable to connect to the server. Please try again."
          : error instanceof Error
            ? error.message
            : "Login failed."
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
        <div>
          <label className="form-label" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            className="form-input"
          />
        </div>

        <div>
          <label
            className="form-label"
            htmlFor="password"
          >
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            className="form-input"
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="primary-button w-full"
        >
          {isSubmitting ? "Logging in..." : "Login"}
        </button>
      </form>
      <Link href="/forgot-password" className="mt-4 inline-block text-sm underline">Forgot your password?</Link>
      <p className="mt-3 text-sm text-slate-600">After five failed attempts, sign-in is paused for five minutes. Wait before trying again.</p>

      {message && (
        <div className="error-panel mt-4" role="alert">
          {message}
        </div>
      )}
    </section>
  );
}
