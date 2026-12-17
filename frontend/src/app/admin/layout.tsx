"use client";

import { ReactNode } from "react";
import ProtectedPage from "@/components/ProtectedPage";
import AdminShell from "@/features/admin/components/AdminShell";

// Every page under /admin is for administrators only (checked once, here) and uses the admin shell
// instead of the site header.
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <ProtectedPage roles={["Admin"]} standalone>
      <AdminShell>{children}</AdminShell>
    </ProtectedPage>
  );
}
