"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import Button, { ButtonLink } from "@/components/ui/Button";
import { clearAuthSession, clearSessionEndedNote, setRedirectPath } from "@/lib/auth";
import type { Session } from "@/lib/use-session";
import SystemScreen from "./SystemScreen";

/** For a signed-in user whose role may not open this page (for example a user opening /admin). */
export function AccessDeniedScreen({ session, roles }: { session: Session; roles?: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const adminOnly = roles?.length === 1 && roles[0] === "Admin";

  function switchAccount() {
    setRedirectPath(pathname);
    clearAuthSession();
    router.push("/login");
  }

  return (
    <SystemScreen
      kind="access-denied"
      code="No access"
      title={adminOnly ? "This page is for administrators" : "Your account can’t open this page"}
      message={
        <>
          <p>
            You’re signed in as <strong className="font-semibold text-neutral-800">{session.name || session.email || "a user"}</strong>
            {adminOnly ? ", which isn’t an administrator account." : "."}
          </p>
          <p>If you think you should have access, ask an administrator or log in with another account.</p>
        </>
      }
      actions={
        <>
          <ButtonLink href="/">Go to home</ButtonLink>
          <Button variant="secondary" onClick={switchAccount}>
            Log in with another account
          </Button>
        </>
      }
    />
  );
}

/** For a page that needs sign-in, after the sign-in ran out while the user was away or on the page. */
export function SessionExpiredScreen() {
  const router = useRouter();
  const pathname = usePathname();

  // Any way back to the login page (this button or the header) returns here afterwards.
  useEffect(() => {
    setRedirectPath(pathname);
  }, [pathname]);

  return (
    <SystemScreen
      kind="session-expired"
      code="Signed out"
      title="Your session has ended"
      message={
        <>
          <p>For your security, MealApp signs you out after a while.</p>
          <p>Log in again and you’ll come straight back to this page.</p>
        </>
      }
      actions={
        <>
          <Button onClick={() => router.push("/login")}>Log in again</Button>
          <ButtonLink href="/" variant="secondary" onClick={clearSessionEndedNote}>
            Go to home
          </ButtonLink>
        </>
      }
    />
  );
}
