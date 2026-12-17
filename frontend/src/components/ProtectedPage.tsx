"use client";

import { Fragment, ReactNode, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { sessionHasExpired, setRedirectPath } from "@/lib/auth";
import { useSession, type Session } from "@/lib/use-session";
import { LoadingState } from "@/components/ui/States";
import { AccessDeniedScreen, SessionExpiredScreen } from "@/components/system/AccessScreens";
import StandaloneFrame from "@/components/system/StandaloneFrame";

type ProtectedPageProps = {
  /** Roles allowed to see the page. Leave out to allow any signed-in user. */
  roles?: string[];
  /**
   * Keep showing the page after the user is signed out while on it, for pages that sign the user
   * out themselves and then show a message (changing the password, deleting the account).
   */
  keepContentAfterSignOut?: boolean;
  /** Put the "no access" and "session ended" screens in a plain frame, for layouts without a header (admin). */
  standalone?: boolean;
  children: ReactNode;
};

/**
 * Shows its children only to signed-in users with an allowed role.
 * Signed-out users go to the login page (and come back afterwards). If the sign-in ran out,
 * the page says so first. Signed-in users without an allowed role see "no access".
 * The children are rebuilt when the session changes, so no data from a previous user stays on screen.
 */
export default function ProtectedPage({ roles, keepContentAfterSignOut = false, standalone = false, children }: ProtectedPageProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { status, session } = useSession();
  const hasAllowedRole = session !== null && (!roles || roles.includes(session.role ?? ""));
  const [lastAllowedSession, setLastAllowedSession] = useState<Session | null>(null);

  // Remember the last session that was allowed in, while rendering (no extra effect needed).
  if (hasAllowedRole && session !== lastAllowedSession) {
    setLastAllowedSession(session);
  }

  const keepShowing = keepContentAfterSignOut && status === "anonymous" && lastAllowedSession !== null;
  // Read while rendering: the session status only becomes "anonymous" in the browser.
  const expired = status === "anonymous" && !keepShowing && sessionHasExpired();

  useEffect(() => {
    if (keepShowing || expired) {
      return;
    }

    if (status === "anonymous") {
      setRedirectPath(pathname);
      router.replace("/login");
    }
  }, [status, keepShowing, expired, pathname, router]);

  if (keepShowing) {
    return <Fragment key={lastAllowedSession.token}>{children}</Fragment>;
  }

  const frame = (screen: ReactNode) => (standalone ? <StandaloneFrame>{screen}</StandaloneFrame> : screen);

  if (expired) {
    return frame(<SessionExpiredScreen />);
  }

  if (session && !hasAllowedRole) {
    return frame(<AccessDeniedScreen session={session} roles={roles} />);
  }

  if (!session) {
    return <LoadingState label="Checking access..." />;
  }

  return <Fragment key={session.token}>{children}</Fragment>;
}
