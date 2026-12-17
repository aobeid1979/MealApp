"use client";

import ErrorScreen from "@/components/system/ErrorScreen";

// Shown inside the admin layout (the sidebar stays) when an admin page crashes.
export default function AdminError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorScreen {...props} />;
}
