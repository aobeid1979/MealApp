"use client";

import { Fragment, ReactNode, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { setRedirectPath } from "@/lib/auth";
import { useSession, type Session } from "@/lib/use-session";
import { LoadingState } from "@/components/ui/States";

type ProtectedPageProps = {
  /** Roles allowed to see the page. Leave out to allow any signed-in user. */
  roles?: string[];
  /**
   * Keep showing the page after the user is signed out while on it, for pages that sign the user
   * out themselves and then show a message (changing the password, deleting the account).
   */
  keepContentAfterSignOut?: boolean;
  children: ReactNode;
};

/**
 * Shows its children only to signed-in users with an allowed role.
 * Signed-out users go to the login page (and come back afterwards); other roles go home.
 * The children are rebuilt when the session changes, so no data from a previous user stays on screen.
 */
export default function ProtectedPage({ roles, keepContentAfterSignOut = false, children }: ProtectedPageProps) {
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

  useEffect(() => {
    if (keepShowing) {
      return;
    }

    if (status === "anonymous") {
      setRedirectPath(pathname);
      router.replace("/login");
    } else if (status === "authenticated" && !hasAllowedRole) {
      router.replace("/");
    }
  }, [status, hasAllowedRole, keepShowing, pathname, router]);

  if (keepShowing) {
    return <Fragment key={lastAllowedSession.token}>{children}</Fragment>;
  }

  if (!session || !hasAllowedRole) {
    return <LoadingState label="Checking access..." />;
  }

  return <Fragment key={session.token}>{children}</Fragment>;
}
