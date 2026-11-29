"use client";

import { Fragment, ReactNode, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { setRedirectPath } from "@/lib/auth";
import { useSession } from "@/lib/use-session";

type ProtectedPageProps = {
  /** Roles allowed to see the page. Leave out to allow any signed-in user. */
  roles?: string[];
  children: ReactNode;
};

/**
 * Shows its children only to signed-in users with an allowed role.
 * Signed-out users go to the login page (and come back afterwards); other roles go home.
 * The children are rebuilt when the session changes, so no data from a previous user stays on screen.
 */
export default function ProtectedPage({ roles, children }: ProtectedPageProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { status, session } = useSession();
  const hasAllowedRole = session !== null && (!roles || roles.includes(session.role ?? ""));

  useEffect(() => {
    if (status === "anonymous") {
      setRedirectPath(pathname);
      router.replace("/login");
    } else if (status === "authenticated" && !hasAllowedRole) {
      router.replace("/");
    }
  }, [status, hasAllowedRole, pathname, router]);

  if (!session || !hasAllowedRole) {
    return (
      <p className="status-panel" role="status">
        Checking access...
      </p>
    );
  }

  return <Fragment key={session.token}>{children}</Fragment>;
}
