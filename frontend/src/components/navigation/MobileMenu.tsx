"use client";

import { useEffect } from "react";
import { ButtonLink } from "@/components/ui/Button";
import NavItem from "./NavItem";
import { accountLinks, adminLinks, browseLinks, planningLinks, type NavLink } from "./navLinks";

type MobileMenuProps = {
  id: string;
  isOpen: boolean;
  onClose: () => void;
  pathname: string;
  isLoggedIn: boolean;
  isAdmin: boolean;
  userName: string | null;
  onLogout: () => void;
};

/** Phones and small tablets: every link in one full-height panel below the header. */
export default function MobileMenu({ id, isOpen, onClose, pathname, isLoggedIn, isAdmin, userName, onLogout }: MobileMenuProps) {
  // While the menu is open the page behind it does not scroll, and Escape closes it.
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const group = (title: string, links: NavLink[]) => (
    <nav aria-label={title} className="flex flex-col gap-1">
      <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-neutral-500">{title}</p>
      {links.map((link) => (
        <NavItem key={link.href} link={link} pathname={pathname} variant="menu" onNavigate={onClose} />
      ))}
    </nav>
  );

  return (
    <div id={id} className="fixed inset-x-0 bottom-0 top-16 z-30 overflow-y-auto border-t border-neutral-200 bg-white lg:hidden">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6">
        {group("Browse", browseLinks)}
        {isLoggedIn && group("My planning", planningLinks)}
        {isLoggedIn && isAdmin && group("Admin", adminLinks)}

        {isLoggedIn ? (
          <div className="flex flex-col gap-1 border-t border-neutral-200 pt-6">
            {userName && <p className="px-3 pb-2 text-sm text-neutral-600">Signed in as <span className="font-semibold text-neutral-900">{userName}</span></p>}
            {group("Account", accountLinks)}
            <button
              type="button"
              onClick={() => {
                onClose();
                onLogout();
              }}
              className="mt-1 flex min-h-11 items-center rounded-lg px-3 py-2.5 text-left text-base font-medium text-danger-700 transition-colors hover:bg-danger-50"
            >
              Log out
            </button>
          </div>
        ) : (
          <div className="grid gap-3 border-t border-neutral-200 pt-6 sm:grid-cols-2">
            <ButtonLink href="/login" variant="secondary" size="lg" onClick={onClose}>
              Log in
            </ButtonLink>
            <ButtonLink href="/register" size="lg" onClick={onClose}>
              Create account
            </ButtonLink>
          </div>
        )}
      </div>
    </div>
  );
}
