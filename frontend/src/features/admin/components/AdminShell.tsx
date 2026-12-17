"use client";

import Link from "next/link";
import { ReactNode, useCallback, useEffect, useId, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { clearAuthSession } from "@/lib/auth";
import { useSession } from "@/lib/use-session";
import AdminSidebarNav from "./AdminSidebarNav";

/**
 * The admin area's own frame. Large screens: a fixed sidebar with the admin links, "Back to site"
 * and the signed-in admin. Phones and small tablets: a slim top bar whose menu button opens the same
 * links in a drawer.
 */
export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { session } = useSession();
  const [drawerOpenOn, setDrawerOpenOn] = useState<string | null>(null);
  const drawerId = useId();
  const userName = session?.name || session?.email || "Admin";

  // The drawer belongs to the page it was opened on, so it closes again after navigating.
  const isDrawerOpen = drawerOpenOn === pathname;
  const closeDrawer = useCallback(() => setDrawerOpenOn(null), []);

  useEffect(() => {
    if (!isDrawerOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeDrawer();
      }
    }

    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isDrawerOpen, closeDrawer]);

  function handleLogout() {
    clearAuthSession();
    router.push("/login");
  }

  const brand = (
    <Link href="/admin" onClick={closeDrawer} className="flex items-center gap-2 font-bold tracking-tight text-neutral-950">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-700 text-sm text-white" aria-hidden>
        M
      </span>
      <span>
        MealApp <span className="badge-brand ml-1 align-middle">Admin</span>
      </span>
    </Link>
  );

  const footer = (
    <div className="flex flex-col gap-1 border-t border-neutral-200 pt-4">
      <Link
        href="/"
        onClick={closeDrawer}
        className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-neutral-700 transition-colors hover:bg-neutral-100 lg:min-h-0"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-neutral-400" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M15 18l-6-6 6-6" />
        </svg>
        Back to site
      </Link>
      <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-neutral-50 px-3 py-2">
        <div className="min-w-0">
          <p className="text-caption">Signed in as</p>
          <p className="truncate text-sm font-semibold text-neutral-900">{userName}</p>
        </div>
        <button type="button" onClick={handleLogout} className="ghost-button btn-sm shrink-0 text-danger-700 hover:bg-danger-50 hover:text-danger-800">
          Log out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      {/* Large screens: fixed sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-neutral-200 bg-white px-4 py-5 lg:flex">
        <div className="px-2">{brand}</div>
        <div className="mt-8 flex-1 overflow-y-auto">
          <AdminSidebarNav pathname={pathname} />
        </div>
        {footer}
      </aside>

      {/* Phones and small tablets: top bar and drawer */}
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-neutral-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:hidden">
        {brand}
        <button
          type="button"
          onClick={() => setDrawerOpenOn(isDrawerOpen ? null : pathname)}
          aria-expanded={isDrawerOpen}
          aria-controls={drawerId}
          aria-label={isDrawerOpen ? "Close admin menu" : "Open admin menu"}
          className="-mr-2 flex h-11 w-11 items-center justify-center rounded-lg text-neutral-700 transition-colors hover:bg-neutral-100"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden>
            {isDrawerOpen ? (
              <path d="M18 6 6 18M6 6l12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            ) : (
              <path d="M4 7h16M4 12h16M4 17h16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            )}
          </svg>
        </button>
      </header>

      {isDrawerOpen && (
        <div id={drawerId} className="fixed inset-x-0 bottom-0 top-16 z-30 flex flex-col overflow-y-auto bg-white px-4 py-6 sm:px-6 lg:hidden">
          <div className="flex-1">
            <AdminSidebarNav pathname={pathname} onNavigate={closeDrawer} />
          </div>
          <div className="mt-6">{footer}</div>
        </div>
      )}

      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10">{children}</main>
    </div>
  );
}
