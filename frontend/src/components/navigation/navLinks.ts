// Every link in the header, in one place. The header and the mobile menu both read from here.

export type NavLink = {
  href: string;
  label: string;
  /** Also mark the link as current on pages below it (for example /recipes/12 for Recipes). */
  matchChildren?: boolean;
  /** Paths below href that belong to another link. */
  exclude?: string[];
};

export const browseLinks: NavLink[] = [
  { href: "/", label: "Home" },
  { href: "/recipes", label: "Recipes", matchChildren: true }
];

export const planningLinks: NavLink[] = [
  { href: "/meal-plan", label: "Meal Plan" },
  { href: "/shopping-list", label: "Shopping List" },
  { href: "/assistant", label: "Assistant" }
];

export const adminLinks: NavLink[] = [
  { href: "/admin", label: "Admin dashboard", matchChildren: true, exclude: ["/admin/agent-actions"] },
  { href: "/admin/agent-actions", label: "Agent proposals" }
];

export const accountLinks: NavLink[] = [
  { href: "/profile", label: "Profile" },
  { href: "/change-password", label: "Change password" }
];

export function isActiveLink(link: NavLink, pathname: string) {
  if (link.exclude?.some((path) => pathname.startsWith(path))) {
    return false;
  }

  return pathname === link.href || (!!link.matchChildren && pathname.startsWith(`${link.href}/`));
}
