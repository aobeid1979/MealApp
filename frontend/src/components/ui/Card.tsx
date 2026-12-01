import type { HTMLAttributes, ReactNode } from "react";

type CardProps = HTMLAttributes<HTMLElement> & {
  /** "md" (24px) for most cards, "sm" (16px) for dense lists, "none" when the content sets its own spacing. */
  padding?: "none" | "sm" | "md";
  /** Lifts slightly on hover, for cards that are links or open something. */
  interactive?: boolean;
  as?: "section" | "article" | "div";
};

const paddingClass = { none: "", sm: "p-4", md: "p-6" };

export default function Card({ padding = "md", interactive = false, as: Tag = "section", className, ...props }: CardProps) {
  return (
    <Tag
      className={["app-card", interactive ? "interactive-card" : "", paddingClass[padding], className].filter(Boolean).join(" ")}
      {...props}
    />
  );
}

type CardHeaderProps = {
  title: ReactNode;
  description?: ReactNode;
  /** Buttons shown on the right (below the title on small screens). */
  actions?: ReactNode;
};

export function CardHeader({ title, description, actions }: CardHeaderProps) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h2 className="card-title">{title}</h2>
        {description && <p className="text-muted mt-1">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
