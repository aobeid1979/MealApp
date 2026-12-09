"use client";

import { useEffect, useId, useRef, useState } from "react";
import NavItem from "./NavItem";
import { accountLinks, adminLinks } from "./navLinks";

type AccountMenuProps = {
  name: string;
  isAdmin: boolean;
  pathname: string;
  onLogout: () => void;
};

/** Desktop: the user's name opens a small menu with account (and admin) links and Log out. */
export default function AccountMenu({ name, isAdmin, pathname, onLogout }: AccountMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function closeOnOutsideClick(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  const close = () => setIsOpen(false);

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-controls={menuId}
        className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm font-medium text-neutral-800 shadow-card transition-colors hover:bg-neutral-50"
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-800" aria-hidden>
          {name.trim().charAt(0).toUpperCase() || "?"}
        </span>
        <span className="max-w-[10rem] truncate">{name}</span>
        <svg viewBox="0 0 20 20" className={`h-4 w-4 text-neutral-500 transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden>
          <path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {isOpen && (
        <div
          id={menuId}
          className="absolute right-0 mt-2 w-60 rounded-xl border border-neutral-200 bg-white p-2 shadow-raised"
        >
          <nav aria-label="Account" className="flex flex-col gap-0.5">
            {accountLinks.map((link) => (
              <NavItem key={link.href} link={link} pathname={pathname} variant="menu" onNavigate={close} />
            ))}
          </nav>

          {isAdmin && (
            <nav aria-label="Admin" className="mt-2 flex flex-col gap-0.5 border-t border-neutral-100 pt-2">
              <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-neutral-500">Admin</p>
              {adminLinks.map((link) => (
                <NavItem key={link.href} link={link} pathname={pathname} variant="menu" onNavigate={close} />
              ))}
            </nav>
          )}

          <div className="mt-2 border-t border-neutral-100 pt-2">
            <button
              type="button"
              onClick={() => {
                close();
                onLogout();
              }}
              className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm font-medium text-danger-700 transition-colors hover:bg-danger-50"
            >
              Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
