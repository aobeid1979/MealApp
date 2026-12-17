"use client";

import "@fontsource-variable/inter";
import "./globals.css";
import ErrorScreen from "@/components/system/ErrorScreen";
import StandaloneFrame from "@/components/system/StandaloneFrame";

// The last safety net: shown when even the main layout fails. It replaces the whole page,
// so it brings its own <html> and <body>.
export default function GlobalError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body>
        <StandaloneFrame>
          <ErrorScreen {...props} />
        </StandaloneFrame>
      </body>
    </html>
  );
}
