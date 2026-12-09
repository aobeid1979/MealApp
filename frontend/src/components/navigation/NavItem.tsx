import Link from "next/link";
import { isActiveLink, type NavLink } from "./navLinks";

type NavItemProps = {
  link: NavLink;
  pathname: string;
  /** "bar": compact link in the desktop header. "menu": full-width row in a menu. */
  variant: "bar" | "menu";
  onNavigate?: () => void;
};

export default function NavItem({ link, pathname, variant, onNavigate }: NavItemProps) {
  const isActive = isActiveLink(link, pathname);
  const base =
    variant === "bar"
      ? "rounded-lg px-3 py-2 text-sm font-medium transition-colors"
      : "flex min-h-11 items-center rounded-lg px-3 py-2.5 text-base font-medium transition-colors lg:min-h-0 lg:py-2 lg:text-sm";
  const state = isActive
    ? "bg-brand-50 text-brand-800"
    : "text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950";

  return (
    <Link href={link.href} onClick={onNavigate} aria-current={isActive ? "page" : undefined} className={`${base} ${state}`}>
      {link.label}
    </Link>
  );
}
