import type { AdminIcon } from "../sections";

const paths: Record<AdminIcon, string> = {
  overview: "M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z",
  recipes: "M6 3h10a2 2 0 0 1 2 2v16l-4-2-4 2-4-2V5a2 2 0 0 1 2-2ZM9 8h6M9 12h6",
  ingredients: "M12 21c4.4 0 8-3.1 8-7.5C20 8 12 3 12 3S4 8 4 13.5C4 17.9 7.6 21 12 21ZM12 21V11",
  categories: "M4 6h16M4 12h16M4 18h10",
  units: "M3 17 17 3l4 4L7 21H3v-4ZM14 6l1.5 1.5M11 9l1.5 1.5M8 12l1.5 1.5",
  proposals: "M12 3a7 7 0 0 0-4 12.7V19h8v-3.3A7 7 0 0 0 12 3ZM9 21h6"
};

export default function AdminIconGlyph({ icon, className = "h-5 w-5" }: { icon: AdminIcon; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={paths[icon]} />
    </svg>
  );
}
