import type { ReactNode } from "react";
import Header from "@/components/Header";
import SiteFooter from "@/components/SiteFooter";

// The public site and the user's own pages: site header, a centred content column and the footer.
// The folder name "(site)" is a route group; it does not appear in any web address.
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    // A column that fills the window, so the footer stays at the bottom even on short pages.
    <div className="flex min-h-screen flex-col">
      <a href="#main-content" className="skip-link print:hidden">
        Skip to main content
      </a>
      <Header />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-12 print:max-w-none print:p-0">{children}</main>
      <SiteFooter />
    </div>
  );
}
