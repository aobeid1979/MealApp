// The admin screens. Used by the admin sidebar and the overview page.

export type AdminIcon = "overview" | "recipes" | "ingredients" | "categories" | "units" | "proposals";

export type AdminSection = {
  href: string;
  label: string;
  description: string;
  icon: AdminIcon;
  group: "Content" | "Review";
};

export const adminSections: AdminSection[] = [
  { href: "/admin/recipes", label: "Recipes", description: "Recipes with their ingredients, steps and tools.", icon: "recipes", group: "Content" },
  { href: "/admin/ingredients", label: "Ingredients", description: "Ingredients that recipes and shopping lists use.", icon: "ingredients", group: "Content" },
  { href: "/admin/categories", label: "Categories", description: "Recipe categories and ingredient categories.", icon: "categories", group: "Content" },
  { href: "/admin/units", label: "Units", description: "Units for ingredient quantities.", icon: "units", group: "Content" },
  { href: "/admin/agent-actions", label: "Agent proposals", description: "Recipes the assistant proposed, waiting for review.", icon: "proposals", group: "Review" }
];

export const adminOverview = { href: "/admin", label: "Overview", icon: "overview" as AdminIcon };

export function isActiveAdminLink(href: string, pathname: string) {
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
}
