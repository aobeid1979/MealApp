import type { Metadata } from "next";
import "@fontsource-variable/inter";
import AppProviders from "@/components/AppProviders";
import Header from "@/components/Header";
import "./globals.css";

export const metadata: Metadata = {
  title: "MealApp",
  description: "Meal planning and shopping list frontend"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <AppProviders>
          <div className="min-h-screen">
            <Header />
            <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
              {children}
            </main>
          </div>
        </AppProviders>
      </body>
    </html>
  );
}
