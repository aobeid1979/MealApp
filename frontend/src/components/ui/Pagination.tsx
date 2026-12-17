"use client";

import type { MouseEvent, ReactNode } from "react";
import { pageNumbers } from "@/features/recipes/browse-params";

type PaginationProps = {
  page: number;
  totalPages: number;
  /** The address of a page, so every page number is a real link (it can be opened in a new tab). */
  hrefFor: (page: number) => string;
  /** Says what is paged, for screen readers: "Recipe pages". */
  label: string;
  /** Called for a normal click (Ctrl/Cmd-click still opens the link in a new tab). */
  onNavigate: (page: number) => void;
};

const itemClass =
  "inline-flex h-10 min-w-10 items-center justify-center rounded-lg px-3 text-sm font-medium transition-colors [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:min-w-11";

type PageLinkProps = {
  to: number;
  hrefFor: (page: number) => string;
  onNavigate: (page: number) => void;
  className: string;
  children: ReactNode;
  rel?: string;
  "aria-label"?: string;
  "aria-current"?: "page";
};

// A real link (it can be opened in a new tab); a normal click is handled by onNavigate instead.
function PageLink({ to, hrefFor, onNavigate, className, children, ...rest }: PageLinkProps) {
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    onNavigate(to);
  }

  return (
    <a href={hrefFor(to)} onClick={handleClick} className={className} {...rest}>
      {children}
    </a>
  );
}

/** Previous, page numbers and Next. Hidden when everything fits on one page. */
export default function Pagination({ page, totalPages, hrefFor, label, onNavigate }: PaginationProps) {
  if (totalPages <= 1) {
    return null;
  }

  const previous = page > 1 ? page - 1 : null;
  const next = page < totalPages ? page + 1 : null;

  return (
    <nav aria-label={label} className="flex flex-wrap items-center justify-center gap-1">
      {previous ? (
        <PageLink to={previous} hrefFor={hrefFor} onNavigate={onNavigate} className={`${itemClass} text-neutral-700 hover:bg-neutral-100`} rel="prev">
          <span aria-hidden>‹</span>&nbsp;Previous
        </PageLink>
      ) : (
        <span className={`${itemClass} cursor-not-allowed text-neutral-500`} aria-hidden>
          ‹&nbsp;Previous
        </span>
      )}

      {/* On phones only "Page 3 of 9" is shown between Previous and Next. */}
      <span className="px-2 text-sm text-neutral-600 sm:hidden">
        Page {page} of {totalPages}
      </span>

      <ul className="hidden items-center gap-1 sm:flex">
        {pageNumbers(page, totalPages).map((item, index) =>
          item === "gap" ? (
            <li key={`gap-${index}`} className="px-1 text-neutral-400" aria-hidden>
              …
            </li>
          ) : (
            <li key={item}>
              <PageLink
                to={item}
                hrefFor={hrefFor}
                onNavigate={onNavigate}
                aria-label={`Page ${item}`}
                aria-current={item === page ? "page" : undefined}
                className={`${itemClass} ${
                  item === page ? "bg-brand-700 text-white hover:bg-brand-800" : "text-neutral-700 hover:bg-neutral-100"
                }`}
              >
                {item}
              </PageLink>
            </li>
          )
        )}
      </ul>

      {next ? (
        <PageLink to={next} hrefFor={hrefFor} onNavigate={onNavigate} className={`${itemClass} text-neutral-700 hover:bg-neutral-100`} rel="next">
          Next&nbsp;<span aria-hidden>›</span>
        </PageLink>
      ) : (
        <span className={`${itemClass} cursor-not-allowed text-neutral-500`} aria-hidden>
          Next&nbsp;›
        </span>
      )}
    </nav>
  );
}
