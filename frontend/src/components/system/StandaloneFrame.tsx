import Link from "next/link";
import type { ReactNode } from "react";

/**
 * A plain page frame (logo bar and content) for screens shown outside the site and admin layouts,
 * such as a missing page or "access denied" for the admin area.
 */
export default function StandaloneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight text-neutral-950">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-700 text-sm text-white" aria-hidden>
              M
            </span>
            MealApp
          </Link>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
