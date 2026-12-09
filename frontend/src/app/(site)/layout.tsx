import type { ReactNode } from "react";
import Header from "@/components/Header";

// The public site and the user's own pages: site header and a centred content column.
// The folder name "(site)" is a route group; it does not appear in any web address.
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">{children}</main>
    </div>
  );
}
