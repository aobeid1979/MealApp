"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { adminSections } from "../sections";


export default function AdminNav() {
  const pathname = usePathname();
  const links = [{ href: "/admin", label: "Overview" }, ...adminSections];

  return (
    <nav aria-label="Admin sections" className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-4">
      {links.map((link) => {
        const isActive = link.href === "/admin" ? pathname === "/admin" : pathname.startsWith(link.href);

        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive ? "page" : undefined}
            className={
              isActive
                ? "rounded-md bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800"
                : "rounded-md px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-700"
            }
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
