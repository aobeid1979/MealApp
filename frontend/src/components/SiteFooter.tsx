"use client";

import Link from "next/link";
import { useSession } from "@/lib/use-session";
import { browseLinks, planningLinks, type NavLink } from "./navigation/navLinks";

/** The footer on every site page (the admin area has its own layout without it). */
export default function SiteFooter() {
  const { status } = useSession();
  // Until the session is known, show only Support, so signed-in users never see "Log in" flash by.
  const accountLinks: NavLink[] =
    status === "authenticated"
      ? [{ href: "/profile", label: "Profile" }]
      : status === "anonymous"
        ? [
            { href: "/login", label: "Log in" },
            { href: "/register", label: "Create account" }
          ]
        : [];
  const accountAndHelp: NavLink[] = [...accountLinks, { href: "/support", label: "Support" }];

  return (
    <footer className="print:hidden border-t border-neutral-200 bg-white">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[2fr_1fr_1fr_1fr] lg:px-8">
        <div className="col-span-2 max-w-xs lg:col-span-1">
          <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight text-neutral-950">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-700 text-xs text-white" aria-hidden>
              M
            </span>
            MealApp
          </Link>
          <p className="text-muted mt-3">Find recipes, plan your week and get one shopping list for everything you cook.</p>
        </div>

        <FooterColumn title="Explore" links={browseLinks} />
        <FooterColumn title="Plan" links={planningLinks} />
        <FooterColumn title="Account and help" links={accountAndHelp} />
      </div>

      <div className="border-t border-neutral-100">
        <p className="text-caption mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8">© {new Date().getFullYear()} MealApp</p>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: NavLink[] }) {
  return (
    <nav aria-label={title}>
      <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">{title}</h2>
      <ul className="mt-3 space-y-2 [@media(pointer:coarse)]:space-y-0">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="touch-target text-sm text-neutral-700 transition-colors hover:text-brand-700">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
