import type { Metadata } from "next";
import "@fontsource-variable/inter";
import AppProviders from "@/components/AppProviders";
import "./globals.css";

export const metadata: Metadata = {
  title: "MealApp",
  description: "Plan meals, find recipes and get one shopping list for the week."
};

// Shared by every page. The site (app/(site)/layout.tsx) and the admin area (app/admin/layout.tsx)
// each add their own header and navigation.
export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
