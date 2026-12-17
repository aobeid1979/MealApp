"use client";

import ErrorScreen from "@/components/system/ErrorScreen";

// Shown inside the site layout (header and footer stay) when a site page crashes.
export default function SiteError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorScreen {...props} />;
}
