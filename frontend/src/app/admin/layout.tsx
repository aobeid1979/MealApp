"use client";

import { ReactNode } from "react";
import ProtectedPage from "@/components/ProtectedPage";
import AdminNav from "@/features/admin/components/AdminNav";

// Every page under /admin is for administrators only; the check happens once, here.
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <ProtectedPage roles={["Admin"]}>
      <AdminNav />
      {children}
    </ProtectedPage>
  );
}
