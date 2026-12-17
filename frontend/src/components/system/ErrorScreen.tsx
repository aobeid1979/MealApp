"use client";

import Link from "next/link";
import { useEffect } from "react";
import Button, { ButtonLink } from "@/components/ui/Button";
import SystemScreen from "./SystemScreen";

type ErrorScreenProps = {
  error: Error & { digest?: string };
  /** Renders the page again; often enough when the problem was a hiccup. */
  reset: () => void;
};

/** Shown instead of a page that crashed. The error code helps Support find the problem in the server logs. */
export default function ErrorScreen({ error, reset }: ErrorScreenProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <SystemScreen
      kind="error"
      title="Something went wrong"
      message={
        <>
          <p>This page stopped working unexpectedly. Your saved recipes, meal plans and lists are not affected.</p>
          <p>Try again, or go back to the home page.</p>
        </>
      }
      actions={
        <>
          <Button onClick={reset}>Try again</Button>
          <ButtonLink href="/" variant="secondary">
            Go to home
          </ButtonLink>
        </>
      }
      footnote={
        <>
          If it keeps happening, <Link href="/support" className="underline">contact Support</Link>
          {error.digest ? (
            <>
              {" "}and mention error code <code className="rounded bg-neutral-100 px-1 py-0.5 font-mono">{error.digest}</code>.
            </>
          ) : (
            "."
          )}
        </>
      }
    />
  );
}
