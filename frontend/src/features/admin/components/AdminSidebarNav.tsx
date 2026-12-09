"use client";

import Link from "next/link";
import { adminOverview, adminSections, isActiveAdminLink, type AdminIcon } from "../sections";
import AdminIconGlyph from "./AdminIcons";

type AdminSidebarNavProps = {
  pathname: string;
  onNavigate?: () => void;
};

/** The admin links, grouped. Used in the desktop sidebar and in the mobile drawer. */
export default function AdminSidebarNav({ pathname, onNavigate }: AdminSidebarNavProps) {
  const groups = ["Content", "Review"] as const;

  return (
    <nav aria-label="Admin" className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <SidebarLink href={adminOverview.href} label={adminOverview.label} icon={adminOverview.icon} pathname={pathname} onNavigate={onNavigate} />
      </div>

      {groups.map((group) => (
        <div key={group} className="flex flex-col gap-1">
          <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-neutral-500">{group}</p>
          {adminSections
            .filter((section) => section.group === group)
            .map((section) => (
              <SidebarLink
                key={section.href}
                href={section.href}
                label={section.label}
                icon={section.icon}
                pathname={pathname}
                onNavigate={onNavigate}
              />
            ))}
        </div>
      ))}
    </nav>
  );
}

function SidebarLink({
  href,
  label,
  icon,
  pathname,
  onNavigate
}: {
  href: string;
  label: string;
  icon: AdminIcon;
  pathname: string;
  onNavigate?: () => void;
}) {
  const isActive = isActiveAdminLink(href, pathname);

  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={isActive ? "page" : undefined}
      className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors lg:min-h-0 ${
        isActive ? "bg-brand-50 text-brand-800" : "text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950"
      }`}
    >
      <AdminIconGlyph icon={icon} className={`h-5 w-5 shrink-0 ${isActive ? "text-brand-700" : "text-neutral-400"}`} />
      {label}
    </Link>
  );
}
