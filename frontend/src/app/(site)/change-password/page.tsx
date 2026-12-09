"use client";

import PasswordForm from "@/components/PasswordForm";
import ProtectedPage from "@/components/ProtectedPage";

export default function ChangePasswordPage() {
  return (
    // The form signs the user out after a successful change and then shows a message.
    <ProtectedPage keepContentAfterSignOut>
      <PasswordForm mode="change-password" />
    </ProtectedPage>
  );
}
