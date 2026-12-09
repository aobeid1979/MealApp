import PasswordForm from "@/components/PasswordForm";

export const metadata = { referrer: "no-referrer" as const };

export default function ResetPasswordPage() {
  return <PasswordForm mode="reset-password" />;
}
