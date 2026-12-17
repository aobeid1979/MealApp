"use client";

import Link from "next/link";
import { useCallback, useId, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ButtonLink } from "@/components/ui/Button";
import { clearAuthSession } from "@/lib/auth";
import { useSession } from "@/lib/use-session";
import AccountMenu from "./navigation/AccountMenu";
import MobileMenu from "./navigation/MobileMenu";
import NavItem from "./navigation/NavItem";
import { browseLinks, planningLinks } from "./navigation/navLinks";

/**
 * The top bar. Large screens: main links inline, account and admin links under the user's name.
 * Phones and small tablets (below 1024px): logo and a menu button that opens every link in a panel.
 */
export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  // Signing out (or the token expiring) is noticed here and on every protected page at once.
  const { session } = useSession();
  const isLoggedIn = session !== null;
  const isAdmin = session?.role === "Admin";
  const userName = session?.name || session?.email || null;
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null);
  const menuId = useId();

  // The menu belongs to the page it was opened on, so it is closed again after navigating.
  const isMenuOpen = menuOpenOn === pathname;
  const closeMenu = useCallback(() => setMenuOpenOn(null), []);

  function handleLogout() {
    clearAuthSession();
    router.push("/login");
  }

  const mainLinks = isLoggedIn ? [...browseLinks, ...planningLinks] : browseLinks;

  // The mobile menu is rendered next to the header, not inside it: the header's backdrop blur would
  // otherwise become the frame for the menu's "fixed" position and squeeze it to the header's height.
  return (
    <>
    <header className="sticky top-0 z-40 print:hidden border-b border-neutral-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          onClick={closeMenu}
          className="flex items-center gap-2 text-xl font-bold tracking-tight text-neutral-950 transition-colors hover:text-brand-700"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-700 text-sm font-bold text-white" aria-hidden>
            M
          </span>
          MealApp
        </Link>

        {/* Large screens */}
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {mainLinks.map((link) => (
            <NavItem key={link.href} link={link} pathname={pathname} variant="bar" />
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          {isLoggedIn ? (
            <AccountMenu name={userName ?? "Account"} isAdmin={isAdmin} pathname={pathname} onLogout={handleLogout} />
          ) : (
            <>
              <ButtonLink href="/login" variant="ghost">
                Log in
              </ButtonLink>
              <ButtonLink href="/register">Create account</ButtonLink>
            </>
          )}
        </div>

        {/* Phones and small tablets */}
        <button
          type="button"
          onClick={() => setMenuOpenOn(isMenuOpen ? null : pathname)}
          aria-expanded={isMenuOpen}
          aria-controls={menuId}
          aria-label={isMenuOpen ? "Close menu" : "Open menu"}
          className="-mr-2 flex h-11 w-11 items-center justify-center rounded-lg text-neutral-700 transition-colors hover:bg-neutral-100 lg:hidden"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden>
            {isMenuOpen ? (
              <path d="M18 6 6 18M6 6l12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            ) : (
              <path d="M4 7h16M4 12h16M4 17h16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            )}
          </svg>
        </button>
      </div>
    </header>

      <MobileMenu
        id={menuId}
        isOpen={isMenuOpen}
        onClose={closeMenu}
        pathname={pathname}
        isLoggedIn={isLoggedIn}
        isAdmin={isAdmin}
        userName={userName}
        onLogout={handleLogout}
      />
    </>
  );
}
