import type { ReactNode } from "react";

type PageHeaderProps = {
  /** Small label above the title, for example "Meal Plan". */
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  /** Buttons or controls on the right (below the text on small screens). */
  actions?: ReactNode;
  /** Anything else under the description, such as a filter. */
  children?: ReactNode;
};

/** The heading at the top of every page: one h1 per page. */
export default function PageHeader({ eyebrow, title, description, actions, children }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="page-heading min-w-0">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="page-title">{title}</h1>
        {description && <p className="page-description">{description}</p>}
        {children}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  );
}
